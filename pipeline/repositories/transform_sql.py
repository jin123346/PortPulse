import logging
import re
import time

from config.setting import SQL_DIR

logger = logging.getLogger(__name__)


def execute_transform_sql(conn, filename: str) -> float:
    sql = (SQL_DIR / filename).read_text(encoding="utf-8")
    # Keep the transaction wrapper for standalone SQL use. The pipeline owns
    # the transaction across all three files.
    sql, openings = re.subn(r"(?m)^BEGIN;[ \t]*$", "", sql, count=1)
    sql = sql.rstrip()
    if openings != 1 or not sql.endswith("\nCOMMIT;"):
        raise ValueError(f"Missing standalone transaction wrapper in {filename}")
    sql = sql.removesuffix("COMMIT;")
    start = time.perf_counter()
    with conn.cursor() as cursor:
        cursor.execute(sql)
    elapsed = round(time.perf_counter() - start, 1)
    logger.info("%s 완료 (%.1f초)", filename, elapsed)
    return elapsed
