package com.portpulse.ai;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

@Service 
public class ConversationService {
    
    private static final int MAX_CONVERSATIONS=20;

    private static final Duration SESSION_TIMEOUT = Duration.ofMinutes(30);

    private final Map<String, Conversation> conversations = new ConcurrentHashMap<>();


    public synchronized Conversation getOrCreate(
            String conversationId) {
        removeExpiredConversations();

        if (conversationId != null
                && !conversationId.isBlank()) {

            Conversation conversation = conversations.get(conversationId);

            if (conversation != null) {
                conversation.touch();
                return conversation;
            }
        }

        return createConversation();
    }

    // 신규 대화 세션 생성
    private Conversation createConversation() {

        if (conversations.size() >= MAX_CONVERSATIONS) {
            removeOldestConversation();
        }

        String conversationId = UUID.randomUUID().toString();

        Conversation conversation = new Conversation(conversationId);

        conversations.put(conversationId, conversation);

        return conversation;
    }

    // 만료된 대화 세션 삭제
    private void removeExpiredConversations() {

        Instant now = Instant.now();

        conversations.entrySet().removeIf(entry -> !entry.getValue()
                .getLastAccessedAt()
                .plus(SESSION_TIMEOUT)
                .isAfter(now));
    }


    // 가장 오래 사용하지 않은 대화 세션 삭제
    private void removeOldestConversation() {

        conversations.values().stream()
                .min(Comparator.comparing(
                        Conversation::getLastAccessedAt))
                .ifPresent(conversation -> conversations.remove(
                        conversation.getConversationId()));
    }

    // 특정 대화 세션 삭제
    public synchronized void deleteConversation(
            String conversationId) {
        if (conversationId != null) {
            conversations.remove(conversationId);
        }
    }

    // 현재 저장된 대화 세션 수 확인
    public synchronized int getConversationCount() {

        removeExpiredConversations();

        return conversations.size();
    }
}
