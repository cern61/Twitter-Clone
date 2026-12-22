"""Failure paths that cannot be exercised by a healthy PostgreSQL installation."""
import io
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

import run


class DatabaseRunnerTests(unittest.TestCase):
    def test_start_failure_without_log_keeps_original_error(self):
        error = subprocess.CalledProcessError(1, "pg_ctl")
        with patch.object(run, "run", side_effect=[None, error]):
            with self.assertRaises(subprocess.CalledProcessError) as raised:
                run.main()
            self.assertIs(raised.exception, error)

    def test_start_failure_preserves_error_and_shows_server_log(self):
        def fail_start(command, *args, **kwargs):
            if command == "pg_ctl":
                log = Path(args[args.index("-l") + 1])
                log.write_text("port already in use", encoding="utf-8")
                raise subprocess.CalledProcessError(1, "pg_ctl")

        with patch.object(run, "run", side_effect=fail_start), patch("sys.stdout", new_callable=io.StringIO) as output:
            with self.assertRaises(subprocess.CalledProcessError):
                run.main()
            self.assertIn("port already in use", output.getvalue())

    def test_failed_check_still_stops_private_cluster(self):
        with patch.object(run, "run") as invoke, patch.object(run, "check", side_effect=RuntimeError("failed")):
            with self.assertRaisesRegex(RuntimeError, "failed"):
                run.main()
            start, stop = invoke.call_args_list[-2:]
            self.assertEqual(start.args[-1], "start")
            self.assertEqual(stop.args[-1], "stop")
            self.assertEqual(start.args[2], stop.args[2])
            self.assertFalse(stop.args[2].exists())

    def test_schema_drift_reports_both_versions(self):
        def changed_dump(command, *args, **kwargs):
            return subprocess.CompletedProcess(command, 0, stdout=str(args[-1]).encode())

        with patch.object(run, "run", side_effect=changed_dump):
            with self.assertRaisesRegex(RuntimeError, r"(?s)-fresh.*\+upgrade"):
                run.check({})

    def test_missing_rejection_fails_check(self):
        with patch.object(run, "run", return_value=subprocess.CompletedProcess("stub", 0, stdout=b"")):
            with self.assertRaisesRegex(RuntimeError, "Unexpected import accepted"):
                run.check({})

    def test_wrong_rejection_reason_is_not_a_pass(self):
        def wrong_error(command, *args, **kwargs):
            if kwargs.get("stderr") == subprocess.PIPE:
                raise subprocess.CalledProcessError(1, command, stderr=b"permission denied")
            return subprocess.CompletedProcess(command, 0, stdout=b"")

        with patch.object(run, "run", side_effect=wrong_error):
            with self.assertRaisesRegex(RuntimeError, "permission denied"):
                run.check({})
