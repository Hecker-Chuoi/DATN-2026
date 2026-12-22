package com.datn.workservice.security;

import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.service.ProjectMemberService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.convert.converter.Converter;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Bảo vệ kênh STOMP /ws-work (fail-closed):
 * <ul>
 *   <li>CONNECT: bắt buộc {@code Authorization: Bearer <JWT Keycloak>}; principal = sub.</li>
 *   <li>SUBSCRIBE {@code /topic/work-items/{id}}: cần PROJECT_VIEW trên dự án của công việc (realm ADMIN được qua).</li>
 *   <li>SUBSCRIBE {@code /topic/projects/{id}/chat}: phòng trao đổi của dự án, cần PROJECT_VIEW trên dự án đó.</li>
 *   <li>Mọi kênh khác và SEND từ client: từ chối.</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final Pattern WORK_ITEM_TOPIC = Pattern.compile("^/topic/work-items/([0-9a-fA-F-]{36})$");
    private static final Pattern PROJECT_CHAT_TOPIC = Pattern.compile("^/topic/projects/([0-9a-fA-F-]{36})/chat$");

    private final JwtDecoder jwtDecoder;
    private final Converter<Jwt, AbstractAuthenticationToken> keycloakJwtAuthenticationConverter;
    private final WorkItemRepository workItemRepository;
    private final ProjectMemberService projectMemberService;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        StompCommand command = accessor.getCommand();
        if (StompCommand.CONNECT.equals(command)) {
            accessor.setUser(authenticate(accessor));
        } else if (StompCommand.SUBSCRIBE.equals(command)) {
            authorizeSubscribe(accessor.getUser(), accessor.getDestination());
        } else if (StompCommand.SEND.equals(command)) {
            throw new MessageDeliveryException("Client không được gửi message lên kênh này");
        }
        return message;
    }

    private Authentication authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null) header = accessor.getFirstNativeHeader("authorization");
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new MessageDeliveryException("Thiếu token xác thực WebSocket");
        }
        try {
            Jwt jwt = jwtDecoder.decode(header.substring(7).trim());
            AbstractAuthenticationToken auth = keycloakJwtAuthenticationConverter.convert(jwt);
            if (auth == null) throw new MessageDeliveryException("Token không hợp lệ");
            return auth;
        } catch (MessageDeliveryException e) {
            throw e;
        } catch (Exception e) {
            log.debug("WebSocket CONNECT bị từ chối: {}", e.getMessage());
            throw new MessageDeliveryException("Token không hợp lệ hoặc đã hết hạn");
        }
    }

    private void authorizeSubscribe(Principal principal, String destination) {
        if (!(principal instanceof Authentication auth) || destination == null) {
            throw new MessageDeliveryException("Chưa xác thực");
        }
        Matcher itemMatch = WORK_ITEM_TOPIC.matcher(destination);
        Matcher chatMatch = PROJECT_CHAT_TOPIC.matcher(destination);
        boolean isItem = itemMatch.matches();
        if (!isItem && !chatMatch.matches()) {
            throw new MessageDeliveryException("Không được đăng ký kênh " + destination);
        }
        boolean globalAdmin = auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (globalAdmin) return;

        UUID userId;
        UUID targetId;
        try {
            userId = UUID.fromString(auth.getName());
            targetId = UUID.fromString((isItem ? itemMatch : chatMatch).group(1));
        } catch (IllegalArgumentException e) {
            throw new MessageDeliveryException("Định danh không hợp lệ");
        }
        UUID projectId = isItem
                ? workItemRepository.findById(targetId)
                        .map(WorkItem::getProjectId)
                        .orElseThrow(() -> new MessageDeliveryException("Không tìm thấy công việc"))
                : targetId;
        if (!projectMemberService.hasPermission(projectId, userId, PermissionKey.PROJECT_VIEW)) {
            throw new MessageDeliveryException(isItem
                    ? "Bạn không có quyền theo dõi công việc này"
                    : "Bạn không có quyền xem phòng trao đổi của dự án này");
        }
    }
}
