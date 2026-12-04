package com.portpulse.ai;

import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonIgnoreProperties(ignoreUnknown = true)
public record GeminiResponse(
    List<Candidate> candidates
){
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Candidate(
        Content content
    ){}

    @JsonIgnoreProperties(ignoreUnknown = true)
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Content(
            String role,
            List<Part> parts) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Part(
            String text,
            FunctionCall functionCall,
            String thoughtSignature,
            Boolean thought
        ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FunctionCall(
            String name,
            Map<String, Object> args,
            String id
        ) {
    }


    
}
