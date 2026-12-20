package com.datn.workservice.service.impl;

import com.datn.common.dto.PageResponse;
import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.dto.request.CreateWorkItemRequest;
import com.datn.workservice.dto.request.UpdateWorkItemRequest;
import com.datn.workservice.dto.request.WorkItemFilterRequest;
import com.datn.workservice.dto.response.AvailableTransitionResponse;
import com.datn.workservice.dto.response.WorkItemDetailResponse;
import com.datn.workservice.dto.response.WorkItemResponse;
import com.datn.workservice.entity.*;
import com.datn.workservice.enums.LinkType;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.repository.*;
import com.datn.workservice.service.AtomicKeySequenceGenerator;
import com.datn.workservice.service.LexoRankService;
import com.datn.workservice.service.StoryPointBudgetValidator;
import com.datn.workservice.service.StrictHierarchyValidator;
import com.datn.workservice.service.WorkItemService;
import com.datn.workservice.specification.WorkItemSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class WorkItemServiceImpl implements WorkItemService {

    private final WorkItemRepository workItemRepository;
    private final WorkItemLinkRepository workItemLinkRepository;
    private final ProjectRepository projectRepository;
    private final WorkItemTypeRepository workItemTypeRepository;
    private final StatusRepository statusRepository;
    private final SprintRepository sprintRepository;
    private final ComponentRepository componentRepository;
    private final VersionRepository versionRepository;
    private final LabelRepository labelRepository;
    private final WorkItemLabelMapRepository workItemLabelMapRepository;
    private final WorkflowTransitionRepository workflowTransitionRepository;
    private final WorkflowRepository workflowRepository;

    private final AtomicKeySequenceGenerator atomicKeySequenceGenerator;
    private final LexoRankService lexoRankService;
    private final StrictHierarchyValidator strictHierarchyValidator;
    private final StoryPointBudgetValidator storyPointBudgetValidator;
    private final com.datn.workservice.service.WorkItemAuditService workItemAuditService;
    private final com.datn.workservice.service.ProjectAccessService projectAccessService;
    private final WorkItemGitHubLinkRepository workItemGitHubLinkRepository;
    private final com.datn.workservice.service.ContributionReportService contributionReportService;
    private final com.datn.workservice.service.ProjectMemberService projectMemberService;
    private final com.datn.workservice.service.WorkItemCompletionGate completionGate;
    private final com.datn.workservice.service.WorkflowEngineService workflowEngineService;
    private final com.datn.workservice.service.WorkItemCompletionService completionService;
    private final com.datn.workservice.notification.WorkItemNotifier workItemNotifier;
    private final org.springframework.context.ApplicationEventPublisher applicationEventPublisher;
    private final com.datn.workservice.realtime.WorkItemRealtimePublisher workItemRealtime;

    @Override
    @Transactional
    public WorkItemDetailResponse createWorkItem(UUID projectId, CreateWorkItemRequest request, UUID userId) {
        log.info("Creating WorkItem in project: {}, summary: {}", projectId, request.getSummary());

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));

        // Gán việc cho người khác ngay khi tạo cần quyền ISSUE_ASSIGN
        if (request.getAssigneeId() != null && !request.getAssigneeId().equals(userId)) {
            projectAccessService.assertProjectPermission(projectId, com.datn.workservice.enums.PermissionKey.ISSUE_ASSIGN);
            com.datn.workservice.service.AssignmentRules.requireAssignable(projectMemberService, projectId, request.getAssigneeId());
        }
        if (request.getSprintId() != null) {
            requireOpenSprint(projectId, request.getSprintId());
        }

        WorkItemType type = workItemTypeRepository.findById(request.getTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("WorkItemType not found with ID: " + request.getTypeId()));

        // Validate 3-level strict hierarchy
        strictHierarchyValidator.validateHierarchy(null, request.getTypeId(), request.getParentId(), projectId);

        // Tổng điểm các công việc con không được vượt điểm của công việc cha
        if (isSubtaskLevel(type.getHierarchyLevel()) && request.getParentId() != null) {
            storyPointBudgetValidator.validateChild(request.getParentId(), null, request.getStoryPoints());
        }

        // Công việc con luôn đi theo giai đoạn / Kho việc của công việc cha
        UUID sprintId = request.getSprintId();
        boolean inBacklog = Boolean.TRUE.equals(request.getInBacklog());
        if (type.getHierarchyLevel() != null && type.getHierarchyLevel() == StrictHierarchyValidator.LEVEL_SUBTASK
                && request.getParentId() != null) {
            WorkItem parent = workItemRepository.findById(request.getParentId()).orElse(null);
            if (parent != null) {
                sprintId = parent.getSprintId();
                inBacklog = parent.isInBacklog();
            }
        }

        // Resolve initial status
        UUID initialStatusId = resolveInitialStatus(projectId);

        // Generate Atomic Issue Code
        String code = atomicKeySequenceGenerator.generateNextCode(project.getKey());

        // Calculate initial LexoRank (append at end of sprint/backlog)
        String rank = calculateInitialRankForNewItem(projectId, sprintId);

        UUID reporterId = request.getReporterId() != null ? request.getReporterId() : userId;

        WorkItem workItem = WorkItem.builder()
                .projectId(projectId)
                .typeId(type.getId())
                .statusId(initialStatusId)
                .parentId(request.getParentId())
                .sprintId(sprintId)
                .inBacklog(sprintId == null && inBacklog)
                .code(code)
                .summary(request.getSummary())
                .description(request.getDescription())
                .priority(request.getPriority() != null ? request.getPriority() : WorkItemPriority.MEDIUM)
                .reporterId(reporterId)
                .assigneeId(request.getAssigneeId())
                .storyPoints(request.getStoryPoints())
                .originalEstimateSeconds(request.getOriginalEstimateSeconds() != null ? request.getOriginalEstimateSeconds() : 0L)
                .remainingEstimateSeconds(request.getRemainingEstimateSeconds() != null ? request.getRemainingEstimateSeconds() : 0L)
                .timeSpentSeconds(0L)
                .rank(rank)
                .componentId(request.getComponentId())
                .fixVersionId(request.getFixVersionId())
                .customFields(request.getCustomFields())
                .startDate(request.getStartDate())
                .dueDate(request.getDueDate())
                .version(0)
                .build();

        WorkItem saved = workItemRepository.save(workItem);

        // Save labels
        if (request.getLabelIds() != null && !request.getLabelIds().isEmpty()) {
            List<WorkItemLabelMap> labelMaps = request.getLabelIds().stream()
                    .map(labelId -> WorkItemLabelMap.builder()
                            .workItemId(saved.getId())
                            .labelId(labelId)
                            .build())
                    .toList();
            workItemLabelMapRepository.saveAll(labelMaps);
        }

        // Record initial creation changelog
        workItemAuditService.recordCustomEvent(
                saved.getId(),
                "SUMMARY",
                null,
                "Đã tạo công việc " + saved.getCode() + ": " + saved.getSummary(),
                userId
        );

        // A1: được giao ngay khi tạo
        workItemNotifier.created(saved, userId);

        return getWorkItemDetail(saved.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public WorkItemDetailResponse getWorkItemDetail(UUID itemId) {
        WorkItem item = workItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + itemId));

        return mapToDetailResponse(item);
    }

    @Override
    @Transactional(readOnly = true)
    public WorkItemDetailResponse getWorkItemByCode(String code) {
        WorkItem item = workItemRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with code: " + code));

        // Tra cứu theo mã không đi qua guard theo path -> kiểm tra quyền xem dự án tại đây
        projectAccessService.assertProjectPermission(item.getProjectId(), com.datn.workservice.enums.PermissionKey.PROJECT_VIEW);

        return mapToDetailResponse(item);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<WorkItemResponse> listWorkItems(UUID projectId, WorkItemFilterRequest filter, Pageable pageable) {
        if (filter == null) {
            filter = new WorkItemFilterRequest();
        }
        filter.setProjectId(projectId);

        Page<WorkItem> page = workItemRepository.findAll(WorkItemSpecification.withFilter(filter), pageable);

        List<WorkItemResponse> content = page.getContent().stream()
                .map(this::mapToSummaryResponse)
                .collect(Collectors.toList());

        return PageResponse.of(
                content,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isLast(),
                page.isFirst()
        );
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkItemResponse> listSubtasks(UUID parentId) {
        List<WorkItem> subtasks = workItemRepository.findByParentId(parentId);
        return subtasks.stream()
                .filter(item -> item.getDeletedAt() == null)
                .map(this::mapToSummaryResponse)
                .toList();
    }

    @Override
    @Transactional
    public WorkItemDetailResponse createSubtask(UUID parentId, com.datn.workservice.dto.request.CreateSubtaskRequest request, UUID userId) {
        WorkItem parent = workItemRepository.findById(parentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parent WorkItem not found with ID: " + parentId));

        if (parent.getDeletedAt() != null) {
            throw new BadRequestException("Cannot create subtask for deleted work item: " + parent.getCode());
        }

        UUID projectId = parent.getProjectId();

        // Find Subtask type in project strictly by Level -1
        List<WorkItemType> types = workItemTypeRepository.findByProjectId(projectId);
        WorkItemType subtaskType;
        if (request.getTypeId() != null) {
            subtaskType = types.stream()
                    .filter(t -> t.getId().equals(request.getTypeId()))
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException("Không tìm thấy loại công việc được chỉ định trong dự án"));
            if (subtaskType.getHierarchyLevel() == null || subtaskType.getHierarchyLevel() != StrictHierarchyValidator.LEVEL_SUBTASK) {
                throw new BadRequestException("Loại công việc được chọn không phải là Sub-task (Cấp bậc Level -1)");
            }
        } else {
            subtaskType = types.stream()
                    .filter(t -> t.getHierarchyLevel() != null && t.getHierarchyLevel() == StrictHierarchyValidator.LEVEL_SUBTASK)
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException("Dự án chưa có loại công việc nào thuộc cấp bậc Sub-task (Level -1)"));
        }

        CreateWorkItemRequest fullRequest = CreateWorkItemRequest.builder()
                .projectId(projectId)
                .typeId(subtaskType.getId())
                .parentId(parentId)
                .summary(request.getSummary())
                .description(request.getDescription())
                .priority(request.getPriority() != null ? request.getPriority() : WorkItemPriority.MEDIUM)
                .assigneeId(request.getAssigneeId())
                .originalEstimateSeconds(request.getOriginalEstimateSeconds())
                .dueDate(request.getDueDate())
                .sprintId(parent.getSprintId()) // inherit parent sprint
                .build();

        return createWorkItem(projectId, fullRequest, userId);
    }

    @Override
    @Transactional
    public WorkItemDetailResponse updateWorkItem(UUID itemId, UpdateWorkItemRequest request, UUID userId) {
        WorkItem item = workItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + itemId));

        if (item.getDeletedAt() != null) {
            throw new BadRequestException("Cannot update a deleted work item: " + item.getCode());
        }

        // Validate hierarchy if parentId or typeId changed
        UUID targetTypeId = request.getTypeId() != null ? request.getTypeId() : item.getTypeId();
        boolean clearParent = Boolean.TRUE.equals(request.getClearParent());
        UUID targetParentId = clearParent ? null
                : request.getParentId() != null ? request.getParentId() : item.getParentId();
        strictHierarchyValidator.validateHierarchy(itemId, targetTypeId, targetParentId, item.getProjectId());
        validateStoryPointBudget(item, request, targetTypeId, targetParentId);

        // Đổi giai đoạn qua API sửa công việc phải theo cùng luật với API giai đoạn
        if (request.getSprintId() != null && !request.getSprintId().equals(item.getSprintId())) {
            requireOpenSprint(item.getProjectId(), request.getSprintId());
            if (item.getSprintId() != null && sprintRepository.findById(item.getSprintId())
                    .map(s -> s.getState() == com.datn.workservice.enums.SprintState.CLOSED).orElse(false)) {
                throw new BadRequestException("Không thể chuyển công việc ra khỏi giai đoạn đã hoàn tất");
            }
        }

        // Snapshot old state for audit diffing
        WorkItem oldState = WorkItem.builder()
                .id(item.getId())
                .projectId(item.getProjectId())
                .typeId(item.getTypeId())
                .statusId(item.getStatusId())
                .parentId(item.getParentId())
                .sprintId(item.getSprintId())
                .code(item.getCode())
                .summary(item.getSummary())
                .description(item.getDescription())
                .priority(item.getPriority())
                .resolution(item.getResolution())
                .reporterId(item.getReporterId())
                .assigneeId(item.getAssigneeId())
                .storyPoints(item.getStoryPoints())
                .originalEstimateSeconds(item.getOriginalEstimateSeconds())
                .remainingEstimateSeconds(item.getRemainingEstimateSeconds())
                .timeSpentSeconds(item.getTimeSpentSeconds())
                .rank(item.getRank())
                .componentId(item.getComponentId())
                .fixVersionId(item.getFixVersionId())
                .startDate(item.getStartDate())
                .dueDate(item.getDueDate())
                .resolvedAt(item.getResolvedAt())
                .build();

        if (request.getSummary() != null && !request.getSummary().isBlank()) {
            item.setSummary(request.getSummary());
        }
        if (request.getDescription() != null) {
            item.setDescription(request.getDescription());
        }
        // Đẩy tiêu đề / mô tả sang GitHub Issue đã liên kết (listener sau commit); chỉ gửi trường thực sự đổi
        String changedSummary = java.util.Objects.equals(oldState.getSummary(), item.getSummary()) ? null : item.getSummary();
        String changedDescription = java.util.Objects.equals(oldState.getDescription(), item.getDescription())
                ? null : (item.getDescription() != null ? item.getDescription() : "");
        if (changedSummary != null || changedDescription != null) {
            applicationEventPublisher.publishEvent(new com.datn.workservice.event.WorkItemContentChangedEvent(
                    item.getId(), changedSummary, changedDescription, userId));
        }
        if (request.getTypeId() != null) {
            item.setTypeId(request.getTypeId());
        }
        if (request.getPriority() != null) {
            item.setPriority(request.getPriority());
        }
        if (request.getAssigneeId() != null && !request.getAssigneeId().equals(item.getAssigneeId())) {
            // Đổi người thực hiện cần quyền ISSUE_ASSIGN (tách khỏi ISSUE_EDIT giống Jira "Assign Issues")
            projectAccessService.assertProjectPermission(item.getProjectId(), com.datn.workservice.enums.PermissionKey.ISSUE_ASSIGN);
            com.datn.workservice.service.AssignmentRules.requireAssignable(projectMemberService, item.getProjectId(), request.getAssigneeId());
            UUID previousAssignee = item.getAssigneeId();
            item.setAssigneeId(request.getAssigneeId());
            applicationEventPublisher.publishEvent(new com.datn.workservice.event.WorkItemAssigneeChangedEvent(
                    item.getId(), previousAssignee, request.getAssigneeId(), userId));
        }
        if (clearParent) {
            item.setParentId(null);
        } else if (request.getParentId() != null) {
            item.setParentId(request.getParentId());
        }
        if (request.getSprintId() != null) {
            item.setSprintId(request.getSprintId());
        }
        boolean backlogChanged = request.getInBacklog() != null && item.getSprintId() == null
                && request.getInBacklog() != item.isInBacklog();
        if (backlogChanged) {
            item.setInBacklog(request.getInBacklog());
        }
        if (request.getStoryPoints() != null) {
            item.setStoryPoints(request.getStoryPoints());
        }
        if (request.getOriginalEstimateSeconds() != null) {
            item.setOriginalEstimateSeconds(request.getOriginalEstimateSeconds());
        }
        if (request.getRemainingEstimateSeconds() != null) {
            item.setRemainingEstimateSeconds(request.getRemainingEstimateSeconds());
        }
        if (request.getTimeSpentSeconds() != null) {
            item.setTimeSpentSeconds(request.getTimeSpentSeconds());
        }
        if (request.getComponentId() != null) {
            item.setComponentId(request.getComponentId());
        }
        if (request.getFixVersionId() != null) {
            item.setFixVersionId(request.getFixVersionId());
        }
        if (request.getStartDate() != null) {
            item.setStartDate(request.getStartDate());
        }
        if (request.getDueDate() != null) {
            item.setDueDate(request.getDueDate());
        }
        if (request.getResolution() != null) {
            item.setResolution(request.getResolution());
            if (item.getResolvedAt() == null) {
                item.setResolvedAt(LocalDateTime.now());
            }
        }
        if (request.getCustomFields() != null) {
            item.setCustomFields(request.getCustomFields());
        }

        WorkItem saved = workItemRepository.save(item);

        // Cascading Sprint: When parent sprint changes, cascade sprintId to all subtasks
        if (backlogChanged || !Objects.equals(saved.getSprintId(), oldState.getSprintId())) {
            List<WorkItem> subtasks = workItemRepository.findByParentId(saved.getId());
            for (WorkItem subtask : subtasks) {
                if (subtask.getDeletedAt() == null && (!Objects.equals(subtask.getSprintId(), saved.getSprintId())
                        || subtask.isInBacklog() != saved.isInBacklog())) {
                    subtask.setSprintId(saved.getSprintId());
                    subtask.setInBacklog(saved.isInBacklog());
                    workItemRepository.save(subtask);
                    log.info("Cascaded sprint '{}' to subtask '{}' from parent '{}'",
                            saved.getSprintId(), subtask.getCode(), saved.getCode());
                }
            }
        }

        // Record diff in audit trail
        workItemAuditService.recordDiff(oldState, saved, userId);

        // Update labels if specified
        List<Map<String, Object>> extraChanges = new ArrayList<>();
        if (request.getLabelIds() != null) {
            List<UUID> oldLabelIds = workItemLabelMapRepository.findByWorkItemId(itemId).stream()
                    .map(WorkItemLabelMap::getLabelId).toList();
            if (!new HashSet<>(oldLabelIds).equals(new HashSet<>(request.getLabelIds()))) {
                String oldNames = joinLabelNames(oldLabelIds);
                String newNames = joinLabelNames(request.getLabelIds());
                workItemAuditService.recordCustomEvent(saved.getId(), "LABELS", oldNames, newNames, userId);
                extraChanges.add(com.datn.workservice.notification.WorkItemNotifier.change("LABELS", oldNames, newNames));
            }
            workItemLabelMapRepository.deleteByWorkItemId(itemId);
            if (!request.getLabelIds().isEmpty()) {
                List<WorkItemLabelMap> labelMaps = request.getLabelIds().stream()
                        .map(labelId -> WorkItemLabelMap.builder()
                                .workItemId(saved.getId())
                                .labelId(labelId)
                                .build())
                        .toList();
                workItemLabelMapRepository.saveAll(labelMaps);
            }
        }

        // A1/A2, A4, A5, A10, A11 (người khác sửa việc của Assignee), A12 (Assignee tự sửa -> Quản lý)
        workItemNotifier.updated(oldState, saved, userId, extraChanges);
        workItemRealtime.taskChanged(saved.getId(), userId);

        return getWorkItemDetail(saved.getId());
    }

    private static boolean isSubtaskLevel(Integer hierarchyLevel) {
        return hierarchyLevel != null && hierarchyLevel == StrictHierarchyValidator.LEVEL_SUBTASK;
    }

    /**
     * Điểm ước lượng của công việc cha là ngân sách chia cho các công việc con. Chỉ kiểm tra khi
     * điểm, công việc cha hoặc loại công việc thực sự đổi để không chặn các lần sửa khác trên dữ liệu cũ.
     */
    private void validateStoryPointBudget(WorkItem item, UpdateWorkItemRequest request, UUID targetTypeId, UUID targetParentId) {
        BigDecimal newPoints = request.getStoryPoints() != null ? request.getStoryPoints() : item.getStoryPoints();
        boolean pointsChanged = request.getStoryPoints() != null
                && (item.getStoryPoints() == null || request.getStoryPoints().compareTo(item.getStoryPoints()) != 0);
        boolean parentChanged = !Objects.equals(targetParentId, item.getParentId());
        boolean typeChanged = !targetTypeId.equals(item.getTypeId());
        if (!pointsChanged && !parentChanged && !typeChanged) {
            return;
        }

        Integer level = workItemTypeRepository.findById(targetTypeId).map(WorkItemType::getHierarchyLevel).orElse(null);
        if (isSubtaskLevel(level)) {
            // Công việc con: điểm mới cộng các con còn lại phải <= điểm của cha (cha mới nếu đang chuyển cha)
            if (targetParentId != null) {
                storyPointBudgetValidator.validateChild(targetParentId, item.getId(), newPoints);
            }
        } else if (level != null && level == StrictHierarchyValidator.LEVEL_STANDARD && pointsChanged) {
            // Công việc cha: không được hạ điểm xuống thấp hơn tổng điểm các con
            storyPointBudgetValidator.validateParent(item.getId(), newPoints);
        }
    }

    private String joinLabelNames(Collection<UUID> labelIds) {
        if (labelIds == null || labelIds.isEmpty()) return null;
        return labelRepository.findAllById(labelIds).stream()
                .map(Label::getName).sorted().collect(Collectors.joining(", "));
    }

    @Override
    @Transactional
    public WorkItemDetailResponse changeAssignee(UUID itemId, UUID assigneeId, UUID userId) {
        WorkItem item = workItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + itemId));
        if (item.getDeletedAt() != null) {
            throw new BadRequestException("Công việc đã bị xóa");
        }

        UUID newAssignee = assigneeId == null ? null : projectMemberService.canonicalUserId(assigneeId);
        UUID oldAssignee = item.getAssigneeId();
        // Thành viên được tự nhận việc đang trống hoặc tự bỏ việc của mình; giao cho người khác cần ISSUE_ASSIGN
        boolean selfClaim = oldAssignee == null && newAssignee != null && newAssignee.equals(userId);
        boolean selfRelease = newAssignee == null && oldAssignee != null && oldAssignee.equals(userId);
        projectAccessService.assertProjectPermission(item.getProjectId(), selfClaim || selfRelease
                ? com.datn.workservice.enums.PermissionKey.ISSUE_TRANSITION
                : com.datn.workservice.enums.PermissionKey.ISSUE_ASSIGN);
        if (newAssignee != null) {
            com.datn.workservice.service.AssignmentRules.requireAssignable(projectMemberService, item.getProjectId(), newAssignee);
        }

        if (Objects.equals(oldAssignee, newAssignee)) {
            return getWorkItemDetail(itemId);
        }

        item.setAssigneeId(newAssignee);
        workItemRepository.save(item);
        // BR-W02: giao / hủy giao đều phải để lại dấu vết
        workItemAuditService.recordAssigneeChange(itemId, oldAssignee, newAssignee, userId);
        workItemNotifier.assigneeChanged(item, oldAssignee, newAssignee, userId);
        // GitHub Issue đã liên kết đổi assignee theo (listener chạy sau commit)
        applicationEventPublisher.publishEvent(new com.datn.workservice.event.WorkItemAssigneeChangedEvent(
                itemId, oldAssignee, newAssignee, userId));
        workItemRealtime.taskChanged(itemId, userId);
        log.info("WorkItem '{}': người thực hiện {} -> {} (bởi {})", item.getCode(), oldAssignee, newAssignee, userId);

        return getWorkItemDetail(itemId);
    }

    @Override
    @Transactional
    public void updateRank(UUID itemId, String newRank, UUID userId) {
        WorkItem item = workItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + itemId));

        if (newRank == null || newRank.isBlank()) {
            throw new BadRequestException("New rank cannot be empty");
        }

        item.setRank(newRank);
        workItemRepository.save(item);
    }

    @Override
    @Transactional
    public void deleteWorkItem(UUID itemId, UUID userId) {
        WorkItem item = workItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + itemId));

        if (item.getDeletedAt() != null) {
            throw new BadRequestException("Công việc đã bị xóa");
        }
        if (workItemRepository.existsByParentIdAndDeletedAtIsNull(itemId)) {
            throw new BadRequestException("Công việc này còn công việc con. Hãy xóa hoặc chuyển các công việc con trước.");
        }

        // Soft delete
        item.setDeletedAt(LocalDateTime.now());
        workItemRepository.save(item);
        // A6, và B2 cho các việc nó đang chặn
        workItemNotifier.deleted(item, userId);

        try {
            contributionReportService.handleWorkItemDeleted(item, userId);
        } catch (Exception e) {
            log.warn("Không thể ghi sổ hủy điểm khi xóa WorkItem '{}': {}", item.getCode(), e.getMessage());
        }
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    /** Giai đoạn nhận việc phải thuộc đúng dự án và chưa hoàn tất. */
    private void requireOpenSprint(UUID projectId, UUID sprintId) {
        var sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giai đoạn: " + sprintId));
        if (!projectId.equals(sprint.getProjectId())) {
            throw new BadRequestException("Giai đoạn không thuộc dự án này");
        }
        if (sprint.getState() == com.datn.workservice.enums.SprintState.CLOSED) {
            throw new BadRequestException("Không thể thêm công việc vào giai đoạn đã hoàn tất");
        }
    }

    private UUID resolveInitialStatus(UUID projectId) {
        if (projectId != null) {
            List<Status> projectStatuses = statusRepository.findByProjectId(projectId);
            Optional<Status> projectTodo = projectStatuses.stream()
                    .filter(s -> s.getCategory() == StatusCategory.TODO)
                    .findFirst();
            if (projectTodo.isPresent()) {
                return projectTodo.get().getId();
            }
            if (!projectStatuses.isEmpty()) {
                return projectStatuses.get(0).getId();
            }
        }
        List<Status> todoStatuses = statusRepository.findByCategory(StatusCategory.TODO);
        if (!todoStatuses.isEmpty()) {
            return todoStatuses.get(0).getId();
        }
        List<Status> all = statusRepository.findAll();
        if (!all.isEmpty()) {
            return all.get(0).getId();
        }
        throw new BadRequestException("No statuses defined in system");
    }

    private String calculateInitialRankForNewItem(UUID projectId, UUID sprintId) {
        List<WorkItem> items = sprintId != null
                ? workItemRepository.findBySprintIdOrderByRankAsc(sprintId)
                : workItemRepository.findActiveByProjectIdOrderByRankAsc(projectId);

        if (items.isEmpty()) {
            return lexoRankService.calculateInitialRank();
        }

        String lastRank = items.get(items.size() - 1).getRank();
        return lexoRankService.calculateAfter(lastRank);
    }

    private WorkItemResponse mapToSummaryResponse(WorkItem item) {
        WorkItemType type = workItemTypeRepository.findById(item.getTypeId()).orElse(null);
        Status status = statusRepository.findById(item.getStatusId()).orElse(null);
        Project project = projectRepository.findById(item.getProjectId()).orElse(null);

        String sprintName = null;
        com.datn.workservice.enums.SprintState sprintState = null;
        LocalDateTime sprintStartDate = null;
        if (item.getSprintId() != null) {
            Sprint itemSprint = sprintRepository.findById(item.getSprintId()).orElse(null);
            if (itemSprint != null) {
                sprintName = itemSprint.getName();
                sprintState = itemSprint.getState();
                sprintStartDate = itemSprint.getStartDate();
            }
        }

        String componentName = null;
        if (item.getComponentId() != null) {
            componentName = componentRepository.findById(item.getComponentId()).map(Component::getName).orElse(null);
        }

        String fixVersionName = null;
        if (item.getFixVersionId() != null) {
            fixVersionName = versionRepository.findById(item.getFixVersionId()).map(Version::getName).orElse(null);
        }

        String parentCode = null;
        String parentSummary = null;
        String parentTypeCode = null;
        String grandParentCode = null;
        String grandParentSummary = null;
        String grandParentTypeCode = null;
        if (item.getParentId() != null) {
            WorkItem parent = workItemRepository.findById(item.getParentId()).orElse(null);
            if (parent != null) {
                parentCode = parent.getCode();
                parentSummary = parent.getSummary();
                parentTypeCode = workItemTypeRepository.findById(parent.getTypeId())
                        .map(WorkItemType::getCode).orElse(null);
                if (parent.getParentId() != null) {
                    WorkItem grand = workItemRepository.findById(parent.getParentId()).orElse(null);
                    if (grand != null) {
                        grandParentCode = grand.getCode();
                        grandParentSummary = grand.getSummary();
                        grandParentTypeCode = workItemTypeRepository.findById(grand.getTypeId())
                                .map(WorkItemType::getCode).orElse(null);
                    }
                }
            }
        }

        // Subtask counts & Roll-up
        List<WorkItem> subtasks = workItemRepository.findByParentId(item.getId());
        int subtaskCount = 0;
        int subtaskDoneCount = 0;
        long totalTimeSpent = item.getTimeSpentSeconds() != null ? item.getTimeSpentSeconds() : 0L;
        long totalRemaining = item.getRemainingEstimateSeconds() != null ? item.getRemainingEstimateSeconds() : 0L;
        boolean hasTimelineConflict = false;
        String timelineConflictMessage = null;

        for (WorkItem sub : subtasks) {
            if (sub.getDeletedAt() != null) continue;
            subtaskCount++;
            Status subStatus = statusRepository.findById(sub.getStatusId()).orElse(null);
            if (subStatus != null && subStatus.getCategory() == StatusCategory.DONE) {
                subtaskDoneCount++;
            }
            if (sub.getTimeSpentSeconds() != null) {
                totalTimeSpent += sub.getTimeSpentSeconds();
            }
            if (sub.getRemainingEstimateSeconds() != null) {
                totalRemaining += sub.getRemainingEstimateSeconds();
            }
            if (sub.getDueDate() != null && item.getDueDate() != null && sub.getDueDate().isAfter(item.getDueDate())) {
                hasTimelineConflict = true;
                timelineConflictMessage = "Có nhiệm vụ con có hạn chót (" + sub.getDueDate() + ") trễ hơn hạn chót của công việc này (" + item.getDueDate() + ")";
            }
        }

        if (item.getParentId() != null && item.getDueDate() != null) {
            WorkItem parent = workItemRepository.findById(item.getParentId()).orElse(null);
            if (parent != null && parent.getDueDate() != null && item.getDueDate().isAfter(parent.getDueDate())) {
                hasTimelineConflict = true;
                timelineConflictMessage = "Hạn chót (" + item.getDueDate() + ") vượt quá hạn chót của công việc Cha (" + parent.getDueDate() + ")";
            }
        }

        // Links: Blocked & Dependency Conflict
        boolean isBlocked = false;
        boolean hasDependencyConflict = false;
        List<WorkItemLink> incomingBlocks = workItemLinkRepository.findByTargetItemIdAndLinkType(item.getId(), LinkType.BLOCKS);
        if (incomingBlocks != null && !incomingBlocks.isEmpty()) {
            for (WorkItemLink link : incomingBlocks) {
                WorkItem blocker = workItemRepository.findById(link.getSourceItemId()).orElse(null);
                if (blocker != null && blocker.getDeletedAt() == null) {
                    Status blockerStatus = statusRepository.findById(blocker.getStatusId()).orElse(null);
                    if (blockerStatus == null || blockerStatus.getCategory() != StatusCategory.DONE) {
                        isBlocked = true;
                    }
                    if (blocker.getDueDate() != null) {
                        if (item.getStartDate() != null && blocker.getDueDate().isAfter(item.getStartDate())) {
                            hasDependencyConflict = true;
                        } else if (item.getDueDate() != null && blocker.getDueDate().isAfter(item.getDueDate())) {
                            hasDependencyConflict = true;
                        }
                    }
                }
            }
        }

        // Labels
        List<String> labelNames = Collections.emptyList();
        List<WorkItemLabelMap> labelMaps = workItemLabelMapRepository.findByWorkItemId(item.getId());
        if (!labelMaps.isEmpty()) {
            List<UUID> labelIds = labelMaps.stream().map(WorkItemLabelMap::getLabelId).toList();
            labelNames = labelRepository.findAllById(labelIds).stream().map(Label::getName).toList();
        }

        return WorkItemResponse.builder()
                .id(item.getId())
                .projectId(item.getProjectId())
                .projectKey(project != null ? project.getKey() : null)
                .typeId(item.getTypeId())
                .typeName(type != null ? type.getName() : null)
                .typeCode(type != null ? type.getCode() : null)
                .typeColor(type != null ? type.getColorHex() : null)
                .typeIcon(type != null ? type.getIconName() : null)
                .hierarchyLevel(type != null ? type.getHierarchyLevel() : 0)
                .isSubtask(type != null ? type.getIsSubtask() : false)
                .statusId(item.getStatusId())
                .statusName(status != null ? status.getName() : null)
                .statusCategory(status != null ? status.getCategory() : null)
                .statusColorHex(status != null ? status.getColorHex() : null)
                .parentId(item.getParentId())
                .parentCode(parentCode)
                .parentSummary(parentSummary)
                .parentTypeCode(parentTypeCode)
                .grandParentCode(grandParentCode)
                .grandParentSummary(grandParentSummary)
                .grandParentTypeCode(grandParentTypeCode)
                .sprintId(item.getSprintId())
                .inBacklog(item.isInBacklog())
                .sprintName(sprintName)
                .sprintState(sprintState)
                .sprintStartDate(sprintStartDate)
                .code(item.getCode())
                .summary(item.getSummary())
                .priority(item.getPriority())
                .resolution(item.getResolution())
                .reporterId(item.getReporterId())
                .assigneeId(item.getAssigneeId())
                .storyPoints(item.getStoryPoints())
                .originalEstimateSeconds(item.getOriginalEstimateSeconds())
                .remainingEstimateSeconds(item.getRemainingEstimateSeconds())
                .timeSpentSeconds(item.getTimeSpentSeconds())
                .rank(item.getRank())
                .componentId(item.getComponentId())
                .componentName(componentName)
                .fixVersionId(item.getFixVersionId())
                .fixVersionName(fixVersionName)
                .startDate(item.getStartDate())
                .dueDate(item.getDueDate())
                .resolvedAt(item.getResolvedAt())
                .subtaskCount(subtaskCount)
                .subtaskDoneCount(subtaskDoneCount)
                .totalTimeSpentSeconds(totalTimeSpent)
                .totalRemainingEstimateSeconds(totalRemaining)
                .hasTimelineConflict(hasTimelineConflict)
                .timelineConflictMessage(timelineConflictMessage)
                .isBlocked(isBlocked)
                .hasDependencyConflict(hasDependencyConflict)
                .labels(labelNames)
                .completionPending(completionGate.findPending(item.getId()).isPresent())
                .version(item.getVersion())
                .createdAt(item.getCreatedAt())
                .updatedAt(item.getUpdatedAt())
                .build();
    }

    private WorkItemDetailResponse mapToDetailResponse(WorkItem item) {
        WorkItemResponse summary = mapToSummaryResponse(item);

        WorkItemResponse parentDto = null;
        if (item.getParentId() != null) {
            WorkItem parent = workItemRepository.findById(item.getParentId()).orElse(null);
            if (parent != null) {
                parentDto = mapToSummaryResponse(parent);
            }
        }

        List<WorkItemResponse> subtasks = Collections.emptyList();
        List<WorkItemResponse> childStories = Collections.emptyList();
        List<WorkItemResponse> descendants = new ArrayList<>();

        // Blocking work items list & dependency conflict message
        List<WorkItemResponse> blockingWorkItems = new ArrayList<>();
        String dependencyConflictMessage = null;
        List<WorkItemLink> incomingBlocks = workItemLinkRepository.findByTargetItemIdAndLinkType(item.getId(), LinkType.BLOCKS);
        if (incomingBlocks != null && !incomingBlocks.isEmpty()) {
            for (WorkItemLink link : incomingBlocks) {
                WorkItem blocker = workItemRepository.findById(link.getSourceItemId()).orElse(null);
                if (blocker != null && blocker.getDeletedAt() == null) {
                    Status blockerStatus = statusRepository.findById(blocker.getStatusId()).orElse(null);
                    if (blockerStatus == null || blockerStatus.getCategory() != StatusCategory.DONE) {
                        blockingWorkItems.add(mapToSummaryResponse(blocker));
                    }
                    if (blocker.getDueDate() != null) {
                        if (item.getStartDate() != null && blocker.getDueDate().isAfter(item.getStartDate())) {
                            dependencyConflictMessage = "Xung đột phụ thuộc: Blocker " + blocker.getCode() + " kết thúc (" + blocker.getDueDate() + ") sau ngày bắt đầu dự kiến (" + item.getStartDate() + ")";
                        } else if (item.getDueDate() != null && blocker.getDueDate().isAfter(item.getDueDate())) {
                            dependencyConflictMessage = "Xung đột phụ thuộc: Blocker " + blocker.getCode() + " kết thúc (" + blocker.getDueDate() + ") sau hạn chót (" + item.getDueDate() + ")";
                        }
                    }
                }
            }
        }

        // Epic child stories & Story Points roll-up
        BigDecimal totalStoryPoints = null;
        BigDecimal doneStoryPoints = null;
        if (summary.getHierarchyLevel() != null && summary.getHierarchyLevel() == 1) {
            List<WorkItem> children = workItemRepository.findByParentId(item.getId());
            childStories = new ArrayList<>();
            BigDecimal totalSp = item.getStoryPoints() != null ? item.getStoryPoints() : BigDecimal.ZERO;
            BigDecimal doneSp = BigDecimal.ZERO;
            for (WorkItem child : children) {
                if (child.getDeletedAt() != null) continue;
                WorkItemResponse childResp = mapToSummaryResponse(child);
                childStories.add(childResp);
                descendants.add(childResp);
                if (child.getStoryPoints() != null) {
                    totalSp = totalSp.add(child.getStoryPoints());
                    if (childResp.getStatusCategory() == StatusCategory.DONE) {
                        doneSp = doneSp.add(child.getStoryPoints());
                    }
                }
                // Recursively collect grandchild subtasks under this child Story
                List<WorkItem> grandChildren = workItemRepository.findByParentId(child.getId());
                if (grandChildren != null) {
                    for (WorkItem gc : grandChildren) {
                        if (gc.getDeletedAt() != null) continue;
                        descendants.add(mapToSummaryResponse(gc));
                    }
                }
            }
            totalStoryPoints = totalSp;
            doneStoryPoints = doneSp;
        } else if (summary.getHierarchyLevel() != null && summary.getHierarchyLevel() == 0) {
            subtasks = listSubtasks(item.getId());
            descendants.addAll(subtasks);
        }

        // Available transitions strictly for this item's project workflow
        Optional<Workflow> projectWorkflow = workflowRepository.findByProjectIdAndIsDefaultTrue(item.getProjectId());
        if (projectWorkflow.isEmpty()) {
            List<Workflow> list = workflowRepository.findByProjectId(item.getProjectId());
            if (!list.isEmpty()) {
                projectWorkflow = Optional.of(list.get(0));
            }
        }

        List<WorkflowTransition> transitions = projectWorkflow.isPresent()
                ? workflowTransitionRepository.findByWorkflowId(projectWorkflow.get().getId()).stream()
                    .filter(t -> t.getFromStatusId() == null || t.getFromStatusId().equals(item.getStatusId()))
                    .toList()
                : Collections.emptyList();

        // BR-W03: người không phải Admin dự án chuyển vào nhóm DONE chỉ gửi yêu cầu "Tạm hoàn thành"
        boolean currentlyDone = summary.getStatusCategory() == StatusCategory.DONE;
        boolean canConfirm = com.datn.workservice.security.SecurityUtils.getCurrentUserIdOptional()
                .map(uid -> completionGate.canConfirmCompletion(item.getProjectId(), uid))
                .orElse(false);

        String statusLockReason = com.datn.workservice.security.SecurityUtils.getCurrentUserIdOptional()
                .map(uid -> workflowEngineService.statusLockReason(item.getId(), uid))
                .orElse(null);

        List<AvailableTransitionResponse> availableTransitions = statusLockReason != null ? List.of() : transitions.stream()
                .map(t -> {
                    Status toStatus = statusRepository.findById(t.getToStatusId()).orElse(null);
                    boolean toDone = toStatus != null && toStatus.getCategory() == StatusCategory.DONE;
                    return AvailableTransitionResponse.builder()
                            .transitionId(t.getId())
                            .name(t.getName())
                            .toStatusId(t.getToStatusId())
                            .toStatusName(toStatus != null ? toStatus.getName() : null)
                            .toStatusCategory(toStatus != null ? toStatus.getCategory() : null)
                            .toStatusColorHex(toStatus != null ? toStatus.getColorHex() : null)
                            .requiresApproval(toDone && !currentlyDone && !canConfirm)
                            .build();
                })
                .collect(Collectors.toList());

        List<com.datn.workservice.dto.github.WorkItemGitHubLinkDto> githubLinks = Collections.emptyList();
        if (workItemGitHubLinkRepository != null) {
            githubLinks = workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())
                    .stream()
                    .map(l -> com.datn.workservice.dto.github.WorkItemGitHubLinkDto.builder()
                            .id(l.getId())
                            .linkType(l.getLinkType())
                            .githubNumber(l.getGithubNumber())
                            .title(l.getTitle())
                            .url(l.getUrl())
                            .status(l.getStatus())
                            .authorName(l.getAuthorName())
                            .authorAvatarUrl(l.getAuthorAvatarUrl())
                            .build())
                    .collect(Collectors.toList());
        }
        com.datn.workservice.dto.response.CompletionRequestResponse pendingCompletion =
                completionService.getPending(item.getId()).orElse(null);

        return WorkItemDetailResponse.builder()
                .id(summary.getId())
                .projectId(summary.getProjectId())
                .projectKey(summary.getProjectKey())
                .typeId(summary.getTypeId())
                .typeName(summary.getTypeName())
                .typeCode(summary.getTypeCode())
                .typeColor(summary.getTypeColor())
                .typeIcon(summary.getTypeIcon())
                .hierarchyLevel(summary.getHierarchyLevel())
                .isSubtask(summary.getIsSubtask())
                .statusId(summary.getStatusId())
                .statusName(summary.getStatusName())
                .statusCategory(summary.getStatusCategory())
                .statusColorHex(summary.getStatusColorHex())
                .code(summary.getCode())
                .summary(summary.getSummary())
                .description(item.getDescription())
                .priority(summary.getPriority())
                .resolution(summary.getResolution())
                .parentId(summary.getParentId())
                .parent(parentDto)
                .subtasks(subtasks)
                .childStories(childStories)
                .descendants(descendants)
                .sprintId(summary.getSprintId())
                .inBacklog(summary.isInBacklog())
                .sprintName(summary.getSprintName())
                .sprintState(summary.getSprintState())
                .sprintStartDate(summary.getSprintStartDate())
                .reporterId(summary.getReporterId())
                .assigneeId(summary.getAssigneeId())
                .storyPoints(summary.getStoryPoints())
                .originalEstimateSeconds(summary.getOriginalEstimateSeconds())
                .remainingEstimateSeconds(summary.getRemainingEstimateSeconds())
                .timeSpentSeconds(summary.getTimeSpentSeconds())
                .totalTimeSpentSeconds(summary.getTotalTimeSpentSeconds())
                .totalRemainingEstimateSeconds(summary.getTotalRemainingEstimateSeconds())
                .totalStoryPoints(totalStoryPoints)
                .doneStoryPoints(doneStoryPoints)
                .rank(summary.getRank())
                .componentId(summary.getComponentId())
                .componentName(summary.getComponentName())
                .fixVersionId(summary.getFixVersionId())
                .fixVersionName(summary.getFixVersionName())
                .customFields(item.getCustomFields())
                .availableTransitions(availableTransitions)
                .statusLockReason(statusLockReason)
                .completionPending(pendingCompletion != null)
                .completionRequest(pendingCompletion)
                .canConfirmCompletion(canConfirm)
                .startDate(summary.getStartDate())
                .dueDate(summary.getDueDate())
                .resolvedAt(summary.getResolvedAt())
                .hasTimelineConflict(summary.getHasTimelineConflict())
                .timelineConflictMessage(summary.getTimelineConflictMessage())
                .isBlocked(summary.getIsBlocked())
                .blockingWorkItems(blockingWorkItems)
                .hasDependencyConflict(summary.getHasDependencyConflict())
                .dependencyConflictMessage(dependencyConflictMessage)
                .labels(summary.getLabels())
                .version(summary.getVersion())
                .createdAt(summary.getCreatedAt())
                .updatedAt(summary.getUpdatedAt())
                .githubLinks(githubLinks)
                .build();
    }
}
