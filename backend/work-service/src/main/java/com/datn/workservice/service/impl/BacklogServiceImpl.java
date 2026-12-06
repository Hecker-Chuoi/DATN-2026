package com.datn.workservice.service.impl;

import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.request.BacklogFilterRequest;
import com.datn.workservice.dto.response.BacklogGroupResponse;
import com.datn.workservice.dto.response.BacklogResponse;
import com.datn.workservice.dto.response.BoardCardResponse;
import com.datn.workservice.dto.response.EpicOptionResponse;
import com.datn.workservice.dto.response.SprintResponse;
import com.datn.workservice.dto.response.StatusResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.SprintReportSnapshot;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.SprintReportSnapshotRepository;
import com.datn.workservice.repository.SprintRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.service.BacklogService;
import com.datn.workservice.service.SprintSequence;
import com.datn.workservice.service.SprintService;
import com.datn.workservice.service.mapper.CardMappingContext;
import com.datn.workservice.service.mapper.WorkItemCardMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class BacklogServiceImpl implements BacklogService {

    private final ProjectRepository projectRepository;
    private final SprintRepository sprintRepository;
    private final WorkItemRepository workItemRepository;
    private final StatusRepository statusRepository;
    private final WorkItemCardMapper cardMapper;
    private final SprintService sprintService;
    private final SprintReportSnapshotRepository snapshotRepository;

    /** Khu luu tru: dong gan nhat truoc; Sprint thieu ngay dong (du lieu cu) xep cuoi theo ke hoach. */
    private static final Comparator<Sprint> CLOSED_ORDER = Comparator
            .comparing(Sprint::getCompletedDate, Comparator.nullsLast(Comparator.<LocalDateTime>reverseOrder()))
            .thenComparing(SprintSequence.PLAN_ORDER);

    @Override
    @Transactional(readOnly = true)
    public BacklogResponse getBacklog(UUID projectId, BacklogFilterRequest filter) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án: " + projectId));

        // Khoi ke hoach: ACTIVE + FUTURE. Thu tu hien thi trung voi thu tu ke hoach (BR-B02, BR-S15):
        // khoi FUTURE tren cung chinh la giai doan duy nhat duoc bat dau tiep.
        List<Sprint> sprints = sprintRepository
                .findByProjectIdAndStateIn(projectId, EnumSet.of(SprintState.ACTIVE, SprintState.FUTURE))
                .stream()
                .sorted(SprintSequence.DISPLAY_ORDER)
                .toList();

        // Sprint da dong nam o khu luu tru rieng (BR-B08), dong gan nhat truoc. Tach khoi danh sach
        // tren de khong anh huong canStart / thu tu ke hoach.
        List<Sprint> closedSprints = sprintRepository
                .findByProjectIdAndState(projectId, SprintState.CLOSED)
                .stream()
                .sorted(CLOSED_ORDER)
                .toList();

        List<UUID> sprintIds = new ArrayList<>(sprints.size() + closedSprints.size());
        sprints.forEach(s -> sprintIds.add(s.getId()));
        closedSprints.forEach(s -> sprintIds.add(s.getId()));

        // Dung 2 truy van cho toan bo cong viec, roi dung chung mot context anh xa.
        // Sprint da dong chi con cong viec DONE (viec do dang da bi chuyen di luc dong).
        List<WorkItem> sprintItems = sprintIds.isEmpty()
                ? List.of()
                : workItemRepository.findBySprintIdInAndDeletedAtIsNull(sprintIds);
        List<WorkItem> backlogItems =
                workItemRepository.findByProjectIdAndSprintIdIsNullAndDeletedAtIsNullOrderByRankAsc(projectId);

        List<WorkItem> all = new ArrayList<>(sprintItems.size() + backlogItems.size());
        all.addAll(sprintItems);
        all.addAll(backlogItems);

        CardMappingContext ctx = cardMapper.buildContext(all, WorkItemCardMapper.Options.backlog());
        List<BoardCardResponse> cards = cardMapper.mapAll(all, ctx);

        // Sub-task khong dung thanh hang rieng tren Backlog - chung cuon theo cong viec cha.
        List<BoardCardResponse> rows = cards.stream()
                .filter(c -> !Boolean.TRUE.equals(c.getIsSubtask()))
                .filter(c -> c.getHierarchyLevel() == null || c.getHierarchyLevel() != 1)
                .filter(c -> matches(c, filter))
                .sorted(Comparator.comparing(BoardCardResponse::getRank,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        Map<UUID, List<BoardCardResponse>> bySprint = rows.stream()
                .filter(c -> c.getSprintId() != null)
                .collect(Collectors.groupingBy(BoardCardResponse::getSprintId,
                        LinkedHashMap::new, Collectors.toList()));
        Set<UUID> inBacklogIds = backlogItems.stream()
                .filter(WorkItem::isInBacklog)
                .map(WorkItem::getId)
                .collect(Collectors.toSet());
        List<BoardCardResponse> backlogRows = rows.stream()
                .filter(c -> c.getSprintId() == null && inBacklogIds.contains(c.getId()))
                .toList();

        UUID startableId = SprintSequence.startableSprintId(sprints);

        List<BacklogGroupResponse> sprintGroups = sprints.stream()
                .map(s -> toGroup(s, bySprint.getOrDefault(s.getId(), List.of()), startableId))
                .toList();

        Map<UUID, SprintReportSnapshot> snapshotBySprint = closedSprints.isEmpty()
                ? Map.of()
                : snapshotRepository.findBySprintIdIn(closedSprints.stream().map(Sprint::getId).toList())
                        .stream()
                        .collect(Collectors.toMap(SprintReportSnapshot::getSprintId, s -> s, (a, b) -> a));

        List<BacklogGroupResponse> closedGroups = closedSprints.stream()
                .map(s -> toClosedGroup(s, bySprint.getOrDefault(s.getId(), List.of()),
                        snapshotBySprint.get(s.getId())))
                .toList();

        BacklogGroupResponse backlogGroup = toGroup(null, backlogRows, startableId);

        List<BoardCardResponse> epicCards = cards.stream()
                .filter(c -> c.getHierarchyLevel() != null && c.getHierarchyLevel() == 1)
                .filter(c -> matches(c, filter) || (filter != null && c.getId().equals(filter.getEpicId())))
                .toList();
        List<BoardCardResponse> subCards = cards.stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsSubtask()))
                .toList();
        List<BacklogGroupResponse> allGroups = new ArrayList<>(sprintGroups);
        allGroups.addAll(closedGroups);
        allGroups.add(backlogGroup);
        for (BacklogGroupResponse g : allGroups) {
            g.setEpicItems(epicCards.stream()
                    .filter(c -> Objects.equals(c.getSprintId(), g.getSprintId()))
                    .toList());
            Set<UUID> parentIds = g.getItems().stream().map(BoardCardResponse::getId).collect(Collectors.toSet());
            g.setSubItems(subCards.stream().filter(c -> parentIds.contains(c.getParentId())).toList());
        }
        // Epic chi tinh tren cong viec con mo, de so lieu khong bi phinh theo lich su Sprint da dong.
        Set<UUID> closedIds = closedSprints.stream().map(Sprint::getId).collect(Collectors.toSet());
        List<BoardCardResponse> openCards = cards.stream()
                .filter(c -> c.getSprintId() == null || !closedIds.contains(c.getSprintId()))
                .toList();

        SprintResponse activeSprint = sprints.stream()
                .filter(s -> s.getState() == SprintState.ACTIVE)
                .findFirst()
                .map(s -> sprintService.getById(s.getId()))
                .orElse(null);

        return BacklogResponse.builder()
                .projectId(projectId)
                .projectKey(project.getKey())
                .activeSprint(activeSprint)
                .sprints(sprintGroups)
                .closedSprints(closedGroups)
                .backlog(backlogGroup)
                .epics(buildEpics(openCards))
                .statuses(buildStatuses(projectId))
                .totalBacklogItems(backlogRows.size())
                .generatedAt(LocalDateTime.now())
                .build();
    }

    // ───────────────────────────── helpers ─────────────────────────────

    private boolean matches(BoardCardResponse c, BacklogFilterRequest f) {
        if (f == null) return true;

        if (f.getAssigneeId() != null && !f.getAssigneeId().equals(c.getAssigneeId())) {
            return false;
        }
        if (f.getEpicId() != null && !f.getEpicId().equals(c.getEpicId())) {
            return false;
        }
        if (f.getTypeIds() != null && !f.getTypeIds().isEmpty()
                && !f.getTypeIds().contains(c.getTypeId())) {
            return false;
        }
        if (f.getQ() != null && !f.getQ().isBlank()) {
            String needle = f.getQ().trim().toLowerCase(Locale.ROOT);
            String code = c.getCode() == null ? "" : c.getCode().toLowerCase(Locale.ROOT);
            String summary = c.getSummary() == null ? "" : c.getSummary().toLowerCase(Locale.ROOT);
            if (!code.contains(needle) && !summary.contains(needle)) {
                return false;
            }
        }
        return true;
    }

    /**
     * @param startableSprintId Sprint duy nhat duoc phep bat dau luc nay
     *                          ({@link SprintSequence#startableSprintId}), hoac null
     */
    private BacklogGroupResponse toGroup(Sprint sprint, List<BoardCardResponse> items, UUID startableSprintId) {
        int todo = 0, inProgress = 0, done = 0;
        BigDecimal total = BigDecimal.ZERO;
        BigDecimal todoPts = BigDecimal.ZERO;
        BigDecimal inProgressPts = BigDecimal.ZERO;
        BigDecimal donePts = BigDecimal.ZERO;

        for (BoardCardResponse c : items) {
            StatusCategory cat = c.getStatusCategory() == null ? StatusCategory.TODO : c.getStatusCategory();
            BigDecimal sp = c.getStoryPoints() == null ? BigDecimal.ZERO : c.getStoryPoints();
            total = total.add(sp);
            switch (cat) {
                case DONE -> { done++; donePts = donePts.add(sp); }
                case IN_PROGRESS -> { inProgress++; inProgressPts = inProgressPts.add(sp); }
                default -> { todo++; todoPts = todoPts.add(sp); }
            }
        }

        boolean isBacklog = sprint == null;
        return BacklogGroupResponse.builder()
                .sprintId(isBacklog ? null : sprint.getId())
                .name(isBacklog ? "Kho công việc" : sprint.getName())
                .goal(isBacklog ? null : sprint.getGoal())
                .state(isBacklog ? null : sprint.getState())
                .startDate(isBacklog ? null : sprint.getStartDate())
                .endDate(isBacklog ? null : sprint.getEndDate())
                .completedDate(isBacklog ? null : sprint.getCompletedDate())
                .items(items)
                .itemCount(items.size())
                .totalStoryPoints(total)
                .todoStoryPoints(todoPts)
                .inProgressStoryPoints(inProgressPts)
                .doneStoryPoints(donePts)
                .todoCount(todo)
                .inProgressCount(inProgress)
                .doneCount(done)
                .canStart(!isBacklog && sprint.getState() == SprintState.FUTURE
                        && !items.isEmpty() && Objects.equals(sprint.getId(), startableSprintId))
                .canComplete(!isBacklog && sprint.getState() == SprintState.ACTIVE)
                .build();
    }

    /**
     * Khoi Sprint da dong: giong toGroup (canStart/canComplete tu nhien = false) va kem so lieu
     * chot luc dong lay tu snapshot - cung nguon voi Velocity/Bao cao nen hai man khop nhau.
     * Snapshot co the thieu (du lieu cu dong truoc khi co snapshot) thi bo trong cac truong do.
     */
    private BacklogGroupResponse toClosedGroup(Sprint sprint, List<BoardCardResponse> items,
                                               SprintReportSnapshot snapshot) {
        BacklogGroupResponse group = toGroup(sprint, items, null);
        if (snapshot != null) {
            group.setItemsAtClose(snapshot.getTotalItems());
            group.setCompletedItemsAtClose(snapshot.getCompletedItems());
            group.setStoryPointsAtClose(snapshot.getTotalStoryPoints());
            group.setCompletedStoryPointsAtClose(snapshot.getCompletedStoryPoints());
        }
        return group;
    }

    /** Epic suy ra tu chinh cac the da anh xa, khong ton them truy van. */
    private List<EpicOptionResponse> buildEpics(List<BoardCardResponse> cards) {
        Map<UUID, EpicOptionResponse> epics = new LinkedHashMap<>();
        Map<UUID, int[]> counts = new LinkedHashMap<>();
        Map<UUID, BigDecimal[]> points = new LinkedHashMap<>();

        for (BoardCardResponse c : cards) {
            UUID epicId = c.getEpicId();
            if (epicId == null) continue;

            epics.computeIfAbsent(epicId, id -> EpicOptionResponse.builder()
                    .id(id)
                    .code(c.getEpicCode())
                    .summary(c.getEpicSummary())
                    .colorHex(c.getEpicColor())
                    .build());

            counts.computeIfAbsent(epicId, id -> new int[1])[0]++;
            BigDecimal sp = c.getStoryPoints() == null ? BigDecimal.ZERO : c.getStoryPoints();
            BigDecimal[] p = points.computeIfAbsent(epicId, id -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            p[0] = p[0].add(sp);
            if (c.getStatusCategory() == StatusCategory.DONE) {
                p[1] = p[1].add(sp);
            }
        }

        epics.forEach((id, e) -> {
            e.setChildCount(counts.getOrDefault(id, new int[1])[0]);
            BigDecimal[] p = points.getOrDefault(id, new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            e.setTotalStoryPoints(p[0]);
            e.setDoneStoryPoints(p[1]);
        });
        return new ArrayList<>(epics.values());
    }

    private List<StatusResponse> buildStatuses(UUID projectId) {
        // Chi tra status cua du an dang xem (xem ghi chu o BoardServiceImpl.seedDefaultColumns).
        return statusRepository.findByProjectIdOrProjectIdIsNull(projectId).stream()
                .sorted(Comparator.comparing(s -> s.getCategory() == null ? 99 : s.getCategory().ordinal()))
                .map(s -> StatusResponse.builder()
                        .id(s.getId())
                        .name(s.getName())
                        .category(s.getCategory())
                        .description(s.getDescription())
                        .colorHex(s.getColorHex())
                        .createdAt(s.getCreatedAt())
                        .build())
                .toList();
    }
}
