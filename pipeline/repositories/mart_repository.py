from repositories.transform_sql import execute_transform_sql

MART_LOAD_SQL = "mart_port_daily_kpi_load.sql"


def load_mart_data(conn):
    elapsed = execute_transform_sql(conn, MART_LOAD_SQL)
    return {"file": MART_LOAD_SQL, "elapsed_sec": elapsed}
