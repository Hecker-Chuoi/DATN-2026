package com.datn.workservice.notification;

import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.Status;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.entity.WorkItemComment;
import com.datn.workservice.entity.WorkItemCompletionRequest;
import com.datn.workservice.entity.WorkItemLink;
import com.datn.workservice.enums.LinkType;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.SprintRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemLinkRepository;
import com.datn.workservice.repository.WorkItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import static com.datn.common.notification.NotificationType.*;
import static com.datn.common.notification.RecipientReason.*;

/**
 * Quyết định gửi thông báo gì, cho ai, khi công việc thay đổi: nhóm A (công việc), B (phụ thuộc),
 * C (xác nhận hoàn thành), D (bình luận) trong docs/services/notification/1_DANH_MUC_LOAI_THONG_BAO.md.
 *
 * Mọi phương thức "an toàn": lỗi được NotificationEventPublisher bắt và ghi log, không làm hỏng nghiệp vụ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WorkItemNotifier {

    private final NotificationEventPublisher publisher;
    private final ProjectRepository projectRepository;
    private final WorkItemRepository workItemRepository;
    private final WorkItemLinkRepository workItemLinkRepository;
    private final StatusRepository statusRepository;
    private final SprintRepository sprintRepository;

    // ─────────────────────── A. Công việc ───────────────────────

    /** A1 cho người mới, A2 cho người cũ; A12 cho Quản lý nếu chính người thực hiện cũ tự giao lại. */
    public void assigneeChanged(WorkItem item, UUID oldAssignee, UUID newAssignee, UUID actorId) {
        if (Objects.equals(oldAssignee, newAssignee)) return;
        notifyAssignees(item, oldAssignee, newAssignee, actorId);
        if (actorId != null && actorId.equals(oldAssignee)) {
            List<Map<String, Object>> changes = List.of(change("ASSIGNEE", oldAssignee, newAssignee));
            assigneeActivity(item, actorId, "UPDATED", changes, Map.of(), Set.of());
        }
    }

    private void notifyAssignees(WorkItem item, UUID oldAssignee, UUID newAssignee, UUID actorId) {
        Project project = project(item);
        if (newAssignee != null) {
            publisher.event(TASK_ASSIGNED, project).item(item).actor(actorId)
                    .to(newAssignee, NEW_ASSIGNEE)
                    .data("priority", item.getPriority())
                    .data("dueDate", item.getDueDate())
                    .publish();
        }
        if (oldAssignee != null) {
            publisher.event(TASK_UNASSIGNED, project).item(item).actor(actorId)
                    .to(oldAssignee, PREVIOUS_ASSIGNEE)
                    .data("newAssigneeId", newAssignee)
                    .publish();
        }
    }

    /** Công việc / công việc con mới có sẵn người thực hiện. */
    public void created(WorkItem item, UUID actorId) {
        assigneeChanged(item, null, item.getAssigneeId(), actorId);
    }

    /**
     * Sau updateWorkItem: đổi người thực hiện (A1/A2), nâng ưu tiên (A4), đổi hạn chót (A5), đổi giai đoạn (A10).
     * Đã đổi người thực hiện thì chỉ gửi A1/A2 (A1 đã kèm ưu tiên và hạn chót).
     */
    public void updated(WorkItem before, WorkItem after, UUID actorId) {
        updated(before, after, actorId, List.of());
    }

    /**
     * Như {@link #updated(WorkItem, WorkItem, UUID)}, kèm các thay đổi không nằm trên entity (VD nhãn),
     * dạng {field, from, to}. Thêm:
     * <ul>
     *   <li>A12 cho Quản lý khi chính người thực hiện (trước hoặc sau thay đổi) cập nhật công việc;</li>
     *   <li>A11 cho người thực hiện khi người khác sửa tiêu đề, mô tả, nhãn, hạ ưu tiên, điểm, ngày bắt đầu.</li>
     * </ul>
     */
    public void updated(WorkItem before, WorkItem after, UUID actorId, List<Map<String, Object>> extraChanges) {
        List<Map<String, Object>> changes = new ArrayList<>(diff(before, after));
        if (extraChanges != null) changes.addAll(extraChanges);

        boolean actorIsAssignee = actorId != null
                && (actorId.equals(before.getAssigneeId()) || actorId.equals(after.getAssigneeId()));
        if (actorIsAssignee && !changes.isEmpty()) {
            assigneeActivity(after, actorId, "UPDATED", changes, Map.of(), Set.of());
        }

        if (!Objects.equals(before.getAssigneeId(), after.getAssigneeId())) {
            notifyAssignees(after, before.getAssigneeId(), after.getAssigneeId(), actorId);
            return;
        }
        UUID assignee = after.getAssigneeId();
        if (assignee == null) return;
        Project project = project(after);

        // A11: các trường không có loại thông báo riêng (A4 chỉ khi nâng ưu tiên, A5 hạn chót, A10 chu kỳ)
        boolean raised = priorityRaised(before.getPriority(), after.getPriority());
        List<Map<String, Object>> generic = changes.stream()
                .filter(c -> A11_FIELDS.contains(String.valueOf(c.get("field"))))
                .filter(c -> !(raised && "PRIORITY".equals(c.get("field"))))
                .toList();
        if (!generic.isEmpty()) {
            publisher.event(TASK_UPDATED, project).item(after).actor(actorId)
                    .to(assignee, ASSIGNEE)
                    .data("fields", generic.stream().map(c -> c.get("field")).toList())
                    .data("changes", generic)
                    .publish();
        }

        if (priorityRaised(before.getPriority(), after.getPriority())) {
            publisher.event(TASK_PRIORITY_RAISED, project).item(after).actor(actorId)
                    .to(assignee, ASSIGNEE).data("priority", after.getPriority()).publish();
        }
        if (!Objects.equals(before.getDueDate(), after.getDueDate())) {
            publisher.event(TASK_DUE_DATE_CHANGED, project).item(after).actor(actorId)
                    .to(assignee, ASSIGNEE)
                    .data("oldDueDate", before.getDueDate())
                    .data("newDueDate", after.getDueDate())
                    .publish();
        }
        if (!Objects.equals(before.getSprintId(), after.getSprintId())) {
            Sprint sprint = after.getSprintId() == null ? null : sprintRepository.findById(after.getSprintId()).orElse(null);
            publisher.event(TASK_SPRINT_CHANGED, project).item(after).actor(actorId)
                    .to(assignee, ASSIGNEE)
                    .data("sprintName", sprint != null ? sprint.getName() : null)
                    .publish();
        }
    }

    static boolean priorityRaised(WorkItemPriority before, WorkItemPriority after) {
        if (after == null) return false;
        boolean high = after == WorkItemPriority.HIGH || after == WorkItemPriority.HIGHEST;
        return high && (before == null || after.ordinal() > before.ordinal());
    }

    /**
     * A3 cho người tạo + người thực hiện; khi vào nhóm DONE thì kiểm tra B2 cho các việc nó đang chặn.
     *
     * @param excluded người không cần A3 vì đã nhận thông báo riêng (người gửi yêu cầu Tạm hoàn thành vừa được đóng)
     */
    public void statusChanged(WorkItem item, Status from, Status to, UUID actorId, Collection<UUID> excluded) {
        if (to == null || (from != null && Objects.equals(from.getId(), to.getId()))) return;
        Project project = project(item);
        NotificationEventPublisher.Draft draft = publisher.event(TASK_STATUS_CHANGED, project).item(item).actor(actorId)
                .to(item.getReporterId(), REPORTER)
                .to(item.getAssigneeId(), ASSIGNEE)
                .data("fromStatus", from != null ? from.getName() : null)
                .data("toStatus", to.getName())
                .data("toCategory", to.getCategory());
        if (excluded != null) excluded.forEach(draft.recipientIds()::remove);
        Set<UUID> notified = new LinkedHashSet<>(draft.recipientIds());
        draft.publish();

        // A12: người thực hiện tự đổi trạng thái -> Quản lý giám sát (trừ người vừa nhận A3)
        if (actorId != null && actorId.equals(item.getAssigneeId())) {
            Set<UUID> skip = new LinkedHashSet<>(notified);
            if (excluded != null) skip.addAll(excluded);
            assigneeActivity(item, actorId, "STATUS", List.of(),
                    Map.of("fromStatus", from != null ? from.getName() : "", "toStatus", to.getName()), skip);
        }

        boolean enteredDone = to.getCategory() == StatusCategory.DONE
                && (from == null || from.getCategory() != StatusCategory.DONE);
        if (enteredDone) {
            blockerCleared(item, "DONE", actorId);
        }
    }

    /** A6, và B2 cho các việc mà công việc bị xoá đang chặn. */
    public void deleted(WorkItem item, UUID actorId) {
        publisher.event(TASK_DELETED, project(item)).item(item).actor(actorId)
                .to(item.getAssigneeId(), ASSIGNEE)
                .to(item.getReporterId(), REPORTER)
                .publish();
        blockerCleared(item, "DELETED", actorId);
    }

    /** A7: công việc cha tự mở lại vì công việc con chưa xong. */
    public void parentReopened(WorkItem parent, WorkItem child, Status newParentStatus, Status childStatus, UUID actorId) {
        publisher.event(PARENT_AUTO_REOPENED, project(parent)).item(parent).actor(actorId)
                .to(parent.getAssigneeId(), ASSIGNEE)
                .to(parent.getReporterId(), REPORTER)
                .data("childCode", child.getCode())
                .data("toStatus", childStatus != null ? childStatus.getName() : null)
                .data("parentStatus", newParentStatus != null ? newParentStatus.getName() : null)
                .publish();
    }

    /** A8: mỗi người thực hiện nhận một thông báo liệt kê công việc con của mình (R5). */
    public void subtasksAutoResolved(WorkItem parent, List<WorkItem> subtasks, UUID actorId) {
        Map<UUID, List<String>> byAssignee = new LinkedHashMap<>();
        for (WorkItem s : subtasks) {
            if (s.getAssigneeId() != null) byAssignee.computeIfAbsent(s.getAssigneeId(), k -> new ArrayList<>()).add(s.getCode());
        }
        Project project = project(parent);
        byAssignee.forEach((assignee, codes) -> publisher.event(SUBTASKS_AUTO_RESOLVED, project).item(parent).actor(actorId)
                .to(assignee, ASSIGNEE).data("childCodes", codes).publish());
    }

    /** A9: công việc nguồn tự hoàn thành vì trùng lặp. */
    public void markedDuplicate(WorkItem source, WorkItem target, UUID actorId) {
        publisher.event(TASK_MARKED_DUPLICATE, project(source)).item(source).actor(actorId)
                .to(source.getAssigneeId(), ASSIGNEE)
                .to(source.getReporterId(), REPORTER)
                .data("targetCode", target.getCode())
                .publish();
    }

    // ─────────────────────── B. Phụ thuộc ───────────────────────

    /** B1: {@code blocker} chặn {@code target}. Không báo nếu target đã xong. */
    public void blocked(WorkItem blocker, WorkItem target, UUID actorId) {
        if (target.getAssigneeId() == null || isDone(target)) return;
        publisher.event(TASK_BLOCKED, project(target)).item(target).actor(actorId)
                .to(target.getAssigneeId(), ASSIGNEE)
                .data("blockerCode", blocker.getCode())
                .publish();
    }

    /** B2 khi một liên kết BLOCKS bị gỡ. */
    public void linkRemoved(WorkItemLink link, WorkItem source, WorkItem target, UUID actorId) {
        if (link.getLinkType() != LinkType.BLOCKS || source == null || target == null) return;
        notifyIfUnblocked(target, source, "LINK_REMOVED", actorId);
    }

    /** B2 cho mọi việc mà {@code blocker} đang chặn (blocker vừa xong hoặc bị xoá). */
    public void blockerCleared(WorkItem blocker, String reason, UUID actorId) {
        List<WorkItemLink> outgoing = workItemLinkRepository.findBySourceItemIdAndLinkType(blocker.getId(), LinkType.BLOCKS);
        for (WorkItemLink link : outgoing) {
            workItemRepository.findById(link.getTargetItemId())
                    .ifPresent(target -> notifyIfUnblocked(target, blocker, reason, actorId));
        }
    }

    private void notifyIfUnblocked(WorkItem target, WorkItem clearedBlocker, String reason, UUID actorId) {
        if (target.getDeletedAt() != null || target.getAssigneeId() == null || isDone(target)) return;
        boolean stillBlocked = workItemLinkRepository.findByTargetItemIdAndLinkType(target.getId(), LinkType.BLOCKS).stream()
                .filter(l -> !l.getSourceItemId().equals(clearedBlocker.getId()))
                .map(l -> workItemRepository.findById(l.getSourceItemId()).orElse(null))
                .anyMatch(b -> b != null && b.getDeletedAt() == null && !isDone(b));
        if (stillBlocked) return;
        publisher.event(TASK_UNBLOCKED, project(target)).item(target).actor(actorId)
                .to(target.getAssigneeId(), ASSIGNEE)
                .data("blockerCode", clearedBlocker.getCode())
                .data("reason", reason)
                .publish();
    }

    // ─────────────────────── C. Xác nhận hoàn thành ───────────────────────

    /** C1: gửi mọi Quản lý dự án. */
    public void completionRequested(WorkItem item, WorkItemCompletionRequest request, Status targetStatus) {
        Project project = project(item);
        if (project == null) return;
        publisher.event(COMPLETION_REQUESTED, project).item(item).actor(request.getRequestedBy())
                .toAll(publisher.recipients().managers(project), PROJECT_MANAGER)
                .data("note", request.getRequestNote())
                .data("targetStatus", targetStatus != null ? targetStatus.getName() : null)
                .data("requestId", request.getId())
                .publish();
    }

    /** C2: người gửi yêu cầu (+ người thực hiện nếu khác). */
    public void completionApproved(WorkItem item, WorkItemCompletionRequest request, UUID actorId) {
        publisher.event(COMPLETION_APPROVED, project(item)).item(item).actor(actorId)
                .to(request.getRequestedBy(), REQUESTER)
                .to(item.getAssigneeId(), ASSIGNEE)
                .publish();
    }

    /** C3. */
    public void completionRejected(WorkItem item, WorkItemCompletionRequest request, String reason, UUID actorId) {
        publisher.event(COMPLETION_REJECTED, project(item)).item(item).actor(actorId)
                .to(request.getRequestedBy(), REQUESTER)
                .data("reason", reason)
                .publish();
    }

    /**
     * C5 cho người gửi yêu cầu. Nếu chính người gửi rút lại (người nhận = người thao tác) thì không ai cần
     * thông báo, chỉ phát sự kiện nội bộ COMPLETION_WITHDRAWN để đóng C1 của các Quản lý (R9).
     *
     * @param reasonCode AUTO_STATUS_CHANGED (trạng thái đổi trước khi duyệt) hoặc CANCELLED_BY_ADMIN
     */
    public void completionCancelled(WorkItem item, WorkItemCompletionRequest request, String reasonCode, String toStatus, UUID actorId) {
        if (Objects.equals(actorId, request.getRequestedBy())) {
            publisher.event(COMPLETION_WITHDRAWN, project(item)).item(item).actor(actorId).publish();
            return;
        }
        publisher.event(COMPLETION_CANCELLED, project(item)).item(item).actor(actorId)
                .to(request.getRequestedBy(), REQUESTER)
                .data("reason", reasonCode)
                .data("toStatus", toStatus)
                .publish();
    }

    // ─────────────────────── D. Bình luận ───────────────────────

    /**
     * D1 cho người được nhắc tên, D3 cho tác giả bình luận gốc, D2 cho người thực hiện + người tạo.
     * Mỗi người chỉ nhận MỘT trong ba (R3: nhắc tên > trả lời > bình luận mới).
     */
    public void commentAdded(WorkItem item, WorkItemComment comment, UUID parentAuthorId, UUID actorId) {
        commentAdded(item, comment, parentAuthorId, Set.of(), actorId);
    }

    /**
     * Như trên, thêm: D4 cho người từng tham gia luồng (tác giả bình luận gốc + các phản hồi) và
     * A12 cho Quản lý khi người thực hiện bình luận. Thứ tự ưu tiên khi trùng người:
     * D1 nhắc tên > D3 trả lời > D2 bình luận mới (người thực hiện, người tạo) > A12 giám sát > D4 luồng.
     */
    public void commentAdded(WorkItem item, WorkItemComment comment, UUID parentAuthorId,
                             Collection<UUID> threadParticipants, UUID actorId) {
        Project project = project(item);
        String snippet = MentionParser.plainText(comment.getBody());
        Set<UUID> notified = new LinkedHashSet<>();

        Set<UUID> mentioned = MentionParser.mentionedUserIds(comment.getBody());
        mentioned.remove(actorId);
        if (!mentioned.isEmpty()) {
            NotificationEventPublisher.Draft d = publisher.event(COMMENT_MENTION, project).item(item).actor(actorId)
                    .toAll(mentioned, MENTIONED)
                    .data("commentId", comment.getId()).data("snippet", snippet);
            d.publish();
            notified.addAll(d.recipientIds());
        }

        if (parentAuthorId != null && !notified.contains(parentAuthorId) && !parentAuthorId.equals(actorId)) {
            NotificationEventPublisher.Draft d = publisher.event(COMMENT_REPLIED, project).item(item).actor(actorId)
                    .to(parentAuthorId, COMMENT_AUTHOR)
                    .data("commentId", comment.getId()).data("snippet", snippet);
            d.publish();
            notified.addAll(d.recipientIds());
        }

        NotificationEventPublisher.Draft d = publisher.event(COMMENT_ADDED, project).item(item).actor(actorId)
                .to(item.getAssigneeId(), ASSIGNEE)
                .to(item.getReporterId(), REPORTER)
                .data("commentId", comment.getId()).data("snippet", snippet);
        notified.forEach(d.recipientIds()::remove);
        notified.addAll(d.recipientIds());
        d.publish();

        if (actorId != null && actorId.equals(item.getAssigneeId())) {
            notified.addAll(assigneeActivity(item, actorId, "COMMENT", List.of(),
                    Map.of("commentId", comment.getId(), "snippet", snippet), notified));
        }

        if (threadParticipants != null && !threadParticipants.isEmpty()) {
            NotificationEventPublisher.Draft t = publisher.event(COMMENT_THREAD_REPLY, project).item(item).actor(actorId)
                    .toAll(threadParticipants, THREAD_PARTICIPANT)
                    .data("commentId", comment.getId()).data("snippet", snippet);
            notified.forEach(t.recipientIds()::remove);
            t.publish();
        }
    }

    // ─────────────────────── A12. Giám sát của Quản lý ───────────────────────

    /**
     * A12: người thực hiện vừa thao tác trên công việc → mọi Quản lý dự án (theo quyền thực tế lúc phát).
     *
     * @param kind  UPDATED (kèm changes), STATUS (fromStatus/toStatus), COMMENT (commentId/snippet)
     * @param skip  người đã nhận thông báo khác cho cùng thao tác
     * @return người nhận thực tế (trước khi publisher lọc người thao tác / không còn là thành viên)
     */
    Set<UUID> assigneeActivity(WorkItem item, UUID actorId, String kind, List<Map<String, Object>> changes,
                               Map<String, Object> extra, Collection<UUID> skip) {
        Project project = project(item);
        if (project == null) return Set.of();
        NotificationEventPublisher.Draft d = publisher.event(TASK_ASSIGNEE_ACTIVITY, project).item(item).actor(actorId)
                .toAll(publisher.recipients().managers(project), PROJECT_MANAGER)
                .data("kind", kind);
        if (!changes.isEmpty()) {
            d.data("fields", changes.stream().map(c -> c.get("field")).toList()).data("changes", changes);
        }
        extra.forEach(d::data);
        if (skip != null) skip.forEach(d.recipientIds()::remove);
        Set<UUID> recipients = new LinkedHashSet<>(d.recipientIds());
        d.publish();
        return recipients;
    }

    /** Trường gửi A11 cho người thực hiện khi người khác sửa. */
    static final Set<String> A11_FIELDS = Set.of("SUMMARY", "DESCRIPTION", "PRIORITY", "STORY_POINTS", "START_DATE", "LABELS");

    /** Các thay đổi trên entity, dạng {field, from, to}; mô tả không kèm giá trị (có thể rất dài). */
    static List<Map<String, Object>> diff(WorkItem before, WorkItem after) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (!Objects.equals(before.getSummary(), after.getSummary())) {
            out.add(change("SUMMARY", shorten(before.getSummary()), shorten(after.getSummary())));
        }
        if (!Objects.equals(before.getDescription(), after.getDescription())) out.add(change("DESCRIPTION", null, null));
        if (!Objects.equals(before.getPriority(), after.getPriority())) out.add(change("PRIORITY", before.getPriority(), after.getPriority()));
        if (!Objects.equals(before.getAssigneeId(), after.getAssigneeId())) out.add(change("ASSIGNEE", before.getAssigneeId(), after.getAssigneeId()));
        if (!Objects.equals(before.getDueDate(), after.getDueDate())) out.add(change("DUE_DATE", before.getDueDate(), after.getDueDate()));
        if (!Objects.equals(before.getStartDate(), after.getStartDate())) out.add(change("START_DATE", before.getStartDate(), after.getStartDate()));
        if (!sameNumber(before.getStoryPoints(), after.getStoryPoints())) out.add(change("STORY_POINTS", before.getStoryPoints(), after.getStoryPoints()));
        if (!Objects.equals(before.getTimeSpentSeconds(), after.getTimeSpentSeconds())) out.add(change("TIME_SPENT", hours(before.getTimeSpentSeconds()), hours(after.getTimeSpentSeconds())));
        if (!Objects.equals(before.getRemainingEstimateSeconds(), after.getRemainingEstimateSeconds())) out.add(change("REMAINING_ESTIMATE", hours(before.getRemainingEstimateSeconds()), hours(after.getRemainingEstimateSeconds())));
        if (!Objects.equals(before.getSprintId(), after.getSprintId())) out.add(change("SPRINT", null, null));
        return out;
    }

    public static Map<String, Object> change(String field, Object from, Object to) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("field", field);
        if (from != null) m.put("from", NotificationEventPublisher.normalize(from));
        if (to != null) m.put("to", NotificationEventPublisher.normalize(to));
        return m;
    }

    private static boolean sameNumber(java.math.BigDecimal a, java.math.BigDecimal b) {
        if (a == null || b == null) return a == b;
        return a.compareTo(b) == 0;
    }

    private static String hours(Long seconds) {
        if (seconds == null || seconds == 0) return null;
        double h = seconds / 3600.0;
        return (h == Math.floor(h) ? String.valueOf((long) h) : String.format(java.util.Locale.ROOT, "%.1f", h)) + "h";
    }

    private static String shorten(String s) {
        if (s == null) return null;
        return s.length() > 80 ? s.substring(0, 79) + "…" : s;
    }

    /** Sửa bình luận: chỉ báo D1 cho người MỚI được nhắc. */
    public void commentEdited(WorkItem item, WorkItemComment comment, String oldBody, UUID actorId) {
        Set<UUID> added = new LinkedHashSet<>(MentionParser.mentionedUserIds(comment.getBody()));
        added.removeAll(MentionParser.mentionedUserIds(oldBody));
        added.remove(actorId);
        if (added.isEmpty()) return;
        publisher.event(COMMENT_MENTION, project(item)).item(item).actor(actorId)
                .toAll(added, MENTIONED)
                .data("commentId", comment.getId())
                .data("snippet", MentionParser.plainText(comment.getBody()))
                .publish();
    }

    // ─────────────────────── tiện ích ───────────────────────

    private Project project(WorkItem item) {
        return item == null || item.getProjectId() == null ? null : projectRepository.findById(item.getProjectId()).orElse(null);
    }

    private boolean isDone(WorkItem item) {
        if (item.getStatusId() == null) return false;
        return statusRepository.findById(item.getStatusId())
                .map(s -> s.getCategory() == StatusCategory.DONE)
                .orElse(false);
    }

    /** Người gửi yêu cầu vừa được đóng: đã nhận C2/C5 nên không cần thêm A3. */
    public static Set<UUID> requesterOf(WorkItemCompletionRequest request) {
        Set<UUID> s = new LinkedHashSet<>();
        if (request != null && request.getRequestedBy() != null) s.add(request.getRequestedBy());
        return s;
    }
}
