package com.portpulse.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PeriodSummaryResponse(
        LocalDate actualStartDate,
        LocalDate actualEndDate,
        Long dataDays,
        Long totalArrivals,
        Long totalDepartures,
        Long totalMovements,
        BigDecimal avgDailyArrivals,
        BigDecimal avgDailyDepartures
) {}
