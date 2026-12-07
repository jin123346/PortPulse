import os
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, skipUnless
from unittest.mock import patch

import psycopg2

import main
from db import postgres
from repositories import transform_sql
from services import pipeline_service, transform_service


class PipelineExitTests(TestCase):
    @patch.object(main, "setup_logging")
    @patch.object(main, "parse_args")
    @patch.object(main, "run_pipeline")
    def test_exit_status_for_airflow(self, run_pipeline, parse_args, setup_logging):
        for status, code in (("SUCCESS", 0), ("FAILED", 1), ("PARTIAL_SUCCESS", 1)):
            with self.subTest(status=status):
                run_pipeline.return_value = {"run_key": "test", "status": status}
                self.assertEqual(main.main(), code)

        run_pipeline.side_effect = postgres.PipelineAlreadyRunning("locked")
        self.assertEqual(main.main(), 1)
        run_pipeline.side_effect = KeyboardInterrupt()
        self.assertEqual(main.main(), 130)


@skipUnless(os.getenv("PORTPULSE_TEST_POSTGRES_DSN"), "Requires an isolated PostgreSQL test database")
class PostgreSQLReliabilityTests(TestCase):
    def connect(self):
        return psycopg2.connect(os.environ["PORTPULSE_TEST_POSTGRES_DSN"])

    def test_lock_rejects_second_runner_and_is_released_after_failure(self):
        with patch.object(postgres, "get_connection", self.connect):
            with self.assertRaisesRegex(RuntimeError, "first runner failed"):
                with postgres.pipeline_run_lock():
                    with patch.object(pipeline_service, "create_pipeline_run") as create_run:
                        with self.assertRaises(postgres.PipelineAlreadyRunning):
                            pipeline_service.run_pipeline("ALL", "20261007", "20261007", "I", 100, "AIRFLOW")
                        create_run.assert_not_called()
                    raise RuntimeError("first runner failed")

            with postgres.pipeline_run_lock():
                pass

    def test_mart_failure_rolls_back_fact_and_retry_commits_all_steps(self):
        def connect_transform():
            conn = self.connect()
            with conn.cursor() as cursor:
                cursor.execute("SET search_path TO portpulse_p1_test, public")
            return conn

        with closing(self.connect()) as setup:
            with setup, setup.cursor() as cursor:
                cursor.execute("CREATE SCHEMA portpulse_p1_test")
            try:
                with setup, setup.cursor() as cursor:
                    cursor.execute("CREATE TABLE portpulse_p1_test.steps (name text PRIMARY KEY)")

                with TemporaryDirectory() as directory:
                    sql_dir = Path(directory)
                    (sql_dir / "check_vssl_kind_update.sql").write_text("SELECT NULL WHERE FALSE;", encoding="utf-8")
                    (sql_dir / "fact_ship_call_load.sql").write_text(
                        "BEGIN;\nINSERT INTO steps VALUES ('ship');\nCOMMIT;\n", encoding="utf-8"
                    )
                    (sql_dir / "fact_control_event_load.sql").write_text(
                        "BEGIN;\nINSERT INTO steps VALUES ('control');\nCOMMIT;\n", encoding="utf-8"
                    )
                    mart = sql_dir / "mart_port_daily_kpi_load.sql"
                    mart.write_text("BEGIN;\nSELECT 1 / 0;\nCOMMIT;\n", encoding="utf-8")

                    with (
                        patch.object(transform_service, "get_connection", connect_transform),
                        patch.object(transform_sql, "SQL_DIR", sql_dir),
                        patch("repositories.fact_repository.SQL_DIR", sql_dir),
                        patch.object(transform_service, "get_monitoring_summary") as monitor,
                    ):
                        with self.assertLogs(transform_service.logger, level="ERROR"):
                            result = transform_service.run_transform_service()
                        self.assertEqual((result["status"], result["failed_step"]), ("FAILED", "mart_port_daily_kpi"))
                        monitor.assert_not_called()
                        with setup, setup.cursor() as cursor:
                            cursor.execute("SELECT name FROM portpulse_p1_test.steps")
                            self.assertEqual(cursor.fetchall(), [])

                        mart.write_text("BEGIN;\nINSERT INTO steps VALUES ('mart');\nCOMMIT;\n", encoding="utf-8")
                        self.assertEqual(transform_service.run_transform_service()["status"], "SUCCESS")
                        monitor.assert_called_once()
                        with setup, setup.cursor() as cursor:
                            cursor.execute("SELECT name FROM portpulse_p1_test.steps ORDER BY name")
                            self.assertEqual(cursor.fetchall(), [("control",), ("mart",), ("ship",)])
            finally:
                with setup, setup.cursor() as cursor:
                    cursor.execute("DROP TABLE IF EXISTS portpulse_p1_test.steps")
                    cursor.execute("DROP SCHEMA IF EXISTS portpulse_p1_test")
