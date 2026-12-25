"""Run the SQL checks against a private, disposable PostgreSQL 15+ cluster."""
import difflib
import hashlib
import os
from pathlib import Path
import re
import secrets
import socket
import subprocess
import tempfile

import concurrency

DB = Path(__file__).resolve().parents[1]
TESTS = DB / "tests"
BASE = "4ddedf1c4f350442e43d8934b409b9e6e8f4fafe"
SEED = "seed.sql"
SEED_MESSAGES = "seed_mesaj_bildirim.sql"
VERIFY_VERSION = "verify_version.sql"


def run(*args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def verified_changes(folder):
    """Validate the entire sequence before applying any SQL."""
    files = sorted(folder.glob("*.sql"))
    if not files:
        raise ValueError("No SQL changes found")
    entries = (folder / "manifest.sha256").read_text(encoding="utf-8").splitlines()
    for version, (script, entry) in enumerate(zip(files, entries, strict=True), 1):
        if not re.fullmatch(rf"{version:03d}_[a-z0-9_]+\.sql", script.name):
            raise ValueError(f"Expected version {version:03d}, found {script.name}")
        content = script.read_text(encoding="utf-8").encode("utf-8")
        if entry != f"{hashlib.sha256(content).hexdigest()}  {script.name}":
            raise ValueError(f"Manifest mismatch for {script.name}")
    return files


def check(env):
    def sql(db, *options, **kwargs):
        run("psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", db,
            *options, env=env, **kwargs)

    def expect_rejection(db, script, reason):
        try:
            sql(db, "-f", DB / script, stderr=subprocess.PIPE)
        except subprocess.CalledProcessError as error:
            if reason.encode() not in error.stderr:
                raise RuntimeError(error.stderr.decode("utf-8", "replace")) from error
        else:
            raise RuntimeError(f"Unexpected import accepted: {script}")

    def dump(db):
        data = run("pg_dump", "--schema-only", "-d", db, env=env,
                   stdout=subprocess.PIPE).stdout.decode("utf-8")
        # Recent pg_dump versions generate a random key on each invocation.
        return [line for line in data.replace("\r", "").splitlines(True)
                if not line.startswith(("\\restrict ", "\\unrestrict "))]

    changes = verified_changes(DB / "changes")
    sql("postgres", "-c", "create role anon nologin; create role authenticated nologin")
    for db in ("fresh", "upgrade"):
        run("createdb", db, env=env)
    sql("fresh", "-f", DB / "schema.sql")
    old = run("git", "-C", DB, "show", f"{BASE}:database/schema.sql",
              stdout=subprocess.PIPE).stdout
    sql("upgrade", input=old)
    # Real pre-001 data must survive the upgrade.
    sql("upgrade", "-f", DB / SEED)
    for script in changes:
        if script.name == "002_reserved_usernames.sql":
            sql("upgrade", "-c", "update users set username='SEARCH' where username='yeni_uye'")
            expect_rejection("upgrade", script, "users_username_not_reserved")
            sql("upgrade", "-c", "do $$begin update users set username='yeni_uye' "
                "where username='SEARCH'; if not found then raise exception 'Lost legacy user'; "
                "end if; end$$")
        sql("upgrade", "-f", script)
        print(f"Applied to temporary upgrade database: {script.name}", flush=True)
    for database in ("fresh", "upgrade"):
        sql(database, "-f", DB / VERIFY_VERSION)
    sql("fresh", "-f", DB / SEED)
    diff = "".join(difflib.unified_diff(dump("fresh"), dump("upgrade"), "fresh", "upgrade"))
    if diff:
        raise RuntimeError(diff)
    print(f"OK: schema.sql matches upgrade through {changes[-1].stem}", flush=True)
    # A missing name in the message joins must roll back the earlier notification inserts.
    sql("fresh", "-c", "update users set username='renamed' where username='mehmet_demir'")
    expect_rejection("fresh", SEED_MESSAGES, "47 örnek mesaj bekleniyordu")
    sql("fresh", "-c", "update users set username='mehmet_demir' where username='renamed'")
    for db in ("fresh", "upgrade"):
        sql(db, "-f", DB / SEED_MESSAGES)
        expect_rejection(db, SEED, "Veritabanı boş değil")
        expect_rejection(db, SEED_MESSAGES, "messages veya notifications boş değil")
        sql(db, "-f", TESTS / "integrity.sql", "-f", TESTS / "constraints.sql")
        print(f"OK: {db} integrity + constraints", flush=True)
    check_index_drift(sql)
    concurrency.check(env)
    sql("fresh", "-f", TESTS / "plans.sql")


def check_index_drift(sql):
    # Inject each fixture into a separate rolled-back transaction in the private cluster.
    verify = (DB / VERIFY_VERSION).read_text(encoding="utf-8")
    for name, replacement in (
        ("ix_notifications_actor", None),
        ("ix_notifications_recipient_created", "messages (recipient_id, created_at desc, id desc)"),
        ("ix_messages_pair_created", "messages (recipient_id, sender_id, created_at desc, id desc)"),
        ("ix_messages_recipient_created", "messages (recipient_id, created_at, id desc)"),
        ("ix_notifications_recipient_unread", "notifications (recipient_id) where read_at is not null"),
        ("ix_notifications_tweet", "notifications (tweet_id)"),
    ):
        # Each failing verification closes its connection, rolling back the fixture.
        ddl = f"BEGIN; DROP INDEX public.{name};"
        reason = "missing or invalid index"
        if replacement:
            ddl += f" CREATE INDEX {name} ON public.{replacement};"
            reason = "wrong definition for"
        try:
            fixture = verify.replace("begin read only;", ddl, 1)
            sql("fresh", input=fixture.encode(), stderr=subprocess.PIPE)
        except subprocess.CalledProcessError as error:
            if f"001: {reason} {name}".encode() not in error.stderr:
                raise
        else:
            raise RuntimeError(f"Accepted incorrect index: {name}")
    sql("fresh", "-f", DB / VERIFY_VERSION)


def main():
    # Ignore inherited service, database and credential settings.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("PG")}
    with tempfile.TemporaryDirectory(prefix="mavi-db-") as tmp:
        root = Path(tmp)
        data = root / "data"
        password = root / "password"
        password.write_text(secrets.token_hex(24), encoding="ascii")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        env.update(PGUSER="postgres", PGHOST="127.0.0.1", PGPORT=str(port),
                   PGPASSWORD=password.read_text(), PGCLIENTENCODING="UTF8",
                   PGOPTIONS="-c search_path=public,extensions",
                   LC_ALL="C")  # Localized psql messages may not be valid UTF-8.
        run("initdb", "-D", data, "-U", "postgres", "--no-locale", "--no-sync", "-E", "UTF8",
            "--auth=scram-sha-256", f"--pwfile={password}", env=env,
            stdout=subprocess.DEVNULL)
        password.unlink()
        log = root / "postgres.log"
        try:
            run("pg_ctl", "-D", data, "-l", log, "-o",
                f"-h 127.0.0.1 -p {port} -c unix_socket_directories=", "-w", "start", env=env)
        except subprocess.CalledProcessError:
            if log.exists():
                print(log.read_text(errors="replace"))
            raise
        try:
            check(env)
        finally:
            run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop", env=env)


if __name__ == "__main__":
    main()
