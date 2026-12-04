package com.portpulse.analytics;

import java.math.BigDecimal;

public record PortPeriodStatsResponse(
        String portCode,
        String portName,
        String regionKey,
        Long dataDays,
        Long totalArrivals,
        Long totalDepartures,
        Long totalMovements,
        BigDecimal avgDailyArrivals,
        BigDecimal avgDailyDepartures

) {
}
