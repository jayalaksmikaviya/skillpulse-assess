package com.skillpulse.assess.service;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Publishes real-time assessment events over STOMP WebSockets:
 *  - /topic/monitor                 -> Trainer overview dashboard
 *  - /topic/session/{sessionId}     -> Trainer live monitor & active student exam screens
 */
@Service
public class LiveEventPublisher {
    private final SimpMessagingTemplate messaging;

    public LiveEventPublisher(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    public void publishSessionEvent(Long sessionId, String eventType, Object payload) {
        Map<String, Object> msg = new LinkedHashMap<>();
        msg.put("type", eventType);
        msg.put("sessionId", sessionId);
        msg.put("timestamp", Instant.now().toString());
        msg.put("payload", payload);

        if (sessionId != null) {
            messaging.convertAndSend("/topic/session/" + sessionId, msg);
        }
        messaging.convertAndSend("/topic/monitor", msg);
    }
}
