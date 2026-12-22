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


def check(env):
    cmd = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-d", "fresh"]
    settings = dict(env, PGOPTIONS=env["PGOPTIONS"] + " -c statement_timeout=12000")

    def execute(sql, **overrides):
        return subprocess.run(cmd + ["-c", sql], env={**settings, **overrides},
                              capture_output=True, timeout=20, text=True, encoding="utf-8")

    def require(result, expected=""):
        if result.returncode or result.stdout.strip() != expected:
            raise RuntimeError(f"Expected {expected!r}, got {result.stdout!r} {result.stderr}")

    def race(first, peer, constraint=None):
        sql = f"begin; {first}; {WAIT_FOR_CONFLICT} commit;"
        with subprocess.Popen(cmd + ["-c", sql], env=settings) as writer:
            try:
                result = execute(WAIT_FOR_WRITER + peer, PGAPPNAME="race_peer")
                if writer.wait(timeout=15):
                    raise RuntimeError("First writer did not commit during the conflict")
            finally:
                if writer.poll() is None:
                    writer.kill()
        if constraint:
            if not result.returncode or "23505" not in result.stderr or constraint not in result.stderr:
                raise RuntimeError(f"Expected unique violation on {constraint}: {result.stderr}")
        else:
            require(result)

    def register(name, email):
        return f"""insert into users(username,display_name,email,password_hash)
                   select '{name}', 'Race', '{email}@example.org', password_hash
                   from users where username='ayse_kaya'"""

    actor = "(select id from users where username='race_actor')"
    owner = "(select id from users where username='race_owner')"
    tweet = f"(select id from tweets where user_id={owner})"
    like = f"insert into likes(user_id,tweet_id) values ({actor},{tweet})"
    follow = f"insert into follows(follower_id,following_id) values ({actor},{owner})"
    notify = f"""insert into notifications(recipient_id,actor_id,type)
                 values ({owner},{actor},'follow') on conflict do nothing"""

    race(register("race_actor", "first"), register("RACE_ACTOR", "second"), "users_username_key")
    require(execute(register("race_owner", "owner")))
    require(execute(f"insert into tweets(user_id,content) values ({owner},'race')"))

    # Force a notification failure after the like, then verify atomic rollback.
    failed = execute(f"begin; {like}; insert into notifications(recipient_id,actor_id,type) "
                     f"values ({actor},{actor},'follow'); commit;")
    if not failed.returncode or "notifications_not_self" not in failed.stderr:
        raise RuntimeError(f"Expected notification failure: {failed.stderr}")
    require(execute(f"select count(*) from likes where user_id={actor}"), "0")

    race(like, like, "likes_pkey")
    race(follow, follow, "follows_pkey")
    race(notify, notify)
    require(execute(f"""select (select count(*) from likes where user_id={actor}),
                               (select count(*) from follows where follower_id={actor}),
                               (select count(*) from notifications where actor_id={actor})"""), "1|1|1")
    require(execute(f"delete from users where id in ({owner},{actor})"))
    print("OK: concurrent registration, likes, follows, notifications and rollback", flush=True)
