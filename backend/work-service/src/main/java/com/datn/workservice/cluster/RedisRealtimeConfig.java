package com.datn.workservice.cluster;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

/** Chỉ khi chạy nhiều instance: nghe kênh tín hiệu realtime trên Redis. */
@Configuration
@ConditionalOnProperty(name = "app.cluster.redis-enabled", havingValue = "true")
public class RedisRealtimeConfig {

    @Bean
    public RedisMessageListenerContainer realtimeListenerContainer(RedisConnectionFactory connectionFactory,
                                                                   RedisRealtimeRelay relay) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(relay, new ChannelTopic(RedisRealtimeRelay.CHANNEL));
        return container;
    }
}
