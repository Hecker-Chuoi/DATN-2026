package com.datn.workspaceservice.notification;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

/**
 * Gửi email mời cho người CHƯA có tài khoản (chưa có Keycloak sub nên không đi qua outbox → Kafka
 * như thông báo thường). Gọi thẳng endpoint nội bộ của notification-service.
 * <p>
 * Gửi SAU KHI transaction commit để không gửi mail cho lời mời bị rollback. Lỗi chỉ ghi log:
 * lời mời vẫn nằm trong DB, người mời huỷ rồi mời lại được.
 */
@Slf4j
@Component
public class InvitationEmailSender {

    private static final Map<String, String> ROLE_LABELS = Map.of(
            "OWNER", "Chủ sở hữu",
            "ADMIN", "Quản trị viên",
            "MEMBER", "Thành viên",
            "GUEST", "Khách");

    private final RestClient restClient;
    private final String frontendUrl;

    @Autowired
    public InvitationEmailSender(@Value("${app.services.notification.url:http://localhost:9994}") String notificationUrl,
                                 @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout((int) Duration.ofSeconds(3).toMillis());
        factory.setReadTimeout((int) Duration.ofSeconds(5).toMillis());
        this.restClient = RestClient.builder().baseUrl(notificationUrl).requestFactory(factory).build();
        this.frontendUrl = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }

    /** Link trong mail: trang đăng ký, email điền sẵn, đăng nhập xong chuyển tới trang lời mời. */
    public String signupLink(String email) {
        return frontendUrl + "/register?email=" + URLEncoder.encode(email, StandardCharsets.UTF_8)
                + "&next=" + URLEncoder.encode("/invitations", StandardCharsets.UTF_8);
    }

    /** Gửi mail "mời đăng ký & tham gia workspace" sau khi transaction hiện tại commit. */
    public void sendWorkspaceSignupInvite(String email, String inviterName, String workspaceName,
                                          String role, int ttlDays) {
        Map<String, Object> body = Map.of(
                "to", email,
                "subject", "[DATN-2026] Lời mời tham gia không gian làm việc " + workspaceName,
                "template", "invite-signup",
                "vars", Map.of(
                        "inviter_name", inviterName,
                        "target_kind", "không gian làm việc",
                        "target_name", workspaceName,
                        "role", ROLE_LABELS.getOrDefault(role, role),
                        "email", email,
                        "ttl_days", String.valueOf(ttlDays),
                        "link", signupLink(email)));
        afterCommit(() -> post(body, email));
    }

    private void post(Map<String, Object> body, String to) {
        try {
            restClient.post().uri("/internal/notifications/email/template").body(body).retrieve().toBodilessEntity();
            log.info("Đã gửi email mời đăng ký tới {}", to);
        } catch (Exception e) {
            log.error("Không gửi được email mời tới {}: {}", to, e.getMessage());
        }
    }

    private static void afterCommit(Runnable task) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }
}
