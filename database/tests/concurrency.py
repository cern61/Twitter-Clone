"""Overlapping writers on the disposable fresh database, coordinated by PostgreSQL."""
import subprocess


# A transaction-scoped advisory lock signals that the first INSERT has finished.
# The writer commits only after PostgreSQL confirms it really blocks the other PID.
WAIT_FOR_WRITER = """
do $$ begin
  while not exists (select 1 from pg_locks where locktype = 'advisory'
                    and classid = 0 and objid = 7319 and granted) loop
    perform pg_sleep(0.01);
  end loop;
end $$;
"""
WAIT_FOR_CONFLICT = """
select pg_advisory_xact_lock(7319);
do $$ begin
  while not exists (select 1 from pg_stat_activity where application_name = 'race_peer'
                    and pg_backend_pid() = any(pg_blocking_pids(pid))) loop
    perform pg_stat_clear_snapshot();
    perform pg_sleep(0.01);
  end loop;
end $$;
"""


class FreshDatabase:
    """Runs SQL on the "fresh" database, each call in its own psql connection."""

    def __init__(self, env):
        self.cmd = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-d", "fresh"]
        self.settings = dict(env, PGOPTIONS=env["PGOPTIONS"] + " -c statement_timeout=12000")

    def execute(self, sql, **overrides):
        return subprocess.run(self.cmd + ["-c", sql], env={**self.settings, **overrides},
                              capture_output=True, timeout=20, text=True, encoding="utf-8")

    def race(self, first, peer):
        """Run peer while first is still uncommitted; return the peer's result."""
        sql = f"begin; {first}; {WAIT_FOR_CONFLICT} commit;"
        with subprocess.Popen(self.cmd + ["-c", sql], env=self.settings) as writer:
            try:
                result = self.execute(WAIT_FOR_WRITER + peer, PGAPPNAME="race_peer")
                if writer.wait(timeout=15):
                    raise RuntimeError("First writer did not commit during the conflict")
            finally:
                if writer.poll() is None:
                    writer.kill()
        return result


def require(result, expected=""):
    if result.returncode or result.stdout.strip() != expected:
        raise RuntimeError(f"Expected {expected!r}, got {result.stdout!r} {result.stderr}")


def require_unique_violation(result, constraint):
    if not result.returncode or "23505" not in result.stderr or constraint not in result.stderr:
        raise RuntimeError(f"Expected unique violation on {constraint}: {result.stderr}")


def register(name, email):
    return f"""insert into users(username,display_name,email,password_hash)
               select '{name}', 'Race', '{email}@example.org', password_hash
               from users where username='ayse_kaya'"""


def check(env):
    db = FreshDatabase(env)
    actor = "(select id from users where username='race_actor')"
    owner = "(select id from users where username='race_owner')"
    tweet = f"(select id from tweets where user_id={owner})"
    like = f"insert into likes(user_id,tweet_id) values ({actor},{tweet})"
    follow = f"insert into follows(follower_id,following_id) values ({actor},{owner})"
    notify = f"""insert into notifications(recipient_id,actor_id,type)
                 values ({owner},{actor},'follow') on conflict do nothing"""

    require_unique_violation(
        db.race(register("race_actor", "first"), register("RACE_ACTOR", "second")), "users_username_key")
    require(db.execute(register("race_owner", "owner")))
    require(db.execute(f"insert into tweets(user_id,content) values ({owner},'race')"))

    # Force a notification failure after the like, then verify atomic rollback.
    failed = db.execute(f"begin; {like}; insert into notifications(recipient_id,actor_id,type) "
                        f"values ({actor},{actor},'follow'); commit;")
    if not failed.returncode or "notifications_not_self" not in failed.stderr:
        raise RuntimeError(f"Expected notification failure: {failed.stderr}")
    require(db.execute(f"select count(*) from likes where user_id={actor}"), "0")

    require_unique_violation(db.race(like, like), "likes_pkey")
    require_unique_violation(db.race(follow, follow), "follows_pkey")
    require(db.race(notify, notify))
    require(db.execute(f"""select (select count(*) from likes where user_id={actor}),
                                  (select count(*) from follows where follower_id={actor}),
                                  (select count(*) from notifications where actor_id={actor})"""), "1|1|1")
    require(db.execute(f"delete from users where id in ({owner},{actor})"))
    print("OK: concurrent registration, likes, follows, notifications and rollback", flush=True)
