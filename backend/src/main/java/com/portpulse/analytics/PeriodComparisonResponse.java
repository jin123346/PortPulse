package com.portpulse.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;

//이전 동일 기간 대비
public record PeriodComparisonResponse(
        LocalDate startDate,
        LocalDate endDate,
        LocalDate previousStartDate,
        LocalDate previousEndDate,

        PeriodSummaryResponse current,
        PeriodSummaryResponse previous,

        BigDecimal arrivalsChangePct,
        BigDecimal departuresChangePct,
        BigDecimal movementsChangePct
) {
    
}
