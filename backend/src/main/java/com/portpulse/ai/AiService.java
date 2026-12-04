package com.portpulse.ai;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor 
public class AiService {

    private final GeminiClient geminiClient;
    private final AiToolService aiToolService;
    private final ConversationService conversationService;

    public ChatResponse chat(String conversationId,String prompt){
        long startTime = System.currentTimeMillis();

        if(prompt == null || prompt.isBlank()){
            throw new IllegalArgumentException("질문을 입력해 주세요.");
        }

        Conversation conversation = conversationService.getOrCreate(conversationId);
        List<ConversationMessage> history = conversation.getMessages();

        //gemini 일차호출
        GeminiResponse firstResponse = geminiClient.requestFunctionCall(
                prompt,
                history);

        GeminiResponse.Content modelContent = extractContent(firstResponse);

        //함수 호출 여부 확인
        Optional<GeminiResponse.FunctionCall> functionCall = extractFunctionCall(modelContent);
        String answer;
        String toolUsed = null;

        if(functionCall.isPresent()){
            GeminiResponse.FunctionCall call = functionCall.get();
            toolUsed = call.name();
            Object result = aiToolService.execute(call);

            // gemini 2차 호출
            GeminiResponse secondResponse = geminiClient.requestFunctionResponse(
                    prompt,
                    history,
                    modelContent,
                    toolUsed,
                    result);

            answer = extractText(extractContent(secondResponse));
        }else{
            // 일반 대화 처리
            answer = extractText(modelContent);
        }            


        conversation.addTurn(prompt, answer);

        long executionTimeMs= (System.currentTimeMillis() - startTime);

        return new ChatResponse(
                conversation.getConversationId(),
                answer,
                toolUsed,
                executionTimeMs
        );
    }



    private GeminiResponse.Content extractContent(GeminiResponse response){
        
        if( response ==null || response.candidates() == null || response.candidates().isEmpty()){
            throw new IllegalArgumentException("Ai 응답이 없습니다.");
        }

        GeminiResponse.Content content = response.candidates().get(0).content();

        if(content == null || content.parts()==null || content.parts().isEmpty()){
            throw new IllegalArgumentException("응답 내용이 없습니다.");
        }

        return content;
    }

    private String extractText(GeminiResponse.Content content){


        String text = content.parts().stream()
                            .filter(part -> !Boolean.TRUE.equals(part.thought()))
                            .map(GeminiResponse.Part::text)
                            .filter(Objects::nonNull)
                            .collect(Collectors.joining("\n"));
        if(text.isBlank()){
            throw new IllegalStateException("ai 가 생성한 답변이 없습니다.");
        }

        return text;
    }

    private Optional<GeminiResponse.FunctionCall> extractFunctionCall(
            GeminiResponse.Content content) {

        return content.parts().stream()
                .map(GeminiResponse.Part::functionCall)
                .filter(Objects::nonNull)
                .findFirst();
    }

    
}
