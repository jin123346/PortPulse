package com.portpulse.ai;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;


@Component
public class GeminiClient {

    private final RestClient restClient;

    private static final String SYSTEM_INSTRUCTION = """
            당신은 Port Pulse의 항만 데이터 분석 AI입니다.

            [대화 컨텍스트 규칙]
            1. 후속 질문에서는 이전 조회 조건을 유지합니다.
            2. 사용자가 명시적으로 변경한 조건만 변경합니다.
            3. 조회 기간만 변경하면 이전 집계 기준을 유지합니다.
            4. 집계 기준만 변경하면 이전 조회 기간을 유지합니다.
            5. 이전 집계 기준도 없는 경우에만 TOTAL을 사용합니다.

            [데이터 분석 규칙]
            1. 조회 도구가 반환한 실제 데이터를 기반으로 답변합니다.
            2. 조회하지 않은 수치를 임의로 생성하지 않습니다.
            3. 실제 집계값이 동일하면 증가 또는 감소했다고 표현하지 않습니다.
            4. 데이터 미제공과 실제 0건을 구분합니다.
            5. 요청된 집계 기준에 맞춰 순위를 설명합니다.
            6. 조회 결과의 순위를 임의로 변경하지 않습니다.
            """;


    public GeminiClient(
        @Value("${gemini.api-key}") String apiKey
    ){
        this.restClient = RestClient.builder()
        .baseUrl("https://generativelanguage.googleapis.com/v1beta")
        .defaultHeader("x-goog-api-key",apiKey)
        .build();

    }

    public String generateContent(String prompt){
        

        Map<String, Object> requestBody = Map.of(
        "contents", List.of(
                Map.of(
                    "parts", List.of(
                                Map.of("text",prompt)
                        )
                    )
                )
            );

        return restClient.post()
                .uri("/models/gemini-3.5-flash-lite:generateContent")
                .body(requestBody)
                .retrieve()
                .body(String.class);

    
    }
    


    public GeminiResponse requestFunctionCall(
            String prompt,
            List<ConversationMessage> history
        ){
        Map<String, Object> function = Map.of(
                "name", "getTopPorts",
                "description", """
                        지정한 최근 일수 동안 항만별 입출항 순위를 조회합니다.

                        후속 질문인 경우 이전 대화의 조회 기간과 집계 기준을 유지합니다.
                        사용자가 변경을 요청한 조건만 변경합니다.

                        현재 질문과 이전 대화 모두에서 입항 또는 출항 기준을
                        확인할 수 없는 경우 TOTAL을 사용합니다.
                        """,
                "parameters", Map.of(
                        "type", "OBJECT",
                        "properties", Map.of(
                                "days", Map.of(
                                        "type", "INTEGER",
                                        "description",
                                        """
                                                조회할 최근 일수.
                                                후속 질문에서 기간 변경 요청이 없다면
                                                이전 대화의 조회 일수를 유지합니다.
                                                """),
                                "rankingType",Map.of(
                                            "type","String",
                                            "enum",List.of(
                                                "ARRIVAL",
                                                "DEPARTURES",
                                                "TOTAL"
                                            ),
                                            "description", """
                                                ARRIVAL: 입항 건수 기준
                                                DEPARTURES: 출항 건수 기준
                                                TOTAL: 전체 입출항 건수 기준

                                                현재 질문에 기준이 명시되지 않으면
                                                이전 대화의 집계 기준을 유지합니다.
                                                이전 기준도 없으면 TOTAL을 사용합니다.
                                                """ 
                                            )    
                                    ),
                        "required", List.of("days","rankingType")));

        Map<String, Object> requestBody = Map.of(
                "contents", buildContents(history, prompt),
                "tools", List.of(
                        Map.of(
                                "functionDeclarations", List.of(function))),
                "systemInstruction", Map.of(
                        "parts", List.of(
                                Map.of("text", SYSTEM_INSTRUCTION))));

        return restClient.post()
                .uri("/models/gemini-3.5-flash-lite:generateContent")
                .contentType(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .body(GeminiResponse.class);
    }



    public GeminiResponse requestFunctionResponse(
        String prompt,
        List<ConversationMessage> history,
        GeminiResponse.Content modelContent,
        String functionName,
        Object result
    ){
        Map<String,Object> functionResponse = new HashMap<>();

        functionResponse.put("name",functionName);
        functionResponse.put("response",Map.of("result",result));

        modelContent.parts().stream()
                    .map(GeminiResponse.Part::functionCall)
                    .filter(Objects::nonNull)
                    .filter(call -> functionName.equals(call.name()))
                    .findFirst()
                    .ifPresent(call -> {
                        if(call.id() != null){
                            functionResponse.put("id",call.id());
                        }
                    });

        // ① 이전 대화 이력 + 현재 사용자 질문
        List<Map<String, Object>> contents = buildContents(history, prompt);
        // ② Gemini의 Function Call 응답
        contents.add(
                Map.of(
                        "role", "model",
                        "parts", modelContent.parts()));

        // ③ 실제 DB 조회 결과
        contents.add(
                Map.of(
                        "role", "user",
                        "parts", List.of(
                                Map.of(
                                        "functionResponse",
                                        functionResponse))));

        Map<String, Object> requestBody = Map.of(
                "contents", contents,
                "systemInstruction", Map.of(
                        "parts", List.of(
                                Map.of("text", SYSTEM_INSTRUCTION))));

        return restClient.post()
                .uri("/models/gemini-3.5-flash-lite:generateContent")
                .contentType(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .body(GeminiResponse.class);
    }


    private List<Map<String, Object>> buildContents(
        List<ConversationMessage> history,
        String prompt

    ){
        List<Map<String,Object>> contents= new ArrayList<>();

        for(ConversationMessage message : history){
            contents.add(Map.of(
                "role",message.role(),
                "parts",List.of(Map.of("text",message.text()))
            ));

        }

        contents.add(Map.of("role","user",
            "parts",List.of(Map.of("text",prompt))
        ));

        return contents;
    }



    
}
