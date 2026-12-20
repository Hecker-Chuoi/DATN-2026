package com.datn.workservice.service.ai;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ForbiddenException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.request.CreateProjectRequest;
import com.datn.workservice.dto.request.CreateSprintRequest;
import com.datn.workservice.dto.request.CreateSubtaskRequest;
import com.datn.workservice.dto.request.CreateWorkItemRequest;
import com.datn.workservice.dto.response.ProjectResponse;
import com.datn.workservice.dto.response.SprintResponse;
import com.datn.workservice.dto.response.WorkItemDetailResponse;
import com.datn.workservice.dto.response.WorkItemTypeResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.security.WorkspaceAccessChecker;
import com.datn.workservice.service.ProjectMemberService;
import com.datn.workservice.service.ProjectService;
import com.datn.workservice.service.SprintService;
import com.datn.workservice.service.WorkItemService;
import com.datn.workservice.service.WorkItemTypeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Hai tool tạo kế hoạch nhiều tầng từ bản AI soạn và người dùng đã duyệt MỘT lần:
 * <ul>
 *   <li>{@code create_project_plan}: tạo cả một dự án MỚI (dự án → giai đoạn → Epic → Task → Subtask);</li>
 *   <li>{@code create_work_plan}: thêm giai đoạn → Epic → Task → Subtask vào dự án ĐANG MỞ.</li>
 * </ul>
 * Mỗi tool chạy trong MỘT transaction: lỗi ở bất kỳ mục nào thì rollback toàn bộ (thông báo đi qua
 * outbox nên cũng không phát).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiProjectPlanService {

    static final int MAX_SPRINTS = 6;
    static final int MAX_EPICS = 10;
    static final int MAX_TASKS = 60;
    static final int MAX_SUBTASKS_PER_TASK = 6;

    private static final Pattern KEY_PATTERN = Pattern.compile("^[A-Z][A-Z0-9_]{1,9}$");

    private final ProjectService projectService;
    private final ProjectRepository projectRepository;
    private final WorkItemTypeService workItemTypeService;
    private final SprintService sprintService;
    private final WorkItemService workItemService;
    private final WorkspaceAccessChecker workspaceAccessChecker;
    private final ProjectMemberService projectMemberService;
    private final AiToolResolver resolver;

    /** Kết quả dựng một kế hoạch vào một dự án. */
    private record PlanResult(int sprintCount, int epicCount, int taskCount, int subtaskCount,
                              List<Map<String, Object>> epics, String note) {}

    @Transactional
    public Map<String, Object> createProjectPlan(UUID userId, Map<String, Object> in) {
        UUID workspaceId = uuid(in, "workspaceId");
        if (workspaceId == null) {
            throw new BadRequestException("Chưa mở workspace nào – hãy vào một workspace trước khi tạo dự án");
        }
        String name = str(in, "name");
        if (name == null) throw new BadRequestException("Thiếu name (tên dự án)");
        if (name.length() > 255) throw new BadRequestException("Tên dự án tối đa 255 ký tự");
        String key = Optional.ofNullable(str(in, "key")).map(s -> s.toUpperCase(Locale.ROOT)).orElse(null);
        if (key == null || !KEY_PATTERN.matcher(key).matches()) {
            throw new BadRequestException("key phải dài 2–10 ký tự, bắt đầu bằng chữ in hoa, chỉ gồm A-Z, 0-9, _ (ví dụ MI, TIEMMI)");
        }

        List<Map<String, Object>> sprints = maps(in.get("sprints"));
        List<Map<String, Object>> epics = maps(in.get("epics"));
        validateSize(sprints, epics);

        // Cùng bậc với REST POST /projects (@RequireWorkspaceAccess("MEMBER")).
        workspaceAccessChecker.requireAtLeast(workspaceId, userId, "MEMBER");
        if (projectRepository.existsByKeyIgnoreCase(key)) {
            throw new BadRequestException("Mã dự án " + key + " đã được dùng, hãy chọn mã khác (ví dụ "
                    + suggestKey(key) + ")");
        }

        ProjectResponse project = projectService.createProject(CreateProjectRequest.builder()
                .workspaceId(workspaceId)
                .name(name)
                .key(key)
                .description(str(in, "description"))
                .projectType(projectType(str(in, "projectType")))
                .startDate(resolver.date(in.get("startDate")))
                .endDate(resolver.date(in.get("endDate")))
                .build(), userId);
        UUID projectId = project.getId();

        PlanResult built = buildPlan(projectId, userId, sprints, epics, false);
        log.info("AI tạo dự án {} ({}) cho user {}: {} giai đoạn, {} epic, {} task, {} subtask",
                key, projectId, userId, built.sprintCount(), built.epicCount(), built.taskCount(), built.subtaskCount());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("created", true);
        out.put("projectId", projectId);
        out.put("workspaceId", workspaceId);
        out.put("key", project.getKey());
        out.put("name", project.getName());
        putCounts(out, built);
        out.put("path", "/w/" + workspaceId + "/projects/" + projectId);
        if (built.note() != null) out.put("note", built.note());
        return out;
    }

    /**
     * Tool {@code create_work_plan}: thêm giai đoạn (tùy chọn) → Epic → Task → Subtask vào dự án ĐANG MỞ trong
     * một lần duyệt, thay cho việc gọi {@code create_work_item} từng việc (mỗi việc một thẻ duyệt). Cần
     * {@code ISSUE_CREATE}; tạo giai đoạn mới cần thêm {@code SPRINT_MANAGE}. Task có thể gắn vào giai đoạn
     * mới tạo trong cùng kế hoạch hoặc giai đoạn đã có của dự án (theo tên); không dùng được thì vào backlog.
     */
    @Transactional
    public Map<String, Object> createWorkPlan(UUID userId, Map<String, Object> in) {
        UUID projectId = uuid(in, "projectId");
        if (projectId == null) {
            throw new BadRequestException("Chưa mở dự án nào – hãy mở dự án trước khi dùng công cụ này");
        }
        requirePermission(projectId, userId, PermissionKey.ISSUE_CREATE);

        List<Map<String, Object>> sprints = maps(in.get("sprints"));
        List<Map<String, Object>> epics = maps(in.get("epics"));
        if (epics.isEmpty()) throw new BadRequestException("Kế hoạch cần ít nhất một Epic");
        validateSize(sprints, epics);
        if (!sprints.isEmpty()) requirePermission(projectId, userId, PermissionKey.SPRINT_MANAGE);

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án"));

        PlanResult built = buildPlan(projectId, userId, sprints, epics, true);
        log.info("AI thêm kế hoạch vào dự án {} ({}) cho user {}: {} giai đoạn, {} epic, {} task, {} subtask",
                project.getKey(), projectId, userId, built.sprintCount(), built.epicCount(), built.taskCount(), built.subtaskCount());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("created", true);
        out.put("projectId", projectId);
        out.put("workspaceId", project.getWorkspaceId());
        out.put("key", project.getKey());
        out.put("name", project.getName());
        putCounts(out, built);
        out.put("epics", built.epics());
        out.put("path", "/w/" + project.getWorkspaceId() + "/projects/" + projectId);
        if (built.note() != null) out.put("note", built.note());
        return out;
    }

    /**
     * Dựng giai đoạn → Epic → Task → Subtask vào dự án có sẵn. Lỗi ở bất kỳ mục nào được ném ra ngoài để
     * transaction của tool rollback toàn bộ.
     *
     * @param existingProject true khi dự án đã có từ trước: tên giai đoạn của Task được tra cả trong các giai
     *                        đoạn đã có (không chỉ giai đoạn vừa tạo trong kế hoạch)
     */
    private PlanResult buildPlan(UUID projectId, UUID userId, List<Map<String, Object>> sprints,
                                 List<Map<String, Object>> epics, boolean existingProject) {
        Map<Integer, UUID> typeByLevel = typesByLevel(projectId);
        UUID epicType = typeByLevel.get(1);
        UUID taskType = typeByLevel.get(0);

        Map<String, UUID> sprintIds = new HashMap<>();
        for (Map<String, Object> s : sprints) {
            String sprintName = str(s, "name");
            if (sprintName == null) throw new BadRequestException("Giai đoạn thiếu name");
            LocalDate start = resolver.date(s.get("startDate"));
            LocalDate end = resolver.date(s.get("endDate"));
            SprintResponse created = sprintService.create(projectId, CreateSprintRequest.builder()
                    .name(sprintName)
                    .goal(str(s, "goal"))
                    .startDate(start == null ? null : start.atStartOfDay())
                    .endDate(end == null ? null : end.atTime(LocalTime.of(23, 59)))
                    .build(), userId);
            sprintIds.put(norm(sprintName), created.getId());
        }

        Map<String, Optional<UUID>> existingSprints = new HashMap<>();
        int epicCount = 0, taskCount = 0, subtaskCount = 0;
        List<String> unknownSprints = new ArrayList<>();
        List<Map<String, Object>> createdEpics = new ArrayList<>();
        for (Map<String, Object> e : epics) {
            WorkItemDetailResponse epic = workItemService.createWorkItem(projectId,
                    item(projectId, epicType, e, null, null), userId);
            epicCount++;
            int epicTasks = 0;
            for (Map<String, Object> t : maps(e.get("tasks"))) {
                String sprintName = str(t, "sprintName");
                UUID sprintId = sprintName == null ? null : sprintIds.get(norm(sprintName));
                if (sprintName != null && sprintId == null && existingProject) {
                    sprintId = existingSprintId(projectId, sprintName, existingSprints);
                }
                if (sprintName != null && sprintId == null && !unknownSprints.contains(sprintName)) {
                    unknownSprints.add(sprintName);
                }
                WorkItemDetailResponse task = workItemService.createWorkItem(projectId,
                        item(projectId, taskType, t, epic.getId(), sprintId), userId);
                taskCount++;
                epicTasks++;
                for (Map<String, Object> st : maps(t.get("subtasks"))) {
                    String summary = required(st, "summary", "Subtask");
                    workItemService.createSubtask(task.getId(), CreateSubtaskRequest.builder()
                            .summary(summary)
                            .description(str(st, "description"))
                            .priority(priority(st))
                            .dueDate(resolver.date(st.get("dueDate")))
                            .build(), userId);
                    subtaskCount++;
                }
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("code", epic.getCode());
            row.put("summary", str(e, "summary"));
            row.put("taskCount", epicTasks);
            createdEpics.add(row);
        }

        String note = unknownSprints.isEmpty() ? null
                : "Không có giai đoạn dùng được với tên " + unknownSprints
                + " (không tồn tại, đã kết thúc hoặc trùng tên) nên các task đó nằm ở backlog";
        return new PlanResult(sprintIds.size(), epicCount, taskCount, subtaskCount, createdEpics, note);
    }

    /** Tên giai đoạn đã có của dự án → id; rỗng nếu không tìm thấy, trùng tên hoặc đã kết thúc. Có nhớ kết quả theo tên. */
    private UUID existingSprintId(UUID projectId, String name, Map<String, Optional<UUID>> cache) {
        return cache.computeIfAbsent(norm(name), k -> {
            try {
                SprintResponse s = resolver.sprint(projectId, name);
                if (s == null || s.getState() == SprintState.CLOSED) return Optional.<UUID>empty();
                return Optional.ofNullable(s.getId());
            } catch (BadRequestException | ResourceNotFoundException ex) {
                return Optional.<UUID>empty();
            }
        }).orElse(null);
    }

    private void requirePermission(UUID projectId, UUID userId, PermissionKey key) {
        if (!projectMemberService.hasPermission(projectId, userId, key)) {
            throw new ForbiddenException("Bạn không có quyền " + key.name() + " trong dự án này");
        }
    }

    private static void putCounts(Map<String, Object> out, PlanResult built) {
        out.put("sprintCount", built.sprintCount());
        out.put("epicCount", built.epicCount());
        out.put("taskCount", built.taskCount());
        out.put("subtaskCount", built.subtaskCount());
    }

    // ─────────────────────────── helpers ───────────────────────────

    private CreateWorkItemRequest item(UUID projectId, UUID typeId, Map<String, Object> m, UUID parentId, UUID sprintId) {
        return CreateWorkItemRequest.builder()
                .projectId(projectId)
                .typeId(typeId)
                .summary(required(m, "summary", parentId == null ? "Epic" : "Task"))
                .description(str(m, "description"))
                .priority(priority(m))
                .parentId(parentId)
                .sprintId(sprintId)
                .storyPoints(decimal(m.get("storyPoints")))
                .startDate(resolver.date(m.get("startDate")))
                .dueDate(resolver.date(m.get("dueDate")))
                .build();
    }

    private Map<Integer, UUID> typesByLevel(UUID projectId) {
        Map<Integer, UUID> map = new HashMap<>();
        for (WorkItemTypeResponse t : workItemTypeService.getProjectWorkItemTypes(projectId)) {
            if (t.getHierarchyLevel() != null) map.putIfAbsent(t.getHierarchyLevel(), t.getId());
        }
        if (map.get(1) == null || map.get(0) == null) {
            throw new BadRequestException("Dự án thiếu loại công việc Epic hoặc Task nên không tạo được kế hoạch");
        }
        return map;
    }

    private static void validateSize(List<Map<String, Object>> sprints, List<Map<String, Object>> epics) {
        if (sprints.size() > MAX_SPRINTS) {
            throw new BadRequestException("Tối đa " + MAX_SPRINTS + " giai đoạn trong một lần tạo");
        }
        if (epics.size() > MAX_EPICS) {
            throw new BadRequestException("Tối đa " + MAX_EPICS + " Epic trong một lần tạo");
        }
        int tasks = 0;
        for (Map<String, Object> e : epics) {
            List<Map<String, Object>> ts = maps(e.get("tasks"));
            tasks += ts.size();
            for (Map<String, Object> t : ts) {
                if (maps(t.get("subtasks")).size() > MAX_SUBTASKS_PER_TASK) {
                    throw new BadRequestException("Mỗi task tối đa " + MAX_SUBTASKS_PER_TASK + " subtask");
                }
            }
        }
        if (tasks > MAX_TASKS) {
            throw new BadRequestException("Tối đa " + MAX_TASKS + " task trong một lần tạo (đang có " + tasks + ")");
        }
    }

    private String suggestKey(String key) {
        String base = key.length() > 8 ? key.substring(0, 8) : key;
        for (int i = 2; i < 100; i++) {
            String candidate = base + i;
            if (!projectRepository.existsByKeyIgnoreCase(candidate)) return candidate;
        }
        return base + "X";
    }

    private static ProjectType projectType(String s) {
        if (s == null) return ProjectType.SOFTWARE_SCRUM;
        try {
            return ProjectType.valueOf(s.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("projectType phải là SOFTWARE_SCRUM, SOFTWARE_KANBAN hoặc BUSINESS");
        }
    }

    private WorkItemPriority priority(Map<String, Object> m) {
        return Optional.ofNullable(resolver.priority(m.get("priority"))).orElse(WorkItemPriority.MEDIUM);
    }

    private static String required(Map<String, Object> m, String key, String what) {
        String v = str(m, key);
        if (v == null) throw new BadRequestException(what + " thiếu " + key);
        return v;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> maps(Object raw) {
        if (raw == null) return List.of();
        if (!(raw instanceof List<?> list)) throw new BadRequestException("Danh sách không hợp lệ: " + raw);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object o : list) {
            if (o instanceof Map<?, ?> m) out.add((Map<String, Object>) m);
            else if (o != null) out.add(Map.of("summary", String.valueOf(o)));
        }
        return out;
    }

    private static String norm(String s) {
        return s.trim().toLowerCase(Locale.ROOT);
    }

    private static String str(Map<String, Object> in, String key) {
        Object v = in.get(key);
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        return s.isEmpty() || "null".equals(s) ? null : s;
    }

    private static UUID uuid(Map<String, Object> in, String key) {
        String s = str(in, key);
        if (s == null) return null;
        try {
            return UUID.fromString(s);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException(key + " không phải UUID hợp lệ");
        }
    }

    private static BigDecimal decimal(Object v) {
        if (v == null || String.valueOf(v).isBlank()) return null;
        try {
            return new BigDecimal(String.valueOf(v));
        } catch (NumberFormatException e) {
            throw new BadRequestException("storyPoints phải là số");
        }
    }
}
