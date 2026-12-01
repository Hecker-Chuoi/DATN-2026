package com.datn.workservice.config;

import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.WorkspaceClient;
import com.datn.workservice.dto.request.CreateProjectRequest;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.ProjectRole;
import com.datn.workservice.entity.RoleAssignment;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.ProjectRoleRepository;
import com.datn.workservice.repository.RoleAssignmentRepository;
import com.datn.workservice.service.ProjectService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Dựng sẵn dữ liệu kiểm thử: workspace {@code WS-Test} + hai dự án {@code SCR} (Scrum) và {@code KAN} (Kanban)
 * với vai trò đúng theo docs/test (mục 0.5). Idempotent, chạy ở thread riêng và thử lại vì phụ thuộc
 * identity-service (8 tài khoản do DefaultAccountSeeder tạo) và workspace-service.
 * Tắt bằng {@code app.seed.enabled=false}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DefaultTestDataSeeder {

    private static final String OWNER = "owner01";
    private static final String WS_SLUG = "ws-test";

    /** username -> vai trò Workspace WS-Test (outsider01 không có). */
    private static final Map<String, String> WORKSPACE_ROLES = new LinkedHashMap<>();
    /** username -> vai trò dự án (owner01 là Lead nên tự nhận ADMINISTRATOR). */
    private static final Map<String, String> PROJECT_ROLES = new LinkedHashMap<>();
    static {
        WORKSPACE_ROLES.put("owner01", "OWNER");
        WORKSPACE_ROLES.put("wsadmin01", "ADMIN");
        WORKSPACE_ROLES.put("padmin01", "MEMBER");
        WORKSPACE_ROLES.put("member01", "MEMBER");
        WORKSPACE_ROLES.put("member02", "MEMBER");
        WORKSPACE_ROLES.put("viewer01", "MEMBER");

        PROJECT_ROLES.put("wsadmin01", "ADMINISTRATOR");
        PROJECT_ROLES.put("padmin01", "ADMINISTRATOR");
        PROJECT_ROLES.put("member01", "MEMBER");
        PROJECT_ROLES.put("member02", "MEMBER");
        PROJECT_ROLES.put("viewer01", "VIEWER");
    }

    private static final int MAX_ATTEMPTS = 24;
    private static final long RETRY_DELAY_MS = 5_000;

    private final IdentityClient identityClient;
    private final WorkspaceClient workspaceClient;
    private final ProjectService projectService;
    private final ProjectRepository projectRepository;
    private final ProjectRoleRepository projectRoleRepository;
    private final RoleAssignmentRepository roleAssignmentRepository;

    @Value("${app.seed.enabled:true}")
    private boolean enabled;

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        if (!enabled) {
            return;
        }
        Thread t = new Thread(this::seedWithRetry, "default-test-data-seeder");
        t.setDaemon(true);
        t.start();
    }

    private void seedWithRetry() {
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                seed();
                log.info("Seed dữ liệu kiểm thử (WS-Test, SCR, KAN) xong");
                return;
            } catch (Exception e) {
                log.warn("Seed dữ liệu kiểm thử chưa xong (lần {}/{}): {}", attempt, MAX_ATTEMPTS, e.getMessage());
                try {
                    Thread.sleep(RETRY_DELAY_MS);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
        log.error("Không seed được dữ liệu kiểm thử sau {} lần thử", MAX_ATTEMPTS);
    }

    private void seed() {
        Map<String, UUID> ids = new HashMap<>();
        for (String username : WORKSPACE_ROLES.keySet()) {
            var res = identityClient.getUserByUsername(username);
            if (res == null || res.getData() == null || res.getData().getKeycloakId() == null) {
                throw new IllegalStateException("Chưa có tài khoản " + username + " (identity-service chưa seed xong?)");
            }
            ids.put(username, UUID.fromString(res.getData().getKeycloakId()));
        }
        UUID ownerId = ids.get(OWNER);

        // 1. Workspace WS-Test
        List<Map<String, Object>> members = WORKSPACE_ROLES.entrySet().stream()
                .map(e -> Map.<String, Object>of("userId", ids.get(e.getKey()).toString(), "role", e.getValue()))
                .toList();
        Map<String, Object> wsRequest = new HashMap<>();
        wsRequest.put("name", "WS-Test");
        wsRequest.put("slug", WS_SLUG);
        wsRequest.put("description", "Workspace dữ liệu kiểm thử");
        wsRequest.put("createdBy", ownerId.toString());
        wsRequest.put("members", members);
        UUID workspaceId = workspaceClient.seedWorkspace(wsRequest).getData();

        // 2. Hai dự án + vai trò
        seedProject(workspaceId, ownerId, ids, "SCR", "Dự án Scrum kiểm thử", ProjectType.SOFTWARE_SCRUM);
        seedProject(workspaceId, ownerId, ids, "KAN", "Dự án Kanban kiểm thử", ProjectType.SOFTWARE_KANBAN);
    }

    private void seedProject(UUID workspaceId, UUID ownerId, Map<String, UUID> ids,
                             String key, String name, ProjectType type) {
        Project project = projectRepository.findByKeyIgnoreCase(key).orElse(null);
        if (project == null) {
            projectService.createProject(CreateProjectRequest.builder()
                    .workspaceId(workspaceId)
                    .name(name)
                    .key(key)
                    .description("Dữ liệu kiểm thử (seed tự động)")
                    .leadUserId(ownerId)
                    .projectType(type)
                    .build(), ownerId);
            project = projectRepository.findByKeyIgnoreCase(key)
                    .orElseThrow(() -> new IllegalStateException("Không tìm thấy dự án vừa tạo: " + key));
        }

        for (Map.Entry<String, String> e : PROJECT_ROLES.entrySet()) {
            UUID userId = ids.get(e.getKey());
            if (!roleAssignmentRepository.findByProjectIdAndUserId(project.getId(), userId).isEmpty()) {
                continue;
            }
            ProjectRole role = projectRoleRepository.findByProjectIdAndName(project.getId(), e.getValue())
                    .orElseThrow(() -> new IllegalStateException(
                            "Dự án " + key + " thiếu vai trò " + e.getValue()));
            roleAssignmentRepository.save(RoleAssignment.builder()
                    .projectId(project.getId())
                    .userId(userId)
                    .roleId(role.getId())
                    .build());
            log.info("Seed: {} -> {} trong dự án {}", e.getKey(), e.getValue(), key);
        }
    }
}
