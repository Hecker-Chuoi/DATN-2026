package com.datn.identity_service.config;

import com.datn.identity_service.client.WorkspaceClient;
import com.datn.identity_service.entity.User;
import com.datn.identity_service.repository.UserRepository;
import com.datn.identity_service.service.KeycloakService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Tạo sẵn các tài khoản mặc định (Keycloak + bảng users) mỗi lần identity-service khởi động.
 * Idempotent, xử lý cả trường hợp tài khoản bị mất ở một trong hai phía:
 * <ul>
 *   <li>Cả hai đều chưa có → tạo mới ở Keycloak rồi ghi DB.</li>
 *   <li>Có ở Keycloak, thiếu ở DB → ghi DB theo id Keycloak sẵn có.</li>
 *   <li>Có ở DB, thiếu ở Keycloak (ví dụ reset volume Keycloak) → tạo lại ở Keycloak và cập nhật
 *       {@code keycloak_id} trong DB (dữ liệu nghiệp vụ gắn {@code sub} cũ sẽ không còn khớp).</li>
 * </ul>
 * Không đụng mật khẩu của tài khoản đã tồn tại. Tắt bằng {@code app.seed.enabled=false}.
 * Chạy ở thread riêng và thử lại vì Keycloak có thể chưa sẵn sàng lúc service lên; mọi lỗi chỉ ghi log.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DefaultAccountSeeder {

    private record Seed(String username, Set<String> roles) {}

    private static final String PASSWORD = "Test@12345";

    private static final List<Seed> ACCOUNTS = List.of(
            new Seed("admin_test", Set.of("USER", "ADMIN")),
            new Seed("owner01", Set.of("USER")),
            new Seed("wsadmin01", Set.of("USER")),
            new Seed("padmin01", Set.of("USER")),
            new Seed("member01", Set.of("USER")),
            new Seed("member02", Set.of("USER")),
            new Seed("viewer01", Set.of("USER")),
            new Seed("outsider01", Set.of("USER"))
    );

    private static final int MAX_ATTEMPTS = 12;
    private static final long RETRY_DELAY_MS = 5_000;

    private final KeycloakService keycloakService;
    private final UserRepository userRepository;
    private final WorkspaceClient workspaceClient;

    @Value("${app.seed.enabled:true}")
    private boolean enabled;

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        if (!enabled) {
            log.info("Seed tài khoản mặc định đã tắt (app.seed.enabled=false)");
            return;
        }
        Thread t = new Thread(this::seedWithRetry, "default-account-seeder");
        t.setDaemon(true);
        t.start();
    }

    private void seedWithRetry() {
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                ACCOUNTS.forEach(this::seed);
                log.info("Seed tài khoản mặc định xong ({} tài khoản)", ACCOUNTS.size());
                return;
            } catch (Exception e) {
                log.warn("Seed tài khoản mặc định lỗi (lần {}/{}): {}", attempt, MAX_ATTEMPTS, e.getMessage());
                try {
                    Thread.sleep(RETRY_DELAY_MS);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
        log.error("Không seed được tài khoản mặc định sau {} lần thử (Keycloak chưa sẵn sàng?)", MAX_ATTEMPTS);
    }

    private void seed(Seed seed) {
        String username = seed.username();
        String email = username.toLowerCase() + "@local.com";

        Optional<String> kcId = keycloakService.findUserIdByUsername(username);
        boolean createdInKeycloak = false;
        String keycloakId;
        if (kcId.isPresent()) {
            keycloakId = kcId.get();
        } else {
            keycloakId = keycloakService.createUser(username, PASSWORD, email, "Test", username);
            createdInKeycloak = true;
        }
        // Keycloak chỉ thêm role, không bớt: gọi lại an toàn
        keycloakService.assignRealmRoles(keycloakId, seed.roles());

        Optional<User> existing = userRepository.findByUsername(username);
        if (existing.isEmpty()) {
            userRepository.save(User.builder()
                    .keycloakId(keycloakId)
                    .username(username)
                    .email(email)
                    .firstName("Test")
                    .lastName(username)
                    .roles(new HashSet<>(seed.roles()))
                    .status(User.UserStatus.ACTIVE)
                    .build());
            log.info("Seed: đã tạo '{}' (keycloakId={})", username, keycloakId);
            workspaceClient.createDefaultWorkspace(keycloakId);
            return;
        }

        User user = existing.get();
        boolean dirty = false;
        if (!keycloakId.equals(user.getKeycloakId())) {
            log.warn("Seed: '{}' đổi keycloak_id {} -> {} (dữ liệu nghiệp vụ gắn sub cũ sẽ không còn khớp)",
                    username, user.getKeycloakId(), keycloakId);
            user.setKeycloakId(keycloakId);
            dirty = true;
        }
        if (!user.getRoles().containsAll(seed.roles())) {
            user.getRoles().addAll(seed.roles());
            dirty = true;
        }
        if (user.getStatus() != User.UserStatus.ACTIVE) {
            user.setStatus(User.UserStatus.ACTIVE);
            keycloakService.updateUserEnabledStatus(keycloakId, true);
            dirty = true;
        }
        if (dirty) {
            userRepository.save(user);
        }
        if (createdInKeycloak) {
            log.info("Seed: đã tạo lại '{}' ở Keycloak (keycloakId={})", username, keycloakId);
            workspaceClient.createDefaultWorkspace(keycloakId);
        }
    }
}
