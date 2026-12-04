package com.portpulse.ai;

public record ChatResponse(
    String conversationId,
    String message,
    String toolUsed,
    long executionTimeMs
) {
    
}
