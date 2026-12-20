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
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.security.WorkspaceAccessChecker;
import com.datn.workservice.service.ProjectMemberService;
import com.datn.workservice.service.ProjectService;
import com.datn.workservice.service.SprintService;
import com.datn.workservice.service.WorkItemService;
import com.datn.workservice.service.WorkItemTypeService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AiProjectPlanServiceTest {

    @Mock private ProjectService projectService;
    @Mock private ProjectRepository projectRepository;
    @Mock private WorkItemTypeService workItemTypeService;
    @Mock private SprintService sprintService;
    @Mock private WorkItemService workItemService;
    @Mock private WorkspaceAccessChecker workspaceAccessChecker;
    @Mock private ProjectMemberService projectMemberService;
    @Mock private AiToolResolver resolver;

    @InjectMocks private AiProjectPlanService service;

    private final UUID userId = UUID.randomUUID();
    private final UUID workspaceId = UUID.randomUUID();
    private final UUID projectId = UUID.randomUUID();
    private final UUID epicType = UUID.randomUUID();
    private final UUID taskType = UUID.randomUUID();

    private Map<String, Object> plan() {
        Map<String, Object> in = new HashMap<>();
        in.put("workspaceId", workspaceId.toString());
        in.put("name", "Tiệm mì");
        in.put("key", "mi");
        in.put("projectType", "BUSINESS");
        in.put("sprints", List.of(Map.of("name", "Chuẩn bị", "startDate", "2027-01-01", "endDate", "2027-01-31")));
        in.put("epics", List.of(Map.of(
                "summary", "Mặt bằng",
                "tasks", List.of(
                        Map.of("summary", "Tìm mặt bằng", "sprintName", "chuẩn bị",
                                "subtasks", List.of(Map.of("summary", "Khảo sát quận 1"), Map.of("summary", "Khảo sát quận 3"))),
                        Map.of("summary", "Ký hợp đồng", "sprintName", "Giai đoạn không tồn tại")))));
        return in;
    }

    private void stubCreation() {
        when(projectService.createProject(any(), eq(userId)))
                .thenReturn(ProjectResponse.builder().id(projectId).key("MI").name("Tiệm mì").build());
        when(workItemTypeService.getProjectWorkItemTypes(projectId)).thenReturn(List.of(
                WorkItemTypeResponse.builder().id(epicType).hierarchyLevel(1).build(),
                WorkItemTypeResponse.builder().id(taskType).hierarchyLevel(0).build(),
                WorkItemTypeResponse.builder().id(UUID.randomUUID()).hierarchyLevel(-1).build()));
        when(workItemService.createWorkItem(eq(projectId), any(), eq(userId)))
                .thenAnswer(inv -> WorkItemDetailResponse.builder().id(UUID.randomUUID()).build());
    }

    @Test
    @DisplayName("Tạo đủ dự án, giai đoạn, Epic, Task, Subtask; Task vào đúng giai đoạn và nằm dưới Epic")
    void createsWholePlan() {
        stubCreation();
        UUID sprintId = UUID.randomUUID();
        when(sprintService.create(eq(projectId), any(), eq(userId)))
                .thenReturn(SprintResponse.builder().id(sprintId).build());

        Map<String, Object> out = service.createProjectPlan(userId, plan());

        verify(workspaceAccessChecker).requireAtLeast(workspaceId, userId, "MEMBER");
        ArgumentCaptor<CreateProjectRequest> projectReq = ArgumentCaptor.forClass(CreateProjectRequest.class);
        verify(projectService).createProject(projectReq.capture(), eq(userId));
        assertThat(projectReq.getValue().getKey()).isEqualTo("MI");
        assertThat(projectReq.getValue().getWorkspaceId()).isEqualTo(workspaceId);
        assertThat(projectReq.getValue().getProjectType()).isEqualTo(ProjectType.BUSINESS);

        ArgumentCaptor<CreateWorkItemRequest> items = ArgumentCaptor.forClass(CreateWorkItemRequest.class);
        verify(workItemService, times(3)).createWorkItem(eq(projectId), items.capture(), eq(userId));
        CreateWorkItemRequest epic = items.getAllValues().get(0);
        CreateWorkItemRequest task1 = items.getAllValues().get(1);
        CreateWorkItemRequest task2 = items.getAllValues().get(2);
        assertThat(epic.getTypeId()).isEqualTo(epicType);
        assertThat(epic.getParentId()).isNull();
        assertThat(task1.getTypeId()).isEqualTo(taskType);
        assertThat(task1.getParentId()).isNotNull();
        assertThat(task1.getSprintId()).isEqualTo(sprintId);
        assertThat(task2.getSprintId()).as("tên giai đoạn không có → backlog").isNull();

        verify(workItemService, times(2)).createSubtask(any(), any(CreateSubtaskRequest.class), eq(userId));

        assertThat(out).containsEntry("projectId", projectId)
                .containsEntry("epicCount", 1)
                .containsEntry("taskCount", 2)
                .containsEntry("subtaskCount", 2)
                .containsEntry("path", "/w/" + workspaceId + "/projects/" + projectId)
                .containsKey("note");
    }

    @Test
    @DisplayName("Ngày giai đoạn đổi sang đầu ngày / cuối ngày")
    void sprintDatesCoverWholeDays() {
        stubCreation();
        lenient().when(resolver.date("2027-01-01")).thenReturn(java.time.LocalDate.of(2027, 1, 1));
        lenient().when(resolver.date("2027-01-31")).thenReturn(java.time.LocalDate.of(2027, 1, 31));
        when(sprintService.create(eq(projectId), any(), eq(userId)))
                .thenReturn(SprintResponse.builder().id(UUID.randomUUID()).build());

        service.createProjectPlan(userId, plan());

        ArgumentCaptor<CreateSprintRequest> req = ArgumentCaptor.forClass(CreateSprintRequest.class);
        verify(sprintService).create(eq(projectId), req.capture(), eq(userId));
        assertThat(req.getValue().getStartDate()).isEqualTo(java.time.LocalDateTime.of(2027, 1, 1, 0, 0));
        assertThat(req.getValue().getEndDate()).isEqualTo(java.time.LocalDateTime.of(2027, 1, 31, 23, 59));
    }

    @Test
    @DisplayName("Mã dự án trùng → BadRequest kèm gợi ý, không tạo gì")
    void duplicateKeyRejected() {
        when(projectRepository.existsByKeyIgnoreCase("MI")).thenReturn(true);

        assertThatThrownBy(() -> service.createProjectPlan(userId, plan()))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("MI2");
        verifyNoInteractions(projectService, sprintService, workItemService);
    }

    @Test
    @DisplayName("Thiếu workspace → BadRequest")
    void requiresWorkspace() {
        Map<String, Object> in = plan();
        in.remove("workspaceId");

        assertThatThrownBy(() -> service.createProjectPlan(userId, in))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(projectService);
    }

    @Test
    @DisplayName("Mã dự án sai định dạng → BadRequest")
    void invalidKeyRejected() {
        Map<String, Object> in = plan();
        in.put("key", "1-mì");

        assertThatThrownBy(() -> service.createProjectPlan(userId, in))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(projectService);
    }

    @Test
    @DisplayName("Vượt giới hạn số task → BadRequest trước khi tạo dự án")
    void tooManyTasksRejected() {
        Map<String, Object> in = plan();
        List<Map<String, Object>> tasks = IntStream.range(0, AiProjectPlanService.MAX_TASKS + 1)
                .mapToObj(i -> Map.<String, Object>of("summary", "Task " + i)).toList();
        in.put("epics", List.of(Map.of("summary", "Epic", "tasks", tasks)));

        assertThatThrownBy(() -> service.createProjectPlan(userId, in))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining(String.valueOf(AiProjectPlanService.MAX_TASKS));
        verifyNoInteractions(projectService);
    }

    @Test
    @DisplayName("Một mục lỗi thì ném lỗi ra ngoài (để transaction rollback), không nuốt lỗi")
    void failurePropagates() {
        when(projectService.createProject(any(), eq(userId)))
                .thenReturn(ProjectResponse.builder().id(projectId).key("MI").name("Tiệm mì").build());
        when(workItemTypeService.getProjectWorkItemTypes(projectId)).thenReturn(List.of(
                WorkItemTypeResponse.builder().id(epicType).hierarchyLevel(1).build(),
                WorkItemTypeResponse.builder().id(taskType).hierarchyLevel(0).build()));
        when(sprintService.create(eq(projectId), any(), eq(userId)))
                .thenReturn(SprintResponse.builder().id(UUID.randomUUID()).build());
        when(workItemService.createWorkItem(eq(projectId), any(), eq(userId)))
                .thenThrow(new BadRequestException("lỗi giả lập"));

        assertThatThrownBy(() -> service.createProjectPlan(userId, plan()))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("lỗi giả lập");
    }

    // ───────────────────── create_work_plan (thêm kế hoạch vào dự án đang mở) ─────────────────────

    private Map<String, Object> workPlan() {
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("sprints", List.of(Map.of("name", "Chuẩn bị")));
        in.put("epics", List.of(
                Map.of("summary", "Mặt bằng",
                        "tasks", List.of(
                                Map.of("summary", "Tìm mặt bằng", "sprintName", "chuẩn bị",
                                        "subtasks", List.of(Map.of("summary", "Khảo sát quận 1"))),
                                Map.of("summary", "Ký hợp đồng", "sprintName", "Giai đoạn cũ"))),
                Map.of("summary", "Thực đơn", "tasks", List.of(Map.of("summary", "Chốt món")))));
        return in;
    }

    private void stubWorkPlanCreation() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(Project.builder()
                .id(projectId).workspaceId(workspaceId).key("MI").name("Tiệm mì").build()));
        when(workItemTypeService.getProjectWorkItemTypes(projectId)).thenReturn(List.of(
                WorkItemTypeResponse.builder().id(epicType).hierarchyLevel(1).build(),
                WorkItemTypeResponse.builder().id(taskType).hierarchyLevel(0).build()));
        when(workItemService.createWorkItem(eq(projectId), any(), eq(userId)))
                .thenAnswer(inv -> WorkItemDetailResponse.builder().id(UUID.randomUUID()).code("MI-1").build());
    }

    private void deny(PermissionKey key) {
        when(projectMemberService.hasPermission(projectId, userId, key)).thenReturn(false);
    }

    private void grant(PermissionKey... keys) {
        for (PermissionKey k : keys) {
            when(projectMemberService.hasPermission(projectId, userId, k)).thenReturn(true);
        }
    }

    @Test
    @DisplayName("create_work_plan: thêm đủ giai đoạn, Epic, Task, Subtask vào dự án có sẵn mà không tạo dự án mới")
    void workPlanAddsTreeToExistingProject() {
        grant(PermissionKey.ISSUE_CREATE, PermissionKey.SPRINT_MANAGE);
        stubWorkPlanCreation();
        UUID newSprint = UUID.randomUUID();
        UUID oldSprint = UUID.randomUUID();
        when(sprintService.create(eq(projectId), any(), eq(userId)))
                .thenReturn(SprintResponse.builder().id(newSprint).name("Chuẩn bị").build());
        when(resolver.sprint(projectId, "Giai đoạn cũ"))
                .thenReturn(SprintResponse.builder().id(oldSprint).name("Giai đoạn cũ").state(SprintState.FUTURE).build());

        Map<String, Object> out = service.createWorkPlan(userId, workPlan());

        verifyNoInteractions(projectService, workspaceAccessChecker);
        ArgumentCaptor<CreateWorkItemRequest> items = ArgumentCaptor.forClass(CreateWorkItemRequest.class);
        verify(workItemService, times(5)).createWorkItem(eq(projectId), items.capture(), eq(userId));
        List<CreateWorkItemRequest> all = items.getAllValues();
        assertThat(all.get(0).getTypeId()).isEqualTo(epicType);
        assertThat(all.get(0).getParentId()).isNull();
        assertThat(all.get(1).getTypeId()).isEqualTo(taskType);
        assertThat(all.get(1).getParentId()).isNotNull();
        assertThat(all.get(1).getSprintId()).as("giai đoạn mới tạo trong cùng kế hoạch").isEqualTo(newSprint);
        assertThat(all.get(2).getSprintId()).as("giai đoạn đã có của dự án").isEqualTo(oldSprint);
        verify(workItemService).createSubtask(any(), any(CreateSubtaskRequest.class), eq(userId));

        assertThat(out).containsEntry("projectId", projectId)
                .containsEntry("workspaceId", workspaceId)
                .containsEntry("key", "MI")
                .containsEntry("sprintCount", 1)
                .containsEntry("epicCount", 2)
                .containsEntry("taskCount", 3)
                .containsEntry("subtaskCount", 1)
                .containsEntry("path", "/w/" + workspaceId + "/projects/" + projectId)
                .doesNotContainKey("note");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> epics = (List<Map<String, Object>>) out.get("epics");
        assertThat(epics).hasSize(2);
        assertThat(epics.get(0)).containsEntry("summary", "Mặt bằng").containsEntry("taskCount", 2);
        assertThat(epics.get(1)).containsEntry("summary", "Thực đơn").containsEntry("taskCount", 1);
    }

    @Test
    @DisplayName("create_work_plan: không có giai đoạn nào trong kế hoạch thì không cần SPRINT_MANAGE")
    void workPlanWithoutNewSprintsNeedsOnlyIssueCreate() {
        grant(PermissionKey.ISSUE_CREATE);
        stubWorkPlanCreation();
        Map<String, Object> in = workPlan();
        in.remove("sprints");
        in.put("epics", List.of(Map.of("summary", "Thực đơn", "tasks", List.of(Map.of("summary", "Chốt món")))));

        Map<String, Object> out = service.createWorkPlan(userId, in);

        verifyNoInteractions(sprintService);
        assertThat(out).containsEntry("sprintCount", 0).containsEntry("taskCount", 1);
    }

    @Test
    @DisplayName("create_work_plan: thiếu ISSUE_CREATE → Forbidden, không tạo gì")
    void workPlanRequiresIssueCreate() {
        assertThatThrownBy(() -> service.createWorkPlan(userId, workPlan()))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("ISSUE_CREATE");
        verifyNoInteractions(workItemService, sprintService);
    }

    @Test
    @DisplayName("create_work_plan: tạo giai đoạn mới mà thiếu SPRINT_MANAGE → Forbidden trước khi tạo gì")
    void workPlanWithNewSprintsRequiresSprintManage() {
        grant(PermissionKey.ISSUE_CREATE);
        deny(PermissionKey.SPRINT_MANAGE);

        assertThatThrownBy(() -> service.createWorkPlan(userId, workPlan()))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("SPRINT_MANAGE");
        verifyNoInteractions(workItemService, sprintService);
    }

    @Test
    @DisplayName("create_work_plan: tên giai đoạn không dùng được (không có / trùng / đã đóng) → backlog kèm ghi chú")
    void workPlanUnusableSprintFallsBackToBacklog() {
        grant(PermissionKey.ISSUE_CREATE);
        stubWorkPlanCreation();
        when(resolver.sprint(projectId, "Không có")).thenThrow(new ResourceNotFoundException("Không có giai đoạn"));
        when(resolver.sprint(projectId, "Trùng")).thenThrow(new BadRequestException("Có nhiều giai đoạn khớp"));
        when(resolver.sprint(projectId, "Đã đóng"))
                .thenReturn(SprintResponse.builder().id(UUID.randomUUID()).state(SprintState.CLOSED).build());
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("epics", List.of(Map.of("summary", "Epic", "tasks", List.of(
                Map.of("summary", "A", "sprintName", "Không có"),
                Map.of("summary", "B", "sprintName", "Trùng"),
                Map.of("summary", "C", "sprintName", "Đã đóng"),
                Map.of("summary", "D", "sprintName", "Không có")))));

        Map<String, Object> out = service.createWorkPlan(userId, in);

        ArgumentCaptor<CreateWorkItemRequest> items = ArgumentCaptor.forClass(CreateWorkItemRequest.class);
        verify(workItemService, times(5)).createWorkItem(eq(projectId), items.capture(), eq(userId));
        assertThat(items.getAllValues().subList(1, 5)).allSatisfy(r -> assertThat(r.getSprintId()).isNull());
        verify(resolver, times(1)).sprint(projectId, "Không có");
        assertThat(out.get("note").toString()).contains("Không có", "Trùng", "Đã đóng");
    }

    @Test
    @DisplayName("create_work_plan: thiếu projectId (chưa mở dự án) → BadRequest")
    void workPlanRequiresProject() {
        Map<String, Object> in = workPlan();
        in.remove("projectId");

        assertThatThrownBy(() -> service.createWorkPlan(userId, in))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(workItemService, projectMemberService);
    }

    @Test
    @DisplayName("create_work_plan: kế hoạch không có Epic → BadRequest")
    void workPlanRequiresEpics() {
        grant(PermissionKey.ISSUE_CREATE);
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("epics", List.of());

        assertThatThrownBy(() -> service.createWorkPlan(userId, in))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Epic");
        verifyNoInteractions(workItemService);
    }

    @Test
    @DisplayName("create_work_plan: vượt giới hạn số task → BadRequest trước khi tạo gì")
    void workPlanTooManyTasksRejected() {
        grant(PermissionKey.ISSUE_CREATE);
        List<Map<String, Object>> tasks = IntStream.range(0, AiProjectPlanService.MAX_TASKS + 1)
                .mapToObj(i -> Map.<String, Object>of("summary", "Task " + i)).toList();
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("epics", List.of(Map.of("summary", "Epic", "tasks", tasks)));

        assertThatThrownBy(() -> service.createWorkPlan(userId, in))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining(String.valueOf(AiProjectPlanService.MAX_TASKS));
        verifyNoInteractions(workItemService);
    }

    @Test
    @DisplayName("create_work_plan: một mục lỗi thì ném lỗi ra ngoài (để transaction rollback)")
    void workPlanFailurePropagates() {
        grant(PermissionKey.ISSUE_CREATE);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(Project.builder()
                .id(projectId).workspaceId(workspaceId).key("MI").name("Tiệm mì").build()));
        when(workItemTypeService.getProjectWorkItemTypes(projectId)).thenReturn(List.of(
                WorkItemTypeResponse.builder().id(epicType).hierarchyLevel(1).build(),
                WorkItemTypeResponse.builder().id(taskType).hierarchyLevel(0).build()));
        when(workItemService.createWorkItem(eq(projectId), any(), eq(userId)))
                .thenThrow(new BadRequestException("lỗi giả lập"));
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("epics", List.of(Map.of("summary", "Epic")));

        assertThatThrownBy(() -> service.createWorkPlan(userId, in))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("lỗi giả lập");
    }

    @Test
    @DisplayName("create_work_plan: dự án thiếu loại Epic/Task → BadRequest (không phải 500)")
    void workPlanMissingTypesIsBadRequest() {
        grant(PermissionKey.ISSUE_CREATE);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(Project.builder()
                .id(projectId).workspaceId(workspaceId).key("MI").name("Tiệm mì").build()));
        when(workItemTypeService.getProjectWorkItemTypes(projectId)).thenReturn(List.of(
                WorkItemTypeResponse.builder().id(taskType).hierarchyLevel(0).build()));
        Map<String, Object> in = new HashMap<>();
        in.put("projectId", projectId.toString());
        in.put("epics", List.of(Map.of("summary", "Epic")));

        assertThatThrownBy(() -> service.createWorkPlan(userId, in))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(workItemService);
    }
}
