package com.datn.workservice.service.impl;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.dto.response.ProjectProgressBriefResponse;
import com.datn.workservice.dto.response.ProjectProgressResponse;
import com.datn.workservice.dto.response.ProjectProgressResponse.CategoryCount;
import com.datn.workservice.dto.response.ProjectProgressResponse.DueGroup;
import com.datn.workservice.dto.response.ProjectProgressResponse.EpicProgress;
import com.datn.workservice.dto.response.ProjectProgressResponse.PriorityCount;
import com.datn.workservice.dto.response.ProjectProgressResponse.ThisWeek;
import com.datn.workservice.dto.response.ProjectProgressResponse.TypeCount;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.SprintReportSnapshot;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.RoleAssignmentRepository;
import com.datn.workservice.repository.SprintReportSnapshotRepository;
import com.datn.workservice.repository.SprintRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.security.SecurityUtils;
import com.datn.workservice.service.ProjectMemberService;
import com.datn.workservice.service.ProjectProgressService;
import com.datn.workservice.service.progress.HealthEvaluator;
import com.datn.workservice.service.progress.HealthEvaluator.HealthInput;
import com.datn.workservice.service.progress.HealthEvaluator.HealthResult;
import com.datn.workservice.service.progress.HealthEvaluator.StageSignal;
import com.datn.workservice.service.progress.ProgressCalculator;
import com.datn.workservice.service.progress.ProgressCalculator.DueItem;
import com.datn.workservice.service.progress.ProgressCalculator.OverdueStats;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import com.datn.workservice.service.progress.ProgressProperties;
import com.datn.workservice.service.progress.StageProgressBuilder;
import com.datn.workservice.service.progress.StageProgressBuilder.StageProgress;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectProgressServiceImpl implements ProjectProgressService {

    static final int MAX_BATCH = 50;
    private static final int MAX_LIST_ITEMS = 10;

    private final ProjectRepository projectRepository;
    private final WorkItemRepository workItemRepository;
    private final SprintRepository sprintRepository;
    private final SprintReportSnapshotRepository snapshotRepository;
    private final RoleAssignmentRepository roleAssignmentRepository;
    private final ProjectMemberService projectMemberService;
    private final ProgressCalculator calculator;
    private final HealthEvaluator healthEvaluator;
    private final StageProgressBuilder stageBuilder;
    private final ProgressProperties props;

    // ───────────────────────────── Tổng quan ─────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public ProjectProgressResponse getProgress(UUID projectId) {
        Project project = projectRepository.findById(projectId)
                .filter(p -> p.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án với ID: " + projectId));

        List<ProgressRow> rows = workItemRepository.findProgressRows(List.of(projectId));
        List<Sprint> sprints = List.of();
        Map<UUID, SprintReportSnapshot> snapshots = Map.of();
        if (usesStages(project)) {
            sprints = sprintRepository.findByProjectId(projectId);
            List<UUID> closedIds = sprints.stream()
                    .filter(s -> s.getState() == SprintState.CLOSED).map(Sprint::getId).toList();
            if (!closedIds.isEmpty()) {
                snapshots = snapshotRepository.findBySprintIdIn(closedIds).stream()
                        .collect(Collectors.toMap(SprintReportSnapshot::getSprintId, Function.identity(), (a, b) -> a));
            }
        }

        LocalDate today = today();
        Analysis a = analyze(project, rows, sprints, snapshots, today);
        ProgressProperties.Health h = props.health();

        List<DueItem> overdue = a.due().overdue();
        List<DueItem> dueSoon = a.due().dueSoon();
        List<ProgressRow> countable = rows.stream().filter(ProgressCalculator::isCountable).toList();

        return ProjectProgressResponse.builder()
                .projectId(projectId)
                .projectType(project.getProjectType())
                .template(Boolean.TRUE.equals(project.getIsTemplate()))
                .unit(a.unit())
                .measuredBy(a.health().measuredBy())
                .asOf(today)
                .metrics(a.metrics())
                .schedule(new ProjectProgressResponse.Schedule(startOf(project), project.getEndDate(),
                        a.health().actualPercent(), a.health().expectedPercent(),
                        a.health().scheduleGap(), a.health().daysRemaining()))
                .health(new ProjectProgressResponse.Health(a.health().level(), a.health().reasons(), a.health().notes(),
                        thresholds(h)))
                .overdue(new DueGroup(overdue.size(),
                        (int) overdue.stream().filter(d -> ProgressCalculator.isHighPriority(d.priority())).count(),
                        overdue.stream().limit(MAX_LIST_ITEMS).toList()))
                .dueSoon(new DueGroup(dueSoon.size(),
                        (int) dueSoon.stream().filter(d -> ProgressCalculator.isHighPriority(d.priority())).count(),
                        dueSoon.stream().limit(MAX_LIST_ITEMS).toList()))
                .noDueDateCount(a.due().noDueDateCount())
                .thisWeek(thisWeek(rows, today))
                .byStatusCategory(byCategory(countable))
                .byPriority(byPriority(countable))
                .byType(byType(countable))
                .epics(epics(rows, today))
                .usesStages(usesStages(project))
                .stages(a.stages())
                .backlogCount(usesStages(project) ? stageBuilder.backlogCount(rows) : null)
                .currentStageId(a.stages().stream()
                        .filter(s -> s.state() == SprintState.ACTIVE).map(StageProgress::id).findFirst().orElse(null))
                .build();
    }

    // ───────────────────────────── Danh sách dự án ─────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public List<ProjectProgressBriefResponse> getBriefs(Collection<UUID> projectIds) {
        if (projectIds == null || projectIds.isEmpty()) return List.of();
        Set<UUID> ids = new LinkedHashSet<>(projectIds);
        ids.remove(null);
        if (ids.size() > MAX_BATCH) {
            throw new BadRequestException("Chỉ lấy được tiến độ của tối đa " + MAX_BATCH + " dự án mỗi lần.");
        }

        Map<UUID, Project> projects = projectRepository.findAllById(ids).stream()
                .filter(p -> p.getDeletedAt() == null)
                .collect(Collectors.toMap(Project::getId, Function.identity()));
        List<UUID> visible = ids.stream()
                .filter(projects::containsKey)
                .filter(viewFilter(projects))
                .toList();
        if (visible.isEmpty()) return List.of();

        // Hai truy vấn cho cả trang: dòng công việc và chu kỳ chưa đóng (đủ cho luật 6, 11).
        Map<UUID, List<ProgressRow>> rowsByProject = workItemRepository.findProgressRows(visible).stream()
                .collect(Collectors.groupingBy(ProgressRow::projectId));
        Map<UUID, List<Sprint>> sprintsByProject = sprintRepository
                .findByProjectIdInAndStateIn(visible, EnumSet.of(SprintState.ACTIVE, SprintState.FUTURE)).stream()
                .collect(Collectors.groupingBy(Sprint::getProjectId));

        LocalDate today = today();
        List<ProjectProgressBriefResponse> result = new ArrayList<>(visible.size());
        for (UUID id : visible) {
            Project project = projects.get(id);
            List<Sprint> sprints = usesStages(project) ? sprintsByProject.getOrDefault(id, List.of()) : List.of();
            Analysis a = analyze(project, rowsByProject.getOrDefault(id, List.of()), sprints, Map.of(), today);
            ProgressMetrics m = a.metrics();
            StageProgress current = a.stages().stream()
                    .filter(s -> s.state() == SprintState.ACTIVE).findFirst().orElse(null);

            result.add(ProjectProgressBriefResponse.builder()
                    .projectId(id)
                    .measuredBy(a.health().measuredBy())
                    .totalItems(m.totalItems())
                    .doneItems(m.doneItems())
                    .inProgressItems(m.inProgressItems())
                    .percentDone(a.health().measuredBy() == ProgressUnit.STORY_POINTS
                            ? m.percentDonePoints() : m.percentDone())
                    .overdue(a.due().overdue().size())
                    .health(a.health().level())
                    .healthReason(a.health().reasons().isEmpty() ? null : a.health().reasons().get(0))
                    .endDate(project.getEndDate())
                    .currentStage(current == null ? null : new ProjectProgressBriefResponse.CurrentStage(
                            current.id(), current.name(), current.endDate(), current.daysRemaining(),
                            current.percentDone(), current.displayState()))
                    .build());
        }
        return result;
    }

    /**
     * BR-PA02: lọc âm thầm. Global ADMIN, lead/người tạo và thành viên (mọi vai trò đều có PROJECT_VIEW)
     * được nhận diện không cần gọi thêm; còn lại (vd. quản trị workspace) mới hỏi hasPermission.
     */
    private Predicate<UUID> viewFilter(Map<UUID, Project> projects) {
        if (SecurityUtils.isGlobalAdmin()) return id -> true;
        UUID userId = SecurityUtils.getCurrentUserId();
        Set<UUID> memberOf = new HashSet<>(roleAssignmentRepository.findDistinctProjectIdsByUserId(userId));
        return id -> {
            Project p = projects.get(id);
            return memberOf.contains(id)
                    || userId.equals(p.getLeadUserId())
                    || userId.equals(p.getCreatedBy())
                    || projectMemberService.hasPermission(id, userId, PermissionKey.PROJECT_VIEW);
        };
    }

    // ───────────────────────────── Phân tích dùng chung ─────────────────────────────

    /** Cùng một hàm cho Tổng quan và thẻ dự án, nên huy hiệu ở hai nơi luôn khớp (KB-05 bước 6). */
    private Analysis analyze(Project project, List<ProgressRow> rows, List<Sprint> sprints,
                             Map<UUID, SprintReportSnapshot> snapshots, LocalDate today) {
        ProgressUnit unit = project.effectiveProgressUnit();
        ProgressMetrics metrics = calculator.measure(rows, props.pointsCoverageMinPercent());
        OverdueStats due = calculator.overdue(rows, today, props.dueSoonDays());
        List<StageProgress> stages = stageBuilder.build(sprints, rows, snapshots, unit, today,
                props.dueSoonDays(), props.pointsCoverageMinPercent());

        // OD / OD_HI của bảng luật chỉ tính công việc cấp 0 (tài liệu 2 §4.1).
        List<DueItem> countableOverdue = due.overdue().stream().filter(d -> d.hierarchyLevel() == 0).toList();
        List<DueItem> highOverdue = countableOverdue.stream()
                .filter(d -> ProgressCalculator.isHighPriority(d.priority())).toList();

        List<StageSignal> signals = stages.stream()
                .filter(s -> s.state() != SprintState.CLOSED)
                .map(s -> new StageSignal(s.name(), s.state(), s.displayState(), s.endDate(),
                        s.daysRemaining(), s.percentDone(), s.openItems()))
                .toList();

        HealthResult health = healthEvaluator.evaluate(new HealthInput(
                Boolean.TRUE.equals(project.getIsTemplate()), metrics, unit,
                startOf(project), project.getEndDate(), today,
                countableOverdue.size(), highOverdue.size(),
                highOverdue.isEmpty() ? null : highOverdue.get(0).summary(),
                due.noDueDateCount(), signals));
        return new Analysis(unit, metrics, due, stages, health);
    }

    private record Analysis(ProgressUnit unit, ProgressMetrics metrics, OverdueStats due,
                            List<StageProgress> stages, HealthResult health) {
    }

    /** Dự án có chu kỳ (Sprint) theo mô hình hiện tại: chỉ loại "Theo chu kỳ, giai đoạn". */
    private static boolean usesStages(Project p) {
        return p.getProjectType() == ProjectType.SOFTWARE_SCRUM;
    }

    /** Tài liệu 2 §4.1: thiếu ngày bắt đầu thì lấy ngày tạo dự án. */
    private static LocalDate startOf(Project p) {
        if (p.getStartDate() != null) return p.getStartDate();
        return p.getCreatedAt() != null ? p.getCreatedAt().toLocalDate() : null;
    }

    private LocalDate today() {
        return LocalDate.now(props.zone());
    }

    // ───────────────────────────── Các khối phụ của Tổng quan ─────────────────────────────

    /** BR-TR05: 7 ngày gần nhất tính cả hôm nay. */
    private static ThisWeek thisWeek(List<ProgressRow> rows, LocalDate today) {
        LocalDate from = today.minusDays(6);
        int completed = (int) rows.stream()
                .filter(r -> ProgressCalculator.isCountable(r) && ProgressCalculator.isDone(r)
                        && r.resolvedAt() != null && !r.resolvedAt().toLocalDate().isBefore(from))
                .count();
        int created = (int) rows.stream()
                .filter(r -> r.level() == 0 && r.createdAt() != null && !r.createdAt().toLocalDate().isBefore(from))
                .count();
        return new ThisWeek(completed, created);
    }

    private static List<CategoryCount> byCategory(List<ProgressRow> countable) {
        Map<StatusCategory, Long> counts = countable.stream()
                .collect(Collectors.groupingBy(ProgressRow::category, Collectors.counting()));
        List<CategoryCount> out = new ArrayList<>();
        for (StatusCategory c : StatusCategory.values()) {
            out.add(new CategoryCount(c, counts.getOrDefault(c, 0L).intValue()));
        }
        return out;
    }

    private static List<PriorityCount> byPriority(List<ProgressRow> countable) {
        List<PriorityCount> out = new ArrayList<>();
        WorkItemPriority[] all = WorkItemPriority.values();
        for (int i = all.length - 1; i >= 0; i--) {
            WorkItemPriority p = all[i];
            List<ProgressRow> of = countable.stream()
                    .filter(r -> (r.priority() == null ? WorkItemPriority.MEDIUM : r.priority()) == p).toList();
            int done = (int) of.stream().filter(ProgressCalculator::isDone).count();
            out.add(new PriorityCount(p, of.size() - done, done));
        }
        return out;
    }

    private static List<TypeCount> byType(List<ProgressRow> countable) {
        Map<UUID, List<ProgressRow>> byType = countable.stream()
                .collect(Collectors.groupingBy(ProgressRow::typeId, LinkedHashMap::new, Collectors.toList()));
        return byType.values().stream()
                .map(list -> {
                    int done = (int) list.stream().filter(ProgressCalculator::isDone).count();
                    return new TypeCount(list.get(0).typeId(), list.get(0).typeName(), list.size() - done, done);
                })
                .sorted(Comparator.comparingInt((TypeCount t) -> t.open() + t.done()).reversed())
                .toList();
    }

    /** BR-PG10/PG11: % mỗi Hạng mục lớn trên con cấp 0 trực tiếp; chậm nhất lên đầu. */
    private static List<EpicProgress> epics(List<ProgressRow> rows, LocalDate today) {
        Map<UUID, List<ProgressRow>> children = rows.stream()
                .filter(r -> r.parentId() != null && ProgressCalculator.isCountable(r))
                .collect(Collectors.groupingBy(ProgressRow::parentId));
        return rows.stream()
                .filter(r -> r.level() == 1)
                .map(epic -> {
                    List<ProgressRow> kids = children.getOrDefault(epic.id(), List.of());
                    int done = (int) kids.stream().filter(ProgressCalculator::isDone).count();
                    int late = (int) kids.stream()
                            .filter(k -> !ProgressCalculator.isDone(k) && k.dueDate() != null && k.dueDate().isBefore(today))
                            .count();
                    return new EpicProgress(epic.id(), epic.code(), epic.summary(), epic.dueDate(),
                            epic.category() == StatusCategory.DONE, kids.size(), done,
                            ProgressCalculator.percent(done, kids.size()), late);
                })
                .sorted(Comparator.comparing(EpicProgress::percentDone, Comparator.nullsLast(Comparator.<BigDecimal>naturalOrder()))
                        .thenComparing(EpicProgress::code, Comparator.nullsLast(Comparator.<String>naturalOrder())))
                .toList();
    }

    private static Map<String, Integer> thresholds(ProgressProperties.Health h) {
        Map<String, Integer> t = new LinkedHashMap<>();
        t.put("offTrackGap", h.offTrackGap());
        t.put("atRiskGap", h.atRiskGap());
        t.put("offTrackOverduePct", h.offTrackOverduePct());
        t.put("finalStretchDays", h.finalStretchDays());
        t.put("finalStretchMinPct", h.finalStretchMinPct());
        t.put("stageMinPct", h.stageMinPct());
        return t;
    }
}
