package com.datn.workservice.service.impl;

import com.datn.common.dto.ApiResponse;
import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.IdentityUsers;
import com.datn.workservice.client.dto.UserResponse;
import com.datn.workservice.dto.response.ChatMessageResponse;
import com.datn.workservice.dto.response.ChatPageResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.ProjectChatMessage;
import com.datn.workservice.entity.ProjectChatRead;
import com.datn.workservice.entity.Status;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.entity.WorkItemType;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.notification.ChatNotifier;
import com.datn.workservice.notification.MentionParser;
import com.datn.workservice.notification.NotificationRecipientResolver;
import com.datn.workservice.realtime.WorkItemRealtimePublisher;
import com.datn.workservice.repository.ProjectChatMessageRepository;
import com.datn.workservice.repository.ProjectChatReadRepository;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.repository.WorkItemTypeRepository;
import com.datn.workservice.service.ProjectAccessService;
import com.datn.workservice.service.ProjectChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProjectChatServiceImpl implements ProjectChatService {

    static final int DEFAULT_LIMIT = 50;
    static final int MAX_LIMIT = 200;
    private static final LocalDateTime EPOCH = LocalDateTime.of(1970, 1, 1, 0, 0);

    private final ProjectChatMessageRepository messageRepository;
    private final ProjectChatReadRepository readRepository;
    private final ProjectRepository projectRepository;
    private final WorkItemRepository workItemRepository;
    private final WorkItemTypeRepository typeRepository;
    private final StatusRepository statusRepository;
    private final IdentityClient identityClient;
    private final ProjectAccessService projectAccessService;
    private final NotificationRecipientResolver recipientResolver;
    private final ChatNotifier chatNotifier;
    private final WorkItemRealtimePublisher realtime;

    // ─────────────────────────── Đọc ───────────────────────────

    @Override
    @Transactional(readOnly = true)
    public ChatPageResponse list(UUID projectId, LocalDateTime before, LocalDateTime after, int limit) {
        int size = limit <= 0 ? DEFAULT_LIMIT : Math.min(limit, MAX_LIMIT);
        List<ProjectChatMessage> rows;
        boolean hasMore;
        if (after != null) {
            rows = new ArrayList<>(messageRepository.findAfter(projectId, after, PageRequest.of(0, size + 1)));
            hasMore = rows.size() > size;
            if (hasMore) rows = rows.subList(0, size);
        } else {
            rows = new ArrayList<>(before != null
                    ? messageRepository.findBefore(projectId, before, PageRequest.of(0, size + 1))
                    : messageRepository.findLatest(projectId, PageRequest.of(0, size + 1)));
            hasMore = rows.size() > size;
            if (hasMore) rows = rows.subList(0, size);
            Collections.reverse(rows); // truy vấn trả mới → cũ, giao diện cần cũ → mới
        }
        return ChatPageResponse.builder().messages(toResponses(projectId, rows)).hasMore(hasMore).build();
    }

    @Override
    @Transactional(readOnly = true)
    public ChatMessageResponse get(UUID projectId, UUID messageId) {
        ProjectChatMessage message = requireMessage(projectId, messageId);
        if (message.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Chat message not found with ID: " + messageId);
        }
        return toResponses(projectId, List.of(message)).get(0);
    }

    @Override
    @Transactional(readOnly = true)
    public long unreadCount(UUID projectId, UUID userId) {
        LocalDateTime since = readRepository.findById(new ProjectChatRead.Key(projectId, userId))
                .map(ProjectChatRead::getLastReadAt).orElse(EPOCH);
        return messageRepository.countUnread(projectId, userId, since);
    }

    // ─────────────────────────── Ghi ───────────────────────────

    @Override
    @Transactional
    public ChatMessageResponse send(UUID projectId, String body, UUID userId) {
        Project project = requireActiveProject(projectId);
        String clean = sanitize(project, body);

        ProjectChatMessage saved = messageRepository.save(ProjectChatMessage.builder()
                .projectId(projectId)
                .senderId(userId)
                .body(clean)
                .build());
        log.info("User {} gửi tin {} vào phòng trao đổi dự án {}", userId, saved.getId(), project.getKey());

        Set<UUID> mentioned = new LinkedHashSet<>(MentionParser.mentionedUserIds(clean));
        mentioned.remove(userId);
        chatNotifier.mentioned(project, saved, mentioned, userId);
        realtime.chatChanged(projectId, "CREATED", saved.getId(), userId);

        // Người gửi vừa trả lời xong thì coi như đã đọc tới đây
        touchRead(projectId, userId, LocalDateTime.now());
        return toResponses(projectId, List.of(saved)).get(0);
    }

    @Override
    @Transactional
    public ChatMessageResponse update(UUID projectId, UUID messageId, String body, UUID userId) {
        ProjectChatMessage message = requireMessage(projectId, messageId);
        if (message.getDeletedAt() != null) {
            throw new BadRequestException("Không thể sửa tin nhắn đã bị xóa");
        }
        if (!message.getSenderId().equals(userId)
                || !projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_EDIT_OWN)) {
            throw new AccessDeniedException("Bạn chỉ có quyền sửa tin nhắn của chính mình");
        }
        Project project = requireActiveProject(projectId);

        Set<UUID> before = MentionParser.mentionedUserIds(message.getBody());
        message.setBody(sanitize(project, body));
        message.setEditedAt(LocalDateTime.now());
        ProjectChatMessage saved = messageRepository.save(message);

        // Chỉ báo cho người MỚI được nhắc, như sửa bình luận
        Set<UUID> added = new LinkedHashSet<>(MentionParser.mentionedUserIds(saved.getBody()));
        added.removeAll(before);
        added.remove(userId);
        chatNotifier.mentioned(project, saved, added, userId);
        realtime.chatChanged(projectId, "UPDATED", saved.getId(), userId);
        return toResponses(projectId, List.of(saved)).get(0);
    }

    @Override
    @Transactional
    public void delete(UUID projectId, UUID messageId, UUID userId) {
        ProjectChatMessage message = requireMessage(projectId, messageId);
        boolean owner = message.getSenderId().equals(userId);
        boolean allowed = (owner && projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_DELETE_OWN))
                || projectAccessService.hasProjectPermission(projectId, PermissionKey.COMMENT_DELETE_ALL);
        if (!allowed) {
            throw new AccessDeniedException(owner
                    ? "Bạn không có quyền xóa tin nhắn trong dự án này"
                    : "Bạn chỉ có quyền xóa tin nhắn của chính mình");
        }
        if (message.getDeletedAt() != null) return; // đã xoá rồi

        message.setDeletedAt(LocalDateTime.now());
        messageRepository.save(message);
        log.info("User {} xóa tin {} trong phòng trao đổi dự án {}", userId, messageId, projectId);
        realtime.chatChanged(projectId, "DELETED", messageId, userId);
    }

    @Override
    @Transactional
    public void markRead(UUID projectId, UUID userId) {
        touchRead(projectId, userId, LocalDateTime.now());
    }

    // ─────────────────────────── Nội bộ ───────────────────────────

    private void touchRead(UUID projectId, UUID userId, LocalDateTime at) {
        ProjectChatRead.Key key = new ProjectChatRead.Key(projectId, userId);
        ProjectChatRead row = readRepository.findById(key)
                .orElseGet(() -> ProjectChatRead.builder().projectId(projectId).userId(userId).lastReadAt(at).build());
        if (row.getLastReadAt().isBefore(at)) row.setLastReadAt(at);
        readRepository.save(row);
    }

    private Project requireActiveProject(UUID projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + projectId));
        if (project.getDeletedAt() != null) {
            throw new BadRequestException("Dự án đã bị xóa, không thể trao đổi");
        }
        return project;
    }

    private ProjectChatMessage requireMessage(UUID projectId, UUID messageId) {
        ProjectChatMessage message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Chat message not found with ID: " + messageId));
        if (!message.getProjectId().equals(projectId)) {
            throw new BadRequestException("Tin nhắn không thuộc về dự án này");
        }
        return message;
    }

    /**
     * Cắt khoảng trắng và giữ lại thẻ nhắc hợp lệ: người phải là thành viên dự án, công việc phải còn và
     * thuộc chính dự án này (không để lộ tiêu đề công việc của dự án khác). Thẻ không hợp lệ hạ thành chữ thường.
     */
    private String sanitize(Project project, String body) {
        String trimmed = body == null ? "" : body.trim();
        if (trimmed.isEmpty()) throw new BadRequestException("Tin nhắn không được để trống");

        Set<UUID> users = recipientResolver.onlyMembers(project, new LinkedHashSet<>(MentionParser.mentionedUserIds(trimmed)));
        Set<UUID> items = projectItems(project.getId(), MentionParser.itemRefIds(trimmed)).keySet();
        return MentionParser.keepOnly(trimmed, users, items);
    }

    /** Công việc còn tồn tại và thuộc đúng dự án, theo id. */
    private Map<UUID, WorkItem> projectItems(UUID projectId, Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        return workItemRepository.findAllById(ids).stream()
                .filter(i -> projectId.equals(i.getProjectId()) && i.getDeletedAt() == null)
                .collect(Collectors.toMap(WorkItem::getId, i -> i, (a, b) -> a, LinkedHashMap::new));
    }

    /** Dựng phản hồi cho cả lô: một lượt tra tên người gửi, một lượt tra công việc / loại / trạng thái. */
    private List<ChatMessageResponse> toResponses(UUID projectId, List<ProjectChatMessage> messages) {
        if (messages.isEmpty()) return List.of();

        Set<UUID> itemIds = new LinkedHashSet<>();
        messages.forEach(m -> itemIds.addAll(MentionParser.itemRefIds(m.getBody())));
        Map<UUID, WorkItem> items = projectItems(projectId, itemIds);
        Map<UUID, WorkItemType> types = items.isEmpty() ? Map.of() : typeRepository.findAllById(
                items.values().stream().map(WorkItem::getTypeId).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(WorkItemType::getId, t -> t, (a, b) -> a));
        Map<UUID, Status> statuses = items.isEmpty() ? Map.of() : statusRepository.findAllById(
                items.values().stream().map(WorkItem::getStatusId).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Status::getId, s -> s, (a, b) -> a));

        Map<UUID, UserResponse> users = fetchUsers(messages.stream().map(ProjectChatMessage::getSenderId).collect(Collectors.toSet()));

        List<ChatMessageResponse> out = new ArrayList<>(messages.size());
        for (ProjectChatMessage m : messages) {
            List<ChatMessageResponse.ItemRef> refs = new ArrayList<>();
            for (UUID id : MentionParser.itemRefIds(m.getBody())) {
                WorkItem item = items.get(id);
                if (item == null) continue;
                WorkItemType type = types.get(item.getTypeId());
                Status status = statuses.get(item.getStatusId());
                refs.add(ChatMessageResponse.ItemRef.builder()
                        .id(item.getId())
                        .code(item.getCode())
                        .summary(item.getSummary())
                        .typeName(type != null ? type.getName() : null)
                        .typeCode(type != null ? type.getCode() : null)
                        .hierarchyLevel(type != null ? type.getHierarchyLevel() : null)
                        .statusName(status != null ? status.getName() : null)
                        .statusCategory(status != null && status.getCategory() != null ? status.getCategory().name() : null)
                        .build());
            }
            out.add(ChatMessageResponse.builder()
                    .id(m.getId())
                    .projectId(m.getProjectId())
                    .senderId(m.getSenderId())
                    .senderName(displayName(users.get(m.getSenderId()), m.getSenderId()))
                    .body(m.getBody())
                    .edited(m.getEditedAt() != null)
                    .createdAt(m.getCreatedAt())
                    .editedAt(m.getEditedAt())
                    .items(refs)
                    .build());
        }
        return out;
    }

    private static String displayName(UserResponse user, UUID id) {
        if (user != null) {
            if (user.getFullName() != null && !user.getFullName().isBlank()) return user.getFullName();
            if (user.getUsername() != null && !user.getUsername().isBlank()) return user.getUsername();
        }
        return "Người dùng (" + id.toString().substring(0, 8) + ")";
    }

    private Map<UUID, UserResponse> fetchUsers(Set<UUID> userIds) {
        if (userIds.isEmpty()) return Collections.emptyMap();
        try {
            ApiResponse<List<UserResponse>> res = identityClient.getUsersByIds(new ArrayList<>(userIds));
            if (res != null && res.getData() != null) {
                return IdentityUsers.indexByAnyId(res.getData());
            }
        } catch (Exception e) {
            log.warn("Không tra được tên người gửi trong phòng trao đổi: {}", e.getMessage());
        }
        return Collections.emptyMap();
    }
}
