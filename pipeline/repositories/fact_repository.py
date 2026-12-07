import logging

import psycopg2
from config.setting import SQL_DIR
from repositories.transform_sql import execute_transform_sql

logger = logging.getLogger(__name__)
FACT_SHIP_CALL_SQL = "fact_ship_call_load.sql"
FACT_CONTROL_EVENT_SQL = "fact_control_event_load.sql"
VESSEL_KIND_SQL="check_vssl_kind_update.sql"
# 선박 종류 데이터 새로 생긴거 있는지 없는지 체크 -> 있으면 insert, 없으면 pass

def check_vssl_kind_update(conn) -> list[tuple]:
    logger.info("check_vssl_kind_update.sql 실행")
    filename= VESSEL_KIND_SQL
    """선종 코드 자동 추가 + raw 이름 변경 감지. 바뀐 행 목록을 돌려줌."""
    sql = (SQL_DIR / filename).read_text(encoding="utf-8")
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
            rows = cur.fetchall()
        conn.commit()
    except psycopg2.Error:
        conn.rollback()
        logger.exception("선종 코드 점검 실패 — 건너뛰고 적재 계속")
        return []

    if not rows:
        logger.info("선종 코드 변경 없음")
        return []
    for cd, nm, raw_nm, is_new in rows:
        if is_new:
            logger.warning("새 선종 추가: %s %s → 관제 대상 여부 판단 필요", cd, raw_nm)
        else:
            logger.warning("선종명 변경 감지: %s 코드표='%s' / raw='%s'", cd, nm, raw_nm)
    logger.info("선종 코드 변경 감지 완료. %d건", len(rows))
    return rows


def load_fact_ship_call(conn):
    changes = check_vssl_kind_update(conn)
    elapsed = execute_transform_sql(conn, FACT_SHIP_CALL_SQL)
    return {"elapsed_sec": elapsed, "vessel_kind_changes": [list(row) for row in changes]}


def load_fact_control_event(conn):
    elapsed = execute_transform_sql(conn, FACT_CONTROL_EVENT_SQL)
    return {"filename": FACT_CONTROL_EVENT_SQL, "elaspsed_sec": elapsed}
