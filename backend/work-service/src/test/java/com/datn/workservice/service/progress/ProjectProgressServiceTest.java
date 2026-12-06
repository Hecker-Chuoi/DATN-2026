package com.datn.workservice.service.progress;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.dto.response.ProjectProgressBriefResponse;
import com.datn.workservice.dto.response.ProjectProgressResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.enums.ProjectHealth;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.RoleAssignmentRepository;
import com.datn.workservice.repository.SprintReportSnapshotRepository;
import com.datn.workservice.repository.SprintRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.service.ProjectMemberService;
import com.datn.workservice.service.impl.ProjectProgressServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectProgressServiceTest {

    @Mock private ProjectRepository projectRepository;
    @Mock private WorkItemRepository workItemRepository;
    @Mock private SprintRepository sprintRepository;
    @Mock private SprintReportSnapshotRepository snapshotRepository;
    @Mock private RoleAssignmentRepository roleAssignmentRepository;
    @Mock private ProjectMemberService projectMemberService;

    private ProjectProgressServiceImpl service;
    private final UUID me = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        ProgressProperties props = ProgressProperties.defaults();
        ProgressCalculator calculator = new ProgressCalculator();
        service = new ProjectProgressServiceImpl(projectRepository, workItemRepository, sprintRepository,
                snapshotRepository, roleAssignmentRepository, projectMemberService, calculator,
                new HealthEvaluator(props), new StageProgressBuilder(calculator), props);
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(me.toString(), null, "ROLE_USER"));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private static Project project(UUID id, ProjectType type) {
        return Project.builder().id(id).name("P").key("P").projectType(type)
                .leadUserId(UUID.randomUUID()).createdBy(UUID.randomUUID())
                .startDate(LocalDate.now().minusDays(10)).endDate(LocalDate.now().plusDays(20))
                .build();
    }

    @Test
    @DisplayName("Lô quá 50 dự án → 400")
    void briefsRejectsMoreThan50() {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < 51; i++) ids.add(UUID.randomUUID());

        assertThatThrownBy(() -> service.getBriefs(ids)).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(projectRepository);
    }

    @Test
    @DisplayName("BR-PA02: dự án không có quyền bị lọc âm thầm, không 403 cả lô")
    void briefsFiltersInvisibleProjects() {
        UUID mine = UUID.randomUUID();
        UUID notMine = UUID.randomUUID();
        when(projectRepository.findAllById(anyCollection()))
                .thenReturn(List.of(project(mine, ProjectType.SOFTWARE_KANBAN), project(notMine, ProjectType.SOFTWARE_KANBAN)));
        when(roleAssignmentRepository.findDistinctProjectIdsByUserId(me)).thenReturn(List.of(mine));
        when(projectMemberService.hasPermission(notMine, me, PermissionKey.PROJECT_VIEW)).thenReturn(false);
        ProgressRow done = ProgressRows.task("A").done().build();
        when(workItemRepository.findProgressRows(List.of(mine))).thenReturn(List.of(
                new ProgressRow(done.id(), mine, done.code(), done.summary(), null, done.typeId(), "Task", 0,
                        done.category(), null, done.priority(), null, null, null, null, done.createdAt(), null)));
        when(sprintRepository.findByProjectIdInAndStateIn(anyCollection(), anyCollection())).thenReturn(List.of());

        List<ProjectProgressBriefResponse> out = service.getBriefs(List.of(mine, notMine));

        assertThat(out).extracting(ProjectProgressBriefResponse::getProjectId).containsExactly(mine);
        assertThat(out.get(0).getHealth()).isEqualTo(ProjectHealth.COMPLETED);
        assertThat(out.get(0).getPercentDone()).isEqualByComparingTo("100.0");
    }

    @Test
    @DisplayName("BR-PA05: dự án không tồn tại → 404")
    void progressNotFound() {
        UUID id = UUID.randomUUID();
        when(projectRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getProgress(id)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("BR-H05: dự án mẫu trả NO_DATA")
    void templateHasNoHealth() {
        UUID id = UUID.randomUUID();
        Project p = project(id, ProjectType.SOFTWARE_SCRUM);
        p.setIsTemplate(true);
        when(projectRepository.findById(id)).thenReturn(Optional.of(p));
        when(workItemRepository.findProgressRows(List.of(id))).thenReturn(List.of(ProgressRows.task("A").build()));
        when(sprintRepository.findByProjectId(id)).thenReturn(List.of());

        ProjectProgressResponse r = service.getProgress(id);

        assertThat(r.isTemplate()).isTrue();
        assertThat(r.getHealth().level()).isEqualTo(ProjectHealth.NO_DATA);
    }

    @Test
    @DisplayName("Dự án làm liên tục (Kanban) không có khối chu kỳ và không truy vấn Sprint")
    void kanbanHasNoStages() {
        UUID id = UUID.randomUUID();
        when(projectRepository.findById(id)).thenReturn(Optional.of(project(id, ProjectType.SOFTWARE_KANBAN)));
        when(workItemRepository.findProgressRows(List.of(id))).thenReturn(List.of(
                ProgressRows.task("A").done().build(),
                ProgressRows.task("B").build()));

        ProjectProgressResponse r = service.getProgress(id);

        assertThat(r.isUsesStages()).isFalse();
        assertThat(r.getStages()).isEmpty();
        assertThat(r.getBacklogCount()).isNull();
        assertThat(r.getMetrics().percentDone()).isEqualByComparingTo("50.0");
        verify(sprintRepository, never()).findByProjectId(any());
        verify(projectMemberService, never()).hasPermission(any(), eq(me), any());
    }
}
