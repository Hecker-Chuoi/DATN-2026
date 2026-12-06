package com.datn.workservice.service.impl;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ConflictException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.request.CompleteSprintRequest;
import com.datn.workservice.dto.request.CreateSprintRequest;
import com.datn.workservice.dto.request.StartSprintRequest;
import com.datn.workservice.dto.request.UpdateSprintRequest;
import com.datn.workservice.dto.response.BoardCardResponse;
import com.datn.workservice.dto.response.SprintCompletionResponse;
import com.datn.workservice.dto.response.SprintResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.SprintReportSnapshot;
import com.datn.workservice.entity.Status;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.entity.WorkItemType;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.SprintReportSnapshotRepository;
import com.datn.workservice.repository.SprintRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.repository.WorkItemTypeRepository;
import com.datn.workservice.service.LexoRankService;
import com.datn.workservice.service.OutboxRecorder;
import com.datn.workservice.service.SprintSequence;
import com.datn.workservice.service.SprintService;
import com.datn.workservice.service.WorkItemAuditService;
import com.datn.workservice.service.mapper.CardMappingContext;
import com.datn.workservice.service.mapper.WorkItemCardMapper;
import com.datn.workservice.dto.response.BurndownPointResponse;
import com.datn.workservice.service.report.BurndownCalculator;
import com.datn.workservice.service.report.SprintReportSnapshotEngine;
import com.datn.workservice.service.report.WorkItemStateReplayer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SprintServiceImpl implements SprintService {

    /** Jira canh bao khi Sprint dai bat thuong; 8 tuan la nguong hop ly. */
    private static final long MAX_SPRINT_DAYS = 56;

    private final SprintRepository sprintRepository;
    private final SprintReportSnapshotRepository snapshotRepository;
    private final ProjectRepository projectRepository;
    private final WorkItemRepository workItemRepository;
    private final WorkItemTypeRepository workItemTypeRepository;
    private final StatusRepository statusRepository;
    private final LexoRankService lexoRankService;
    private final WorkItemAuditService auditService;
    private final WorkItemCardMapper cardMapper;
    private final SprintReportSnapshotEngine snapshotEngine;
    private final WorkItemStateReplayer stateReplayer;
    private final BurndownCalculator burndownCalculator;
    private final OutboxRecorder outboxRecorder;
    private final com.datn.workservice.service.ContributionReportService contributionReportService;
    private final com.datn.workservice.notification.ProjectNotifier projectNotifier;

    // ───────────────────────────── CRUD ─────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public List<SprintResponse> listByProject(UUID projectId, Set<SprintState> states) {
        requireProject(projectId);
        boolean unfiltered = states == null || states.isEmpty();
        List<Sprint> sprints = unfiltered
                ? sprintRepository.findByProjectId(projectId)
                : sprintRepository.findByProjectIdAndStateIn(projectId, states);

        // Khi loc theo trang thai, danh sach co the thieu Sprint ACTIVE/FUTURE -> phai tra rieng.
        UUID startableId = unfiltered
                ? SprintSequence.startableSprintId(sprints)
                : resolveStartableSprintId(projectId);
        List<Sprint> ordered = sprints.stream().sorted(SprintSequence.DISPLAY_ORDER).toList();

        Map<UUID, List<WorkItem>> itemsBySprint = loadItemsBySprint(
                ordered.stream().map(Sprint::getId).toList());
        Map<UUID, Status> statusById = loadStatusMap();
        Map<UUID, WorkItemType> typeById = loadTypeMap(itemsBySprint.values().stream()
                .flatMap(List::stream).toList());
        Set<UUID> withSnapshot = loadSnapshotSprintIds(ordered);

        return ordered.stream()
                .map(s -> toResponse(s, itemsBySprint.getOrDefault(s.getId(), List.of()),
                        statusById, typeById, startableId, withSnapshot.contains(s.getId())))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SprintResponse getById(UUID sprintId) {
        Sprint sprint = requireSprint(sprintId);
        List<WorkItem> items = workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId);
        return toResponse(sprint, items, loadStatusMap(), loadTypeMap(items),
                resolveStartableSprintId(sprint.getProjectId()),
                snapshotRepository.existsBySprintId(sprintId));
    }

    @Override
    @Transactional
    public SprintResponse create(UUID projectId, CreateSprintRequest request, UUID userId) {
        requireProject(projectId);
        validateDateRange(request.getStartDate(), request.getEndDate());

        Sprint sprint = Sprint.builder()
                .projectId(projectId)
                .name(request.getName().trim())
                .goal(request.getGoal())
                .state(SprintState.FUTURE)
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .build();
        sprint = sprintRepository.save(sprint);
        log.info("Tao Sprint '{}' cho du an {}", sprint.getName(), projectId);

        // Sprint moi chua co cong viec nen chua the bat dau, khong can xac dinh thu tu.
        return toResponse(sprint, List.of(), loadStatusMap(), Map.of(), null, false);
    }

    @Override
    @Transactional
    public SprintResponse update(UUID sprintId, UpdateSprintRequest request, UUID userId) {
        Sprint sprint = requireSprint(sprintId);
        if (sprint.getState() == SprintState.CLOSED) {
            throw new BadRequestException("Không thể chỉnh sửa một giai đoạn đã đóng");
        }

        if (request.getName() != null && !request.getName().isBlank()) {
            sprint.setName(request.getName().trim());
        }
        if (request.getGoal() != null) {
            sprint.setGoal(request.getGoal());
        }
        LocalDateTime start = request.getStartDate() != null ? request.getStartDate() : sprint.getStartDate();
        LocalDateTime end = request.getEndDate() != null ? request.getEndDate() : sprint.getEndDate();
        validateDateRange(start, end);
        LocalDateTime oldEnd = sprint.getEndDate();
        sprint.setStartDate(start);
        sprint.setEndDate(end);

        sprint = sprintRepository.save(sprint);

        // Doi ngay bat dau co the doi thu tu ke hoach (BR-S15) -> tinh lai Sprint duoc phep bat dau.
        List<WorkItem> items = workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId);
        projectNotifier.sprintDatesChanged(projectOrNull(sprint.getProjectId()), sprint, oldEnd, items, userId); // E8
        return toResponse(sprint, items, loadStatusMap(), loadTypeMap(items),
                resolveStartableSprintId(sprint.getProjectId()),
                snapshotRepository.existsBySprintId(sprintId));
    }

    @Override
    @Transactional
    public void delete(UUID sprintId, UUID userId) {
        Sprint sprint = requireSprint(sprintId);
        if (sprint.getState() != SprintState.FUTURE) {
            throw new BadRequestException(
                    "Chỉ có thể xoá giai đoạn chưa bắt đầu. Giai đoạn đang chạy cần được đóng, giai đoạn đã đóng phải giữ lại để lưu vết báo cáo.");
        }

        // Cong viec ben trong tro ve Backlog thay vi bi xoa theo.
        List<WorkItem> items = workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId);
        for (WorkItem item : items) {
            item.setSprintId(null);
            auditService.recordCustomEvent(item.getId(), "SPRINT", sprint.getName(), null, userId);
            auditService.recordCustomEvent(item.getId(), "SPRINT_SCOPE", sprintId.toString(), null, userId);
        }
        workItemRepository.saveAll(items);
        sprintRepository.delete(sprint);
        log.info("Xoa Sprint '{}', tra {} cong viec ve Backlog", sprint.getName(), items.size());
        projectNotifier.sprintDeleted(projectOrNull(sprint.getProjectId()), sprint, items, userId); // E9
    }

    // ─────────────────────────── Lifecycle ───────────────────────────

    @Override
    @Transactional
    public SprintResponse startSprint(UUID sprintId, StartSprintRequest request, UUID userId) {
        Sprint sprint = requireSprint(sprintId);

        if (sprint.getState() != SprintState.FUTURE) {
            throw new BadRequestException(
                    "Chỉ có thể bắt đầu giai đoạn đang ở trạng thái Dự kiến (hiện tại: " + sprint.getState() + ")");
        }
        Project project = requireProject(sprint.getProjectId());
        if (project.getDeletedAt() != null) {
            throw new BadRequestException("Dự án đã bị lưu trữ");
        }
        // Du an mau chi la ban thiet ke: sprint cua mau luon o FUTURE de nhan ban ra du an that.
        if (Boolean.TRUE.equals(project.getIsTemplate())) {
            throw new BadRequestException("Không thể bắt đầu giai đoạn trong dự án mẫu. Hãy tạo dự án từ mẫu rồi bắt đầu giai đoạn ở dự án đó.");
        }

        // Moi du an chi mot Sprint ACTIVE. Unique index o V2 chan not truong hop chay dua.
        sprintRepository.findFirstByProjectIdAndState(sprint.getProjectId(), SprintState.ACTIVE)
                .ifPresent(active -> {
                    throw new ConflictException("Dự án đã có giai đoạn đang chạy: '" + active.getName()
                            + "'. Hãy đóng giai đoạn đó trước khi bắt đầu giai đoạn mới.");
                });

        // BR-S15: cac giai doan bat dau lan luot - chi Sprint FUTURE dung dau ke hoach moi duoc bat dau.
        Sprint next = sprintRepository.findByProjectIdAndState(sprint.getProjectId(), SprintState.FUTURE)
                .stream()
                .min(SprintSequence.PLAN_ORDER)
                .orElse(sprint);
        if (!Objects.equals(next.getId(), sprint.getId())) {
            throw new ConflictException("Các giai đoạn phải được bắt đầu lần lượt theo kế hoạch: hãy bắt đầu '"
                    + next.getName() + "' trước. Muốn đổi thứ tự, hãy sửa ngày bắt đầu dự kiến của các giai đoạn.");
        }

        LocalDateTime start = firstNonNull(request == null ? null : request.getStartDate(),
                sprint.getStartDate(), LocalDateTime.now());
        LocalDateTime end = firstNonNull(request == null ? null : request.getEndDate(), sprint.getEndDate());
        if (end == null) {
            throw new BadRequestException("Ngày kết thúc giai đoạn là bắt buộc để theo dõi tiến độ Burndown");
        }
        if (!end.isAfter(start)) {
            throw new BadRequestException("Ngày kết thúc phải sau ngày bắt đầu");
        }
        if (Duration.between(start, end).toDays() > MAX_SPRINT_DAYS) {
            throw new BadRequestException("Giai đoạn không nên kéo dài quá 8 tuần");
        }

        boolean allowEmpty = request != null && Boolean.TRUE.equals(request.getAllowEmpty());
        long itemCount = workItemRepository.countBySprintIdAndDeletedAtIsNull(sprintId);
        if (!allowEmpty && itemCount == 0) {
            throw new BadRequestException(
                    "Không thể bắt đầu một giai đoạn rỗng. Hãy kéo công việc vào giai đoạn trước.");
        }

        sprint.setState(SprintState.ACTIVE);
        sprint.setStartDate(start);
        sprint.setEndDate(end);
        if (request != null && request.getGoal() != null && !request.getGoal().isBlank()) {
            sprint.setGoal(request.getGoal());
        }
        sprint = sprintRepository.save(sprint);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("projectId", sprint.getProjectId());
        payload.put("sprintId", sprint.getId());
        payload.put("name", sprint.getName());
        payload.put("goal", sprint.getGoal());
        payload.put("startDate", sprint.getStartDate());
        payload.put("endDate", sprint.getEndDate());
        payload.put("itemCount", itemCount);
        payload.put("startedBy", userId);
        outboxRecorder.record("SPRINT", sprint.getId(), "SPRINT_STARTED", payload);

        log.info("Bat dau Sprint '{}' ({} cong viec)", sprint.getName(), itemCount);

        // Sprint vua chuyen sang ACTIVE -> khong con Sprint nao duoc bat dau.
        List<WorkItem> items = workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId);
        projectNotifier.sprintStarted(project, sprint, items, userId); // E1 (+ đóng E6)
        return toResponse(sprint, items, loadStatusMap(), loadTypeMap(items), null, false);
    }

    @Override
    @Transactional
    public SprintCompletionResponse completeSprint(UUID sprintId, CompleteSprintRequest request, UUID userId) {
        Sprint sprint = requireSprint(sprintId);
        if (sprint.getState() != SprintState.ACTIVE) {
            throw new BadRequestException("Chỉ giai đoạn đang chạy mới có thể đóng (hiện tại: "
                    + sprint.getState() + ")");
        }

        // 1. Xac dinh noi chuyen cong viec chua hoan thanh
        UUID targetSprintId = null;
        String targetSprintName = "Kho công việc";
        String raw = request == null ? null : request.getTargetSprintIdForIncomplete();
        if (raw != null && !raw.isBlank() && !"BACKLOG".equalsIgnoreCase(raw.trim())) {
            UUID parsed;
            try {
                parsed = UUID.fromString(raw.trim());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Giai đoạn đích không hợp lệ: " + raw);
            }
            Sprint target = sprintRepository.findById(parsed)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giai đoạn đích: " + raw));
            if (!Objects.equals(target.getProjectId(), sprint.getProjectId())) {
                throw new BadRequestException("Giai đoạn đích không thuộc dự án này");
            }
            if (Objects.equals(target.getId(), sprintId)) {
                throw new BadRequestException("Giai đoạn đích trùng với giai đoạn đang đóng");
            }
            if (target.getState() == SprintState.CLOSED) {
                throw new BadRequestException("Không thể chuyển công việc sang một giai đoạn đã đóng");
            }
            targetSprintId = target.getId();
            targetSprintName = target.getName();
        }

        // 2. Phan loai theo nhom trang thai DONE
        List<WorkItem> items = workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId);
        Set<UUID> doneStatusIds = statusRepository.findByCategory(StatusCategory.DONE).stream()
                .map(Status::getId).collect(Collectors.toSet());

        List<WorkItem> completed = items.stream()
                .filter(i -> doneStatusIds.contains(i.getStatusId())).toList();
        List<WorkItem> incomplete = items.stream()
                .filter(i -> !doneStatusIds.contains(i.getStatusId())).toList();

        // 3. Chup snapshot TRUOC khi di chuyen - so lieu phai mo ta Sprint dung luc no ket thuc.
        SprintReportSnapshot snapshot = snapshotEngine.generateFinalSnapshot(
                sprint, items, doneStatusIds, userId, targetSprintId, targetSprintName,
                buildBurndownSeries(sprint, items));

        // 4. Chuyen cong viec chua xong. Cong viec DONE GIU NGUYEN sprintId de velocity con dung.
        int cascaded = moveItemsToSprint(incomplete, targetSprintId, targetSprintName,
                sprint.getName(), userId);

        // 5. Dong Sprint
        sprint.setState(SprintState.CLOSED);
        sprint.setCompletedDate(LocalDateTime.now());
        sprint = sprintRepository.save(sprint);

        Map<UUID, WorkItemType> typeById = loadTypeMap(items);
        BigDecimal completedPoints = sumPoints(completed, typeById);
        BigDecimal incompletePoints = sumPoints(incomplete, typeById);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("projectId", sprint.getProjectId());
        payload.put("sprintId", sprint.getId());
        payload.put("name", sprint.getName());
        payload.put("completedItems", completed.size());
        payload.put("incompleteItems", incomplete.size());
        payload.put("completedStoryPoints", completedPoints);
        payload.put("movedToSprintId", targetSprintId);
        payload.put("closedBy", userId);
        outboxRecorder.record("SPRINT", sprint.getId(), "SPRINT_COMPLETED", payload);
        // E2 (+ đóng E3 nếu giai đoạn từng quá hạn)
        projectNotifier.sprintCompleted(projectOrNull(sprint.getProjectId()), sprint, completed, incomplete,
                targetSprintName, userId);

        // Đóng băng số liệu đóng góp của Sprint vào snapshot
        try {
            contributionReportService.freezeSprintContributionSnapshot(sprint.getId(), sprint.getProjectId());
        } catch (Exception e) {
            log.warn("Không thể đóng băng snapshot đóng góp cho Sprint '{}': {}", sprint.getId(), e.getMessage());
        }

        log.info("Dong Sprint '{}': {} xong / {} chua xong -> {}",
                sprint.getName(), completed.size(), incomplete.size(), targetSprintName);

        return SprintCompletionResponse.builder()
                .sprintId(sprint.getId())
                .sprintName(sprint.getName())
                .state(sprint.getState())
                .completedDate(sprint.getCompletedDate())
                .completedItems(completed.size())
                .incompleteItems(incomplete.size())
                .completedStoryPoints(completedPoints)
                .incompleteStoryPoints(incompletePoints)
                .totalStoryPoints(completedPoints.add(incompletePoints))
                .movedToSprintId(targetSprintId)
                .movedToSprintName(targetSprintName)
                .movedItemCount(incomplete.size())
                .cascadedSubtaskCount(cascaded)
                .snapshotId(snapshot == null ? null : snapshot.getId())
                .build();
    }

    /**
     * Dung chuoi Burndown de dong bang vao snapshot.
     *
     * Loi o day khong duoc lam hong viec dong Sprint: bao cao co the dung lai tu changelog
     * sau nay, con Sprint thi phai dong duoc.
     */
    private List<BurndownPointResponse> buildBurndownSeries(Sprint sprint, List<WorkItem> items) {
        try {
            if (sprint.getEndDate() == null) {
                return List.of();
            }
            Map<UUID, WorkItemType> typeById = loadTypeMap(items);
            List<WorkItem> scored = items.stream()
                    .filter(i -> !burndownCalculator.isSubtask(i, typeById))
                    .toList();
            if (scored.isEmpty()) {
                return List.of();
            }
            Map<UUID, Status> statusById = loadStatusMap();
            Map<String, Status> statusByName = new java.util.HashMap<>();
            for (Status st : statusById.values()) {
                if (st.getName() != null) {
                    statusByName.putIfAbsent(st.getName().toLowerCase(java.util.Locale.ROOT), st);
                }
            }
            var timelines = stateReplayer.replay(scored, statusById, statusByName);
            return burndownCalculator.buildSeries(sprint, scored, timelines, LocalDateTime.now(), true);
        } catch (Exception ex) {
            log.warn("Khong dung duoc chuoi Burndown cho Sprint {}: {}", sprint.getName(), ex.getMessage());
            return List.of();
        }
    }

    // ─────────────────────── Them / bot cong viec ───────────────────────

    @Override
    @Transactional
    public List<BoardCardResponse> addItemsToSprint(UUID sprintId, List<UUID> itemIds, UUID userId) {
        Sprint sprint = requireSprint(sprintId);
        if (sprint.getState() == SprintState.CLOSED) {
            throw new BadRequestException("Không thể thêm công việc vào giai đoạn đã đóng");
        }
        List<WorkItem> items = loadItemsOrThrow(itemIds);

        List<WorkItem> changed = new ArrayList<>();
        for (WorkItem item : items) {
            if (!Objects.equals(item.getProjectId(), sprint.getProjectId())) {
                throw new BadRequestException("Công việc " + item.getCode() + " không thuộc dự án của giai đoạn này");
            }
            if (item.getDeletedAt() != null) continue;
            if (Objects.equals(item.getSprintId(), sprintId)) continue; // idempotent
            changed.add(item);
        }
        moveItemsToSprint(changed, sprintId, sprint.getName(), null, userId);
        projectNotifier.sprintScopeChanged(projectOrNull(sprint.getProjectId()), sprint, changed, true, userId); // E5
        return toCards(changed);
    }

    @Override
    @Transactional
    public List<BoardCardResponse> removeItemsFromSprint(UUID sprintId, List<UUID> itemIds, UUID userId) {
        Sprint sprint = requireSprint(sprintId);
        if (sprint.getState() == SprintState.CLOSED) {
            throw new BadRequestException("Không thể thay đổi công việc của giai đoạn đã đóng");
        }
        List<WorkItem> items = loadItemsOrThrow(itemIds);

        List<WorkItem> changed = new ArrayList<>();
        for (WorkItem item : items) {
            if (item.getDeletedAt() != null) continue;
            if (!Objects.equals(item.getSprintId(), sprintId)) {
                throw new BadRequestException("Công việc " + item.getCode() + " không thuộc giai đoạn này");
            }
            changed.add(item);
        }
        moveItemsToSprint(changed, null, "Kho công việc", sprint.getName(), userId);
        projectNotifier.sprintScopeChanged(projectOrNull(sprint.getProjectId()), sprint, changed, false, userId); // E7
        return toCards(changed);
    }

    // ───────────────────────────── helpers ─────────────────────────────

    /**
     * Doi sprintId cho danh sach cong viec, tinh lai rank o pham vi dich va lan truyen
     * xuong cong viec con de giu bat bien "Sub-task luon cung Sprint voi cha".
     *
     * @return so cong viec con bi keo theo
     */
    private int moveItemsToSprint(List<WorkItem> items, UUID targetSprintId,
                                  String targetSprintName, String fromSprintName, UUID userId) {
        if (items.isEmpty()) return 0;

        UUID projectId = items.get(0).getProjectId();
        String lastRank = lastRankInScope(projectId, targetSprintId);

        for (WorkItem item : items) {
            // Phai doc TRUOC khi ghi de, de con biet Sprint cu la gi.
            UUID previousSprintId = item.getSprintId();
            String oldName = fromSprintName != null ? fromSprintName : resolveSprintName(previousSprintId);

            item.setSprintId(targetSprintId);
            lastRank = (lastRank == null)
                    ? lexoRankService.calculateInitialRank()
                    : lexoRankService.calculateAfter(lastRank);
            item.setRank(lastRank);

            // Ghi hai dong: "SPRINT" (ten, hien tren tab Lich su) va "SPRINT_SCOPE" (UUID, cho bao cao).
            auditService.recordCustomEvent(item.getId(), "SPRINT", oldName, targetSprintName, userId);
            auditService.recordCustomEvent(item.getId(), "SPRINT_SCOPE",
                    idOrNull(previousSprintId), idOrNull(targetSprintId), userId);
        }
        workItemRepository.saveAll(items);

        return cascadeToDescendants(items, targetSprintId, targetSprintName, userId);
    }

    /**
     * Keo cong viec con theo cha. Chay toi da 2 luot vi he thong chi co 3 tang
     * (Epic -> Story/Task -> Sub-task).
     */
    private int cascadeToDescendants(List<WorkItem> parents, UUID targetSprintId,
                                     String targetSprintName, UUID userId) {
        int total = 0;
        List<UUID> frontier = parents.stream().map(WorkItem::getId).toList();

        for (int depth = 0; depth < 2 && !frontier.isEmpty(); depth++) {
            List<WorkItem> children = workItemRepository.findByParentIdInAndDeletedAtIsNull(frontier);
            List<WorkItem> toUpdate = children.stream()
                    .filter(c -> !Objects.equals(c.getSprintId(), targetSprintId))
                    .toList();
            for (WorkItem child : toUpdate) {
                String oldName = resolveSprintName(child.getSprintId());
                UUID previous = child.getSprintId();
                child.setSprintId(targetSprintId);
                auditService.recordCustomEvent(child.getId(), "SPRINT", oldName, targetSprintName, userId);
                auditService.recordCustomEvent(child.getId(), "SPRINT_SCOPE",
                        idOrNull(previous), idOrNull(targetSprintId), userId);
            }
            if (!toUpdate.isEmpty()) {
                workItemRepository.saveAll(toUpdate);
                total += toUpdate.size();
            }
            frontier = children.stream().map(WorkItem::getId).toList();
        }
        return total;
    }

    private String idOrNull(UUID id) {
        return id == null ? null : id.toString();
    }

    private String lastRankInScope(UUID projectId, UUID sprintId) {
        List<WorkItem> scope = sprintId != null
                ? workItemRepository.findBySprintIdAndDeletedAtIsNullOrderByRankAsc(sprintId)
                : workItemRepository.findByProjectIdAndSprintIdIsNullAndDeletedAtIsNullOrderByRankAsc(projectId);
        return scope.isEmpty() ? null : scope.get(scope.size() - 1).getRank();
    }

    private List<WorkItem> loadItemsOrThrow(List<UUID> itemIds) {
        List<WorkItem> items = workItemRepository.findAllById(itemIds);
        if (items.size() != itemIds.size()) {
            Set<UUID> found = items.stream().map(WorkItem::getId).collect(Collectors.toSet());
            List<UUID> missing = itemIds.stream().filter(id -> !found.contains(id)).toList();
            throw new ResourceNotFoundException("Không tìm thấy công việc: " + missing);
        }
        // findAllById khong dam bao thu tu; xep theo rank de khi chuyen ca nhom (keo Hang muc lon)
        // cac cong viec giu nguyen thu tu tuong doi o noi den.
        return items.stream()
                .sorted(Comparator.comparing(WorkItem::getRank, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    private List<BoardCardResponse> toCards(List<WorkItem> items) {
        if (items.isEmpty()) return List.of();
        CardMappingContext ctx = cardMapper.buildContext(items, WorkItemCardMapper.Options.backlog());
        return cardMapper.mapAll(items, ctx);
    }

    /** Tra dự án cho phần thông báo: không ném lỗi để thông báo không bao giờ làm hỏng nghiệp vụ. */
    private Project projectOrNull(UUID projectId) {
        return projectId == null ? null : projectRepository.findById(projectId).orElse(null);
    }

    private Project requireProject(UUID projectId) {
        return projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án: " + projectId));
    }

    private Sprint requireSprint(UUID sprintId) {
        return sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giai đoạn: " + sprintId));
    }

    private void validateDateRange(LocalDateTime start, LocalDateTime end) {
        if (start != null && end != null && !end.isAfter(start)) {
            throw new BadRequestException("Ngày kết thúc phải sau ngày bắt đầu");
        }
    }

    private String resolveSprintName(UUID sprintId) {
        if (sprintId == null) return "Kho công việc";
        return sprintRepository.findById(sprintId).map(Sprint::getName).orElse("Kho công việc");
    }

    @SafeVarargs
    private <T> T firstNonNull(T... values) {
        for (T v : values) {
            if (v != null) return v;
        }
        return null;
    }

    private Map<UUID, Status> loadStatusMap() {
        return statusRepository.findAll().stream()
                .collect(Collectors.toMap(Status::getId, Function.identity(), (a, b) -> a));
    }

    private Map<UUID, WorkItemType> loadTypeMap(List<WorkItem> items) {
        Set<UUID> typeIds = items.stream().map(WorkItem::getTypeId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        if (typeIds.isEmpty()) return Collections.emptyMap();
        return workItemTypeRepository.findAllById(typeIds).stream()
                .collect(Collectors.toMap(WorkItemType::getId, Function.identity(), (a, b) -> a));
    }

    private Map<UUID, List<WorkItem>> loadItemsBySprint(List<UUID> sprintIds) {
        if (sprintIds.isEmpty()) return Collections.emptyMap();
        return workItemRepository.findBySprintIdInAndDeletedAtIsNull(sprintIds).stream()
                .collect(Collectors.groupingBy(WorkItem::getSprintId));
    }

    private Set<UUID> loadSnapshotSprintIds(List<Sprint> sprints) {
        List<UUID> closedIds = sprints.stream()
                .filter(s -> s.getState() == SprintState.CLOSED)
                .map(Sprint::getId).toList();
        if (closedIds.isEmpty()) return Collections.emptySet();
        return snapshotRepository.findBySprintIdIn(closedIds).stream()
                .map(SprintReportSnapshot::getSprintId).collect(Collectors.toSet());
    }

    /** Sub-task khong cong diem rieng: diem cua chung da nam o Story/Task cha. */
    private BigDecimal sumPoints(List<WorkItem> items, Map<UUID, WorkItemType> typeById) {
        return items.stream()
                .filter(i -> {
                    WorkItemType t = i.getTypeId() == null ? null : typeById.get(i.getTypeId());
                    return t == null || !Boolean.TRUE.equals(t.getIsSubtask());
                })
                .map(WorkItem::getStoryPoints)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Sprint duy nhat cua du an duoc phep bat dau luc nay (BR-S11 + BR-S15), hoac null. */
    private UUID resolveStartableSprintId(UUID projectId) {
        return SprintSequence.startableSprintId(sprintRepository.findByProjectIdAndStateIn(
                projectId, EnumSet.of(SprintState.ACTIVE, SprintState.FUTURE)));
    }

    /**
     * @param startableSprintId Sprint duy nhat cua du an duoc phep bat dau luc nay
     *                          ({@link SprintSequence#startableSprintId}), hoac null
     */
    private SprintResponse toResponse(Sprint sprint, List<WorkItem> items,
                                      Map<UUID, Status> statusById,
                                      Map<UUID, WorkItemType> typeById,
                                      UUID startableSprintId,
                                      boolean hasSnapshot) {
        int todo = 0, inProgress = 0, done = 0;
        BigDecimal totalPoints = BigDecimal.ZERO;
        BigDecimal donePoints = BigDecimal.ZERO;

        for (WorkItem item : items) {
            Status st = item.getStatusId() == null ? null : statusById.get(item.getStatusId());
            StatusCategory cat = st == null ? StatusCategory.TODO : st.getCategory();
            if (cat == StatusCategory.DONE) done++;
            else if (cat == StatusCategory.IN_PROGRESS) inProgress++;
            else todo++;

            WorkItemType t = item.getTypeId() == null ? null : typeById.get(item.getTypeId());
            boolean isSub = t != null && Boolean.TRUE.equals(t.getIsSubtask());
            BigDecimal sp = item.getStoryPoints();
            if (!isSub && sp != null) {
                totalPoints = totalPoints.add(sp);
                if (cat == StatusCategory.DONE) donePoints = donePoints.add(sp);
            }
        }

        Integer daysRemaining = null;
        Boolean overdue = null;
        if (sprint.getEndDate() != null) {
            long d = java.time.temporal.ChronoUnit.DAYS.between(
                    LocalDate.now(), sprint.getEndDate().toLocalDate());
            daysRemaining = (int) d;
            overdue = sprint.getState() == SprintState.ACTIVE && d < 0;
        }

        boolean canStart = sprint.getState() == SprintState.FUTURE
                && !items.isEmpty()
                && Objects.equals(sprint.getId(), startableSprintId);

        return SprintResponse.builder()
                .id(sprint.getId())
                .projectId(sprint.getProjectId())
                .name(sprint.getName())
                .goal(sprint.getGoal())
                .state(sprint.getState())
                .startDate(sprint.getStartDate())
                .endDate(sprint.getEndDate())
                .completedDate(sprint.getCompletedDate())
                .totalItems(items.size())
                .completedItems(done)
                .totalStoryPoints(totalPoints)
                .completedStoryPoints(donePoints)
                .remainingStoryPoints(totalPoints.subtract(donePoints))
                .todoItems(todo)
                .inProgressItems(inProgress)
                .doneItems(done)
                .daysRemaining(daysRemaining)
                .isOverdue(overdue)
                .hasSnapshot(hasSnapshot)
                .canStart(canStart)
                .canComplete(sprint.getState() == SprintState.ACTIVE)
                .version(sprint.getVersion())
                .createdAt(sprint.getCreatedAt())
                .updatedAt(sprint.getUpdatedAt())
                .build();
    }
}
