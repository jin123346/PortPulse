package com.portpulse.dashboard;

public record TopPortResponse(
    String portCode,
    String portName,
    Long totalArrivals,
    Long totalDepartures,
    Long TotalMovements
) {


    
}
