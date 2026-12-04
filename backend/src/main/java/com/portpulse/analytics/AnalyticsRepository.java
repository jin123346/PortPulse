package com.portpulse.analytics;

import java.time.LocalDate;
import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.portpulse.dashboard.PortRankingType;

@Repository 
public class AnalyticsRepository {

    private final JdbcClient jdbcClient;

    public AnalyticsRepository(JdbcClient jdbcClient){
        this.jdbcClient = jdbcClient;
    }

    public PeriodSummaryResponse findPeriodSummary(
        LocalDate startDate,
        LocalDate endDate,
        List<String> portCodes
    ){

        String sql = FIND_PERIOD_SUMMARY_SQL+ buildWhereClause(portCodes);
        
        return bindPeriodParams(sql, startDate, endDate, portCodes).query(PeriodSummaryResponse.class).single();
    }


    //기간별 전체 kpi 집계 sql 
    private static final String FIND_PERIOD_SUMMARY_SQL = """
            SELECT
                MIN(kpi_date) AS actual_start_date,
                MAX(kpi_date) AS actual_end_date,
                COUNT(DISTINCT kpi_date) AS data_days,
                SUM(arrivals) AS total_arrivals,
                SUM(departures) AS total_departures,
                SUM(arrivals) + SUM(departures) AS total_movements,
                ROUND(
                    SUM(arrivals)::numeric
                    / NULLIF(COUNT(DISTINCT kpi_date), 0), 2
                ) AS avg_daily_arrivals,
                ROUND(
                    SUM(departures)::numeric
                    / NULLIF(COUNT(DISTINCT kpi_date), 0), 2
                ) AS avg_daily_departures
            FROM mart.port_daily_kpi
            """;


    // 날짜별 입출항 추이
    public List<DailyTrendResponse> findDailyTrend(
        LocalDate startDate,
        LocalDate endDate,
        List<String> portCodes
    ){


        String sql = FIND_DAILY_TREND_SQL
                + buildWhereClause(portCodes)
                + """
                        GROUP BY kpi_date
                    )
                    SELECT
                        d.kpi_date,
                        s.total_arrivals,
                        s.total_departures,
                        s.total_movements
                    FROM date_series d
                    LEFT JOIN daily_stats s
                        ON d.kpi_date = s.kpi_date
                    ORDER BY d.kpi_date
                """;



        return bindPeriodParams(
                sql, startDate, endDate, portCodes)
            .query(DailyTrendResponse.class)
            .list();
    }
    //날짜별 입출항 추이 SQL
    private static final String FIND_DAILY_TREND_SQL = """
             WITH date_series AS (
                SELECT generate_series(
                    CAST(:startDate AS date),
                    CAST(:endDate AS date),
                    INTERVAL '1 day'
                )::date AS kpi_date
            ),
            daily_stats AS (
                SELECT
                    kpi_date,
                    SUM(arrivals) AS total_arrivals,
                    SUM(departures) AS total_departures,
                    SUM(arrivals) + SUM(departures) AS total_movements
                FROM mart.port_daily_kpi
            """;

    public List<PortDailyTrendResponse> findPortDailyTrend(
            LocalDate startDate,
            LocalDate endDate,
            List<String> portCodes
    ) {
        String sql = FIND_PORT_DAILY_TREND_SQL
                + buildWhereClause(portCodes)
                + """
                    ),
                    selected_ports AS (
                        SELECT
                            port_code,
                            MAX(port_name) AS port_name
                        FROM port_stats
                        GROUP BY port_code
                    )
                    SELECT
                        d.kpi_date,
                        p.port_code,
                        p.port_name,
                        s.total_arrivals,
                        s.total_departures,
                        s.total_movements
                    FROM date_series d
                    CROSS JOIN selected_ports p
                    LEFT JOIN port_stats s
                        ON d.kpi_date = s.kpi_date
                        AND p.port_code = s.port_code
                    ORDER BY d.kpi_date, p.port_code
                """;

        return bindPeriodParams( sql, startDate, endDate, portCodes)
                .query(PortDailyTrendResponse.class)
                .list();
    }

            // 항만별 날짜별 입출항 추이 SQL
    private static final String FIND_PORT_DAILY_TREND_SQL = """
            WITH date_series AS (
                SELECT generate_series(
                    CAST(:startDate AS date),
                    CAST(:endDate AS date),
                    INTERVAL '1 day'
                )::date AS kpi_date
            ),
            port_stats AS (
                SELECT
                    kpi_date,
                    port_code,
                    port_name,
                    arrivals AS total_arrivals,
                    departures AS total_departures,
                    arrivals + departures AS total_movements
                FROM mart.port_daily_kpi
            """;

    



    public List<PortPeriodStatsResponse> findPortPeriodStats(
        LocalDate startDate,
        LocalDate endDate,
        List<String> portCodes,
        PortRankingType rankingType
    ){
        String sql = FIND_PORT_PERIOD_STATS_SQL + buildWhereClause(portCodes)+PORT_PERIOD_STATS_ORDER;



        return bindPeriodParams(sql, startDate, endDate, portCodes)
            .param("rankingType",rankingType.name())
            .query(PortPeriodStatsResponse.class)
            .list();
    }
    
    private static final String PORT_PERIOD_STATS_ORDER = """
            GROUP BY port_code
            ORDER BY
                CASE :rankingType
                    WHEN 'ARRIVAL' THEN SUM(arrivals)
                    WHEN 'DEPARTURES' THEN SUM(departures)
                    WHEN 'TOTAL' THEN SUM(arrivals) + SUM(departures)
                END DESC NULLS LAST,
                port_code
            """;

    //항만별 기간 집계 SQL
    private static final String FIND_PORT_PERIOD_STATS_SQL = """
            SELECT
                port_code,
                MAX(port_name) AS port_name,
                MAX(region_key) AS region_key,
                COUNT(DISTINCT kpi_date) AS data_days,
                SUM(arrivals) AS total_arrivals,
                SUM(departures) AS total_departures,
                SUM(arrivals) + SUM(departures) AS total_movements,
                ROUND(
                    SUM(arrivals)::numeric
                    / NULLIF(COUNT(DISTINCT kpi_date), 0), 2
                ) AS avg_daily_arrivals,
                ROUND(
                    SUM(departures)::numeric
                    / NULLIF(COUNT(DISTINCT kpi_date), 0), 2
                ) AS avg_daily_departures
            FROM mart.port_daily_kpi
            """;


    private static final String PERIOD_WHERE_SQL = """
            WHERE kpi_date BETWEEN :startDate AND :endDate
              AND is_complete_day = true
            """;


    private String buildWhereClause(List<String> portCodes) {

        if (portCodes == null || portCodes.isEmpty()) {
            return PERIOD_WHERE_SQL;
        }

        return PERIOD_WHERE_SQL
                + " AND port_code IN (:portCodes)\n";
    }


    private JdbcClient.StatementSpec bindPeriodParams(
            String sql,
            LocalDate startDate,
            LocalDate endDate,
            List<String> portCodes) {
        JdbcClient.StatementSpec spec = jdbcClient.sql(sql)
                .param("startDate", startDate)
                .param("endDate", endDate);

        if (portCodes != null && !portCodes.isEmpty()) {
            spec.param("portCodes", portCodes);
        }

        return spec;
    }
    
}
