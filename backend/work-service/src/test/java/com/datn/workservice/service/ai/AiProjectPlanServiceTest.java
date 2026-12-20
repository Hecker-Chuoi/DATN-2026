package com.datn.workservice.service.ai;

import com.datn.common.exception.BadRequestException;
import com.datn.workservice.dto.request.CreateProjectRequest;
import com.datn.workservice.dto.request.CreateSprintRequest;
import com.datn.workservice.dto.request.CreateSubtaskRequest;
import com.datn.workservice.dto.request.CreateWorkItemRequest;
import com.datn.workservice.dto.response.ProjectResponse;
import com.datn.workservice.dto.response.SprintResponse;
import com.datn.workservice.dto.response.WorkItemDetailResponse;
import com.datn.workservice.dto.response.WorkItemTypeResponse;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.security.WorkspaceAccessChecker;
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
}
