package com.portpulse.ai;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;


public class Conversation {
    private final String conversationId;

    private final List<ConversationMessage> messages = new ArrayList<>();

    private Instant lastAccessedAt;

    public Conversation(String conversationId){
        this.conversationId = conversationId;
        this.lastAccessedAt = Instant.now();
    }

    public String getConversationId() {
        return conversationId;
    }

    public synchronized List<ConversationMessage> getMessages() {
        return List.copyOf(messages);
    }

    public synchronized Instant getLastAccessedAt() {
        return lastAccessedAt;
    }

    public synchronized void touch() {
        this.lastAccessedAt = Instant.now();
    }

    public synchronized void addTurn(
            String userMessage,
            String modelMessage
    ) {
        messages.add(
                new ConversationMessage("user", userMessage)
        );

        messages.add(
                new ConversationMessage("model", modelMessage)
        );

        // 최근 10회 질의·응답 유지
        while (messages.size() > 20) {
            messages.subList(0, 2).clear();
        }

        touch();
    }
}
