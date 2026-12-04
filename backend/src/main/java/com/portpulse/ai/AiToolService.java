package com.portpulse.ai;

import java.util.Map;

import com.portpulse.dashboard.DashboardService;
import com.portpulse.dashboard.PortRankingType;
import com.portpulse.dashboard.TopPortsResponse;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AiToolService {

    private final DashboardService dashboardService;

    public Object execute(GeminiResponse.FunctionCall functionCall){

        String functionName = functionCall.name();
        Map<String, Object> args = functionCall.args();

        return switch(functionName){
            case "getTopPorts" -> {
                int days = ((Number) args.get("days")).intValue();

                if(days < 1 || days > 365){
                    throw new IllegalArgumentException(
                        "조회기간은 1~365일이어야 합니다."
                    );
                }

                String ranking = (String) args.getOrDefault("rankingType", "TOTAL");
                PortRankingType rankingType = PortRankingType.valueOf(ranking);
                yield getTopPorts(days, rankingType);
            }

            default -> throw new IllegalArgumentException(
                "지원하지 않는 함수 : " + functionName
            );
        };

    }

    private TopPortsResponse getTopPorts(
        int days,
        PortRankingType rankingType
    ){
        return dashboardService.getTopPorts(days, rankingType);
    }

}
