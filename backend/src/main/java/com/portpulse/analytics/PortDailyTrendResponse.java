package com.portpulse.analytics;

import java.time.LocalDate;

public record PortDailyTrendResponse(
    LocalDate kpiDate,
        String portCode,
        String portName,
        Long totalArrivals,
        Long totalDepartures,
        Long totalMovements
) {
    
}
