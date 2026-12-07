package com.portpulse.pipeline;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class PipelineRunRepository {

    private final JdbcClient jdbcClient;

    private static final String FIND_RECENT_SQL= """
                select run_id , pipeline_name, run_key, status,
                start_date, end_date, started_at,finished_at,
                error_message, trigger_source
                FROM audit.pipeline_run
                order by run_id desc
                limit :limit
            """;

    private static final String FIND_BY_TARGET_DATE_SQL= """
                select run_id , pipeline_name, run_key, status,
                start_date, end_date, started_at,finished_at,
                error_message, trigger_source
                FROM audit.pipeline_run
                where start_date <= :endDate
                and end_date   >= :startDate
                order by run_id desc
                limit :limit
            """;

    // Same key as pipeline_run_lock in pipeline/db/postgres.py.
    private static final String PIPELINE_LOCKED_SQL = """
                select not pg_try_advisory_xact_lock(1347375700, 1)
            """;


    public List<PipelineRunResponse> findRecent(int limit){
        return jdbcClient.sql(FIND_RECENT_SQL)
                .param("limit",limit)
                .query(PipelineRunResponse.class)
                .list();
    }

    public boolean isExecutionLocked(){
        return jdbcClient.sql(PIPELINE_LOCKED_SQL)
                .query(Boolean.class)
                .single();
    }

    public List<PipelineRunResponse> findByTargetDate(LocalDate startDate , LocalDate endDate, int limit){

        LocalDate lastDate = (endDate == null) ? startDate : endDate;
        return jdbcClient.sql(FIND_BY_TARGET_DATE_SQL)
                .param("limit",limit)
                .param("startDate",startDate)
                .param("endDate",lastDate)
                .query(PipelineRunResponse.class)
                .list();
    }


}

