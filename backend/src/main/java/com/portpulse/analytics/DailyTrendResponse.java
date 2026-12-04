package com.portpulse.analytics;

import java.time.LocalDate;

public record DailyTrendResponse(
        LocalDate kpiDate,
        Long totalArrivals,
        Long totalDepartures,
        Long totalMovements
) {
}