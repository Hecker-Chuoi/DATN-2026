package com.datn.workservice.cluster;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Tín hiệu realtime khi work-service chạy nhiều instance ({@code app.cluster.redis-enabled=true}).
 * Broker STOMP nằm trong bộ nhớ từng instance: instance xử lý request publish lên Redis, mọi instance (kể cả chính nó)
 * nhận và đẩy cho các phiên WebSocket mình đang giữ, nên mỗi phiên nhận đúng một lần.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "app.cluster.redis-enabled", havingValue = "true")
public class RedisRealtimeRelay implements MessageListener {

    public static final String CHANNEL = "datn:work:realtime";

    private final StringRedisTemplate redis;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    public RedisRealtimeRelay(StringRedisTemplate redis, SimpMessagingTemplate messagingTemplate, ObjectMapper objectMapper) {
        this.redis = redis;
        this.messagingTemplate = messagingTemplate;
        this.objectMapper = objectMapper;
    }

    /** Ném lỗi nếu Redis không nhận: bên gọi tự gửi tại chỗ thay thế. */
    public void publish(String destination, Map<String, Object> signal) throws Exception {
        redis.convertAndSend(CHANNEL, objectMapper.writeValueAsString(Map.of("d", destination, "m", signal)));
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            JsonNode root = objectMapper.readTree(new String(message.getBody(), StandardCharsets.UTF_8));
            String destination = root.path("d").asText(null);
            JsonNode payload = root.get("m");
            if (destination == null || payload == null) return;
            messagingTemplate.convertAndSend(destination, payload);
        } catch (Exception e) {
            log.warn("Bỏ qua tín hiệu realtime hỏng từ Redis: {}", e.getMessage());
        }
    }
}
