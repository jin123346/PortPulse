package com.portpulse.ai;

import java.util.List;
import java.util.Objects;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;
    private final AiToolService aiToolService;
    private final GeminiClient geminiClient;





    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody ChatRequest request) {
        return aiService.chat(request.conversationId(),
                request.message());
    }


    // @PostMapping("/test-function")
    // public GeminiResponse testFunction(@RequestBody ChatRequest request) {
        
    //     return geminiClient.requestFunctionCall(
    //             request.message(),
    //             List.of());
    // }


    // @PostMapping("/test-tool")
    // public Object testTool(@RequestBody ChatRequest request) {

    //     GeminiResponse response = geminiClient.requestFunctionCall(request.message(),List.of());

    //     GeminiResponse.FunctionCall functionCall = response.candidates()
    //             .get(0)
    //             .content()
    //             .parts()
    //             .stream()
    //             .map(GeminiResponse.Part::functionCall)
    //             .filter(Objects::nonNull)
    //             .findFirst()
    //             .orElseThrow(() -> new IllegalStateException(
    //                     "함수 호출 결과가 없습니다."));

        

    //     return aiToolService.execute(functionCall);
    // }

    // @PostMapping("/test-agent")
    // public GeminiResponse testAgent(
    //         @RequestBody ChatRequest request) {
    //     // ① Gemini 1차 호출
    //     GeminiResponse response = geminiClient.requestFunctionCall(request.message(),List.of());

    //     GeminiResponse.Content modelContent = response.candidates()
    //             .get(0)
    //             .content();

    //     // ② 실행할 함수 추출
    //     GeminiResponse.FunctionCall functionCall = modelContent.parts()
    //             .stream()
    //             .map(GeminiResponse.Part::functionCall)
    //             .filter(Objects::nonNull)
    //             .findFirst()
    //             .orElseThrow(() -> new IllegalStateException(
    //                     "함수 호출 결과가 없습니다."));

    //     // ③ 실제 DB 조회
    //     Object result = aiToolService.execute(functionCall);

    //     // ④ Gemini 2차 호출
    //     return geminiClient.requestFunctionResponse(
    //             request.message(),
    //             List.of(),
    //             modelContent,
    //             functionCall.name(),
    //             result);
    // }


    
    

    
    
}
