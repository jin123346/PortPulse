package com.portpulse.analytics;

import java.time.LocalDate;
import java.util.List;

import com.portpulse.dashboard.PortRankingType;

public record PeriodAnalyticsResponse(
    LocalDate startDate,
    LocalDate endDate,
    List<String> portCodes,
    PortRankingType rankingType,
    PeriodSummaryResponse summary,
    List<DailyTrendResponse> dailyTrend,
    List<PortPeriodStatsResponse> portStats,
    List<PortDailyTrendResponse> portDailyTrend,
    PeriodComparisonResponse periodComparison
) {
    
}
