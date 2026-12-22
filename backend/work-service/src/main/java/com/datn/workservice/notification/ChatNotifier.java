package com.datn.workservice.notification;

import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.ProjectChatMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

import static com.datn.common.notification.NotificationType.CHAT_MENTION;
import static com.datn.common.notification.RecipientReason.MENTIONED;

/**
 * Thông báo của phòng trao đổi. Chỉ người được nhắc tên mới nhận thông báo; tin thường không báo ai
 * (có tin chưa đọc hiện trên tab "Trao đổi").
 */
@Component
@RequiredArgsConstructor
public class ChatNotifier {

    private static final int SNIPPET_MAX = 300;

    private final NotificationEventPublisher publisher;

    /** CHAT_MENTION cho những người vừa được nhắc tên ({@code mentioned} đã loại người gửi và người ngoài dự án). */
    public void mentioned(Project project, ProjectChatMessage message, Set<UUID> mentioned, UUID actorId) {
        if (project == null || mentioned == null || mentioned.isEmpty()) return;
        String snippet = MentionParser.plainText(message.getBody());
        if (snippet.length() > SNIPPET_MAX) snippet = snippet.substring(0, SNIPPET_MAX - 1) + "…";
        publisher.event(CHAT_MENTION, project).projectEntity().actor(actorId)
                .toAll(mentioned, MENTIONED)
                .data("messageId", message.getId())
                .data("snippet", snippet)
                .publish();
    }
}
