package com.portpulse.dashboard;

import java.time.LocalDate;
import java.util.List;

public record TopPortsResponse(
    LocalDate startDate,
    LocalDate endDate,
    PortRankingType rankingType,
    List<TopPortResponse> ports
) {
    
}
