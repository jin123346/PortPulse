package com.portpulse.analytics;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.portpulse.dashboard.PortRankingType;

import lombok.RequiredArgsConstructor;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;


@RestController 
@RequiredArgsConstructor 
@RequestMapping("/api/analytics")
public class AnalyticsController {
    private final AnalyticsService analyticsService;

    @GetMapping("/period")
    public PeriodAnalyticsResponse getPeriodAnalytics(

            @RequestParam("startDate")
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate startDate,

            @RequestParam("endDate")
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate endDate,

            @RequestParam(
                    value = "portCodes",
                    required = false
            )
            List<String> portCodes,

            @RequestParam(
                    value = "rankingType",
                    defaultValue = "TOTAL"
            )
            PortRankingType rankingType
    ) {
        return analyticsService.getPeriodAnalytics(
                startDate,
                endDate,
                portCodes,
                rankingType
        );
    }

    // @GetMapping("/summary")
    // public String getPeriodSummary(@RequestParam String param) {
    //     return new String();
    // }

    // @GetMapping("/trend")
    // public String getDailyTrend(@RequestParam String param) {
    //     return new String();
    // }
    

    // @GetMapping("/ports")
    // public String getPortPeriodStats(@RequestParam String param) {
    //     return new String();
    // }

    // @GetMapping("/port-comparison")
    // public String getPortComparison(@RequestParam String param) {
    //     return new String();
    // }

    // @GetMapping("/period-comparison")
    // public String getPeriodComparison(@RequestParam String param) {
    //     return new String();
    // }


    @GetMapping("/ranking")
    public String getTopPorts(@RequestParam String param) {
        return new String();
    }



    
    
}
