package com.datn.workservice.service.impl;

import com.datn.common.dto.ApiResponse;
import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.IdentityUsers;
import com.datn.workservice.client.dto.UserResponse;
import com.datn.workservice.dto.request.CreateWorkItemCommentRequest;
import com.datn.workservice.dto.request.UpdateWorkItemCommentRequest;
import com.datn.workservice.dto.response.WorkItemCommentResponse;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.entity.WorkItemComment;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.repository.WorkItemCommentRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.service.ProjectAccessService;
import com.datn.workservice.service.WorkItemCommentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class WorkItemCommentServiceImpl implements WorkItemCommentService {

    private final WorkItemCommentRepository commentRepository;
    private final WorkItemRepository workItemRepository;
    private final IdentityClient identityClient;
    private final ProjectAccessService projectAccessService;
    private final com.datn.workservice.notification.WorkItemNotifier workItemNotifier;
    private final com.datn.workservice.realtime.WorkItemRealtimePublisher workItemRealtime;

    /** Chặn vòng lặp nếu dữ liệu cũ có chu trình parent. */
    private static final int MAX_PARENT_HOPS = 20;

    /**
     * Luồng 2 cấp: bình luận gốc chứa replies (cũ → mới). Phản hồi lồng sâu của dữ liệu cũ được gom về bình luận gốc.
     * Bình luận gốc đã xoá nhưng còn phản hồi được giữ chỗ (deleted = true, body rỗng); phản hồi đã xoá thì ẩn.
     */
    @Override
    @Transactional(readOnly = true)
    public List<WorkItemCommentResponse> getCommentsTree(UUID workItemId) {
        if (!workItemRepository.existsById(workItemId)) {
            throw new ResourceNotFoundException("WorkItem not found with ID: " + workItemId);
        }

        List<WorkItemComment> all = commentRepository.findByWorkItemIdOrderByCreatedAtAsc(workItemId);
        if (all.isEmpty()) {
            return Collections.emptyList();
        }
        Map<UUID, WorkItemComment> byId = new LinkedHashMap<>();
        all.forEach(c -> byId.putIfAbsent(c.getId(), c));

        Map<UUID, List<WorkItemComment>> repliesByRoot = new HashMap<>();
        List<WorkItemComment> roots = new ArrayList<>();
        for (WorkItemComment c : all) {
            UUID rootId = rootIdOf(c, byId::get);
            if (rootId.equals(c.getId())) {
                roots.add(c);
            } else if (c.getDeletedAt() == null) {
                repliesByRoot.computeIfAbsent(rootId, k -> new ArrayList<>()).add(c);
            }
        }

        Map<UUID, UserResponse> userMap = fetchUsersBatch(all.stream()
                .map(WorkItemComment::getAuthorId).filter(Objects::nonNull).collect(Collectors.toSet()));

        List<WorkItemCommentResponse> result = new ArrayList<>();
        for (WorkItemComment root : roots) {
            List<WorkItemComment> replies = repliesByRoot.getOrDefault(root.getId(), List.of());
            if (root.getDeletedAt() != null && replies.isEmpty()) continue;
            WorkItemCommentResponse dto = toDto(root, userMap.get(root.getAuthorId()));
            for (WorkItemComment r : replies) {
                WorkItemCommentResponse replyDto = toDto(r, userMap.get(r.getAuthorId()));
                replyDto.setParentCommentId(root.getId());
                dto.getReplies().add(replyDto);
            }
            dto.setReplyCount(dto.getReplies().size());
            result.add(dto);
        }
        return result;
    }

    private WorkItemCommentResponse toDto(WorkItemComment c, UserResponse author) {
        boolean deleted = c.getDeletedAt() != null;
        boolean isEdited = c.getUpdatedAt() != null && c.getCreatedAt() != null
                && c.getUpdatedAt().isAfter(c.getCreatedAt().plusSeconds(2));
        String authorName = author != null
                ? (author.getFullName() != null && !author.getFullName().isBlank() ? author.getFullName() : author.getUsername())
                : "Người dùng (" + c.getAuthorId().toString().substring(0, 8) + ")";
        return WorkItemCommentResponse.builder()
                .id(c.getId())
                .workItemId(c.getWorkItemId())
                .parentCommentId(c.getParentCommentId())
                .authorId(c.getAuthorId())
                .authorName(authorName)
                .authorAvatar(null)
                .authorEmail(author != null && !deleted ? author.getEmail() : null)
                .body(deleted ? null : c.getBody())
                .isEdited(!deleted && isEdited)
                .deleted(deleted)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .replies(new ArrayList<>())
                .build();
    }

    /** Đi ngược parent tới bình luận gốc của luồng. */
    static UUID rootIdOf(WorkItemComment comment, java.util.function.Function<UUID, WorkItemComment> lookup) {
        WorkItemComment current = comment;
        for (int hop = 0; hop < MAX_PARENT_HOPS && current.getParentCommentId() != null; hop++) {
            WorkItemComment parent = lookup.apply(current.getParentCommentId());
            if (parent == null) break;
            current = parent;
        }
        return current.getId();
    }

    private UUID rootIdOf(WorkItemComment comment) {
        return rootIdOf(comment, id -> commentRepository.findById(id).orElse(null));
    }

    /** Tác giả bình luận gốc + tác giả các phản hồi còn hiệu lực trong luồng. */
    private Set<UUID> threadParticipants(UUID rootId) {
        Set<UUID> ids = new LinkedHashSet<>();
        commentRepository.findById(rootId)
                .filter(c -> c.getDeletedAt() == null)
                .ifPresent(c -> ids.add(c.getAuthorId()));
        commentRepository.findByParentCommentIdAndDeletedAtIsNull(rootId).forEach(c -> ids.add(c.getAuthorId()));
        return ids;
    }

    @Override
    @Transactional
    public WorkItemCommentResponse addComment(UUID workItemId, CreateWorkItemCommentRequest request, UUID userId) {
        WorkItem item = workItemRepository.findById(workItemId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + workItemId));

        if (item.getDeletedAt() != null) {
            throw new BadRequestException("Không thể bình luận trên công việc đã bị xóa: " + item.getCode());
        }

        // Luồng 2 cấp: trả lời một phản hồi được gom về bình luận gốc; D3 vẫn gửi cho tác giả phản hồi được trả lời
        UUID parentAuthorId = null;
        UUID rootId = null;
        Set<UUID> participants = Set.of();
        if (request.getParentCommentId() != null) {
            WorkItemComment parent = commentRepository.findById(request.getParentCommentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Parent comment not found: " + request.getParentCommentId()));
            if (!parent.getWorkItemId().equals(workItemId)) {
                throw new BadRequestException("Bình luận cha không thuộc về công việc này");
            }
            if (parent.getDeletedAt() != null) {
                throw new BadRequestException("Không thể trả lời bình luận đã bị xóa");
            }
            parentAuthorId = parent.getAuthorId();
            rootId = rootIdOf(parent);
            participants = threadParticipants(rootId);
        }

        WorkItemComment comment = WorkItemComment.builder()
                .workItemId(workItemId)
                .parentCommentId(rootId)
                .authorId(userId)
                .body(request.getBody().trim())
                .build();

        WorkItemComment saved = commentRepository.save(comment);
        log.info("User {} added comment {} on WorkItem {}", userId, saved.getId(), item.getCode());
        // D1 (nhắc tên), D3 (trả lời), D2 (bình luận mới)
        // + A12 (Assignee bình luận -> Quản lý), D4 (người đã tham gia luồng)
        workItemNotifier.commentAdded(item, saved, parentAuthorId, participants, userId);
        workItemRealtime.commentChanged(workItemId, "CREATED", saved.getId(), rootId != null ? rootId : saved.getId(), userId);

        UserResponse author = fetchSingleUser(userId);
        String authorName = author != null
                ? (author.getFullName() != null && !author.getFullName().isBlank() ? author.getFullName() : author.getUsername())
                : "Người dùng (" + userId.toString().substring(0, 8) + ")";

        return WorkItemCommentResponse.builder()
                .id(saved.getId())
                .workItemId(saved.getWorkItemId())
                .parentCommentId(saved.getParentCommentId())
                .authorId(saved.getAuthorId())
                .authorName(authorName)
                .authorAvatar(null)
                .authorEmail(author != null ? author.getEmail() : null)
                .body(saved.getBody())
                .isEdited(false)
                .createdAt(saved.getCreatedAt())
                .updatedAt(saved.getUpdatedAt())
                .replies(new ArrayList<>())
                .build();
    }

    @Override
    @Transactional
    public WorkItemCommentResponse updateComment(UUID workItemId, UUID commentId, UpdateWorkItemCommentRequest request, UUID userId) {
        WorkItemComment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment not found with ID: " + commentId));

        if (!comment.getWorkItemId().equals(workItemId)) {
            throw new BadRequestException("Bình luận không thuộc về công việc này");
        }

        if (comment.getDeletedAt() != null) {
            throw new BadRequestException("Không thể cập nhật bình luận đã xóa");
        }

        // Chỉ tác giả có quyền COMMENT_EDIT_OWN mới được sửa
        UUID projectId = resolveProjectId(workItemId);
        boolean isOwner = comment.getAuthorId().equals(userId);
        if (!isOwner || !projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_EDIT_OWN)) {
            throw new AccessDeniedException("Bạn chỉ có quyền sửa bình luận của chính mình");
        }

        String oldBody = comment.getBody();
        comment.setBody(request.getBody().trim());
        comment.setUpdatedAt(LocalDateTime.now());
        WorkItemComment updated = commentRepository.save(comment);
        // D1 chỉ cho người MỚI được nhắc tên
        workItemRepository.findById(workItemId)
                .ifPresent(item -> workItemNotifier.commentEdited(item, updated, oldBody, userId));
        workItemRealtime.commentChanged(workItemId, "UPDATED", commentId, rootIdOf(updated), userId);

        UserResponse author = fetchSingleUser(userId);
        String authorName = author != null
                ? (author.getFullName() != null && !author.getFullName().isBlank() ? author.getFullName() : author.getUsername())
                : "Người dùng (" + userId.toString().substring(0, 8) + ")";

        return WorkItemCommentResponse.builder()
                .id(updated.getId())
                .workItemId(updated.getWorkItemId())
                .parentCommentId(updated.getParentCommentId())
                .authorId(updated.getAuthorId())
                .authorName(authorName)
                .authorAvatar(null)
                .authorEmail(author != null ? author.getEmail() : null)
                .body(updated.getBody())
                .isEdited(true)
                .createdAt(updated.getCreatedAt())
                .updatedAt(updated.getUpdatedAt())
                .replies(new ArrayList<>())
                .build();
    }

    @Override
    @Transactional
    public void deleteComment(UUID workItemId, UUID commentId, UUID userId) {
        WorkItemComment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment not found with ID: " + commentId));

        if (!comment.getWorkItemId().equals(workItemId)) {
            throw new BadRequestException("Bình luận không thuộc về công việc này");
        }

        // Tác giả cần COMMENT_DELETE_OWN; người khác (Administrator) cần COMMENT_DELETE_ALL
        UUID projectId = resolveProjectId(workItemId);
        boolean isOwner = comment.getAuthorId().equals(userId);
        boolean allowed = (isOwner && projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_DELETE_OWN))
                || projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_DELETE_ALL);
        if (!allowed) {
            throw new AccessDeniedException(isOwner
                    ? "Bạn không có quyền xóa bình luận trong dự án này"
                    : "Bạn chỉ có quyền xóa bình luận của chính mình");
        }

        if (comment.getDeletedAt() != null) {
            return; // đã xoá rồi
        }

        // Xoá mềm: phản hồi trong luồng vẫn giữ, giao diện hiện "Bình luận này đã bị xóa"
        comment.setDeletedAt(LocalDateTime.now());
        commentRepository.save(comment);
        log.info("User {} deleted comment {} on WorkItem {}", userId, commentId, workItemId);
        workItemRealtime.commentChanged(workItemId, "DELETED", commentId, rootIdOf(comment), userId);
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private UUID resolveProjectId(UUID workItemId) {
        return workItemRepository.findById(workItemId)
                .map(WorkItem::getProjectId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + workItemId));
    }

    private UserResponse fetchSingleUser(UUID userId) {
        if (userId == null) return null;
        try {
            ApiResponse<UserResponse> res = identityClient.getUserById(userId);
            if (res != null && res.getData() != null) {
                return res.getData();
            }
        } catch (Exception e) {
            log.debug("Failed to fetch user info for {}: {}", userId, e.getMessage());
        }
        return null;
    }

    private Map<UUID, UserResponse> fetchUsersBatch(Set<UUID> userIds) {
        if (userIds.isEmpty()) return Collections.emptyMap();
        try {
            ApiResponse<List<UserResponse>> res = identityClient.getUsersByIds(new ArrayList<>(userIds));
            if (res != null && res.getData() != null) {
                // Map theo cả id của identity lẫn Keycloak sub (bảng work-service lưu sub)
                return IdentityUsers.indexByAnyId(res.getData());
            }
        } catch (Exception e) {
            log.warn("Failed to fetch user batch for comments: {}", e.getMessage());
        }
        return Collections.emptyMap();
    }
}
