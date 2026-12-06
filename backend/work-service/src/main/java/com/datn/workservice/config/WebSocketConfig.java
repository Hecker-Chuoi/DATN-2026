package com.datn.workservice.config;

import com.datn.workservice.security.StompAuthChannelInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * WebSocket STOMP cho cộng tác realtime trên từng công việc (khác kênh thông báo cá nhân của notification-service).
 * <ul>
 *   <li>Endpoint {@code /ws-work} (qua gateway: {@code /work/ws-work}), WebSocket thuần, không SockJS.</li>
 *   <li>Kênh {@code /topic/work-items/{id}}: tín hiệu "bình luận / thuộc tính vừa đổi"; client tự gọi REST để tải lại,
 *       nên quyền xem dữ liệu vẫn do REST kiểm tra.</li>
 *   <li>Xác thực JWT ở frame CONNECT, kiểm tra PROJECT_VIEW khi SUBSCRIBE — {@link StompAuthChannelInterceptor}.</li>
 * </ul>
 * Broker đơn giản trong bộ nhớ: chạy nhiều instance work-service thì cần broker relay hoặc Redis Pub/Sub.
 */
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final StompAuthChannelInterceptor stompAuthChannelInterceptor;

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws-work").setAllowedOriginPatterns("*");
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        ThreadPoolTaskScheduler heartbeat = new ThreadPoolTaskScheduler();
        heartbeat.setPoolSize(1);
        heartbeat.setThreadNamePrefix("ws-work-heartbeat-");
        heartbeat.initialize();
        registry.enableSimpleBroker("/topic")
                .setHeartbeatValue(new long[]{10000, 10000})
                .setTaskScheduler(heartbeat);
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(stompAuthChannelInterceptor);
    }
}
