package com.datn.workservice.realtime;

import com.datn.workservice.cluster.RedisRealtimeRelay;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Phát tín hiệu realtime lên {@code /topic/work-items/{id}} cho những người đang mở công việc,
 * và {@code /topic/projects/{id}/chat} cho những người đang ở trong phòng trao đổi của dự án.
 * Gửi SAU KHI transaction commit (không báo dữ liệu bị rollback); tín hiệu chỉ chứa id và loại thay đổi,
 * client tự tải lại qua REST. Lỗi đẩy chỉ ghi log, không làm hỏng nghiệp vụ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WorkItemRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;
    /** Chỉ có bean khi chạy nhiều instance. */
    private final ObjectProvider<RedisRealtimeRelay> relay;

    /** Thuộc tính công việc vừa đổi (trạng thái, người thực hiện, tiêu đề...). */
    public void taskChanged(UUID workItemId, UUID actorId) {
        Map<String, Object> signal = base("TASK", workItemId, actorId);
        sendAfterCommit(itemTopic(workItemId), signal);
    }

    /** Bình luận vừa được tạo / sửa / xoá. */
    public void commentChanged(UUID workItemId, String type, UUID commentId, UUID rootCommentId, UUID actorId) {
        Map<String, Object> signal = base("COMMENT", workItemId, actorId);
        signal.put("type", type);
        signal.put("commentId", str(commentId));
        signal.put("rootCommentId", str(rootCommentId));
        sendAfterCommit(itemTopic(workItemId), signal);
    }

    /** Tin nhắn trong phòng trao đổi vừa được gửi / sửa / xoá; client tự tải lại qua REST. */
    public void chatChanged(UUID projectId, String type, UUID messageId, UUID actorId) {
        if (projectId == null) return;
        Map<String, Object> signal = new LinkedHashMap<>();
        signal.put("kind", "CHAT");
        signal.put("type", type);
        signal.put("projectId", str(projectId));
        signal.put("messageId", str(messageId));
        signal.put("actorId", str(actorId));
        sendAfterCommit(chatTopic(projectId), signal);
    }

    public static String itemTopic(UUID workItemId) {
        return workItemId == null ? null : "/topic/work-items/" + workItemId;
    }

    public static String chatTopic(UUID projectId) {
        return projectId == null ? null : "/topic/projects/" + projectId + "/chat";
    }

    private Map<String, Object> base(String kind, UUID workItemId, UUID actorId) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kind", kind);
        m.put("workItemId", str(workItemId));
        m.put("actorId", str(actorId));
        return m;
    }

    private void sendAfterCommit(String destination, Map<String, Object> signal) {
        if (destination == null) return;
        Runnable send = () -> {
            try {
                deliver(destination, signal);
            } catch (Exception e) {
                log.warn("Không đẩy được tín hiệu realtime tới {}: {}", destination, e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
    }

    private void deliver(String destination, Map<String, Object> signal) {
        RedisRealtimeRelay cluster = relay.getIfAvailable();
        if (cluster != null) {
            try {
                cluster.publish(destination, signal);
                return;
            } catch (Exception e) {
                log.warn("Redis không nhận tín hiệu realtime, gửi tại chỗ: {}", e.getMessage());
            }
        }
        messagingTemplate.convertAndSend(destination, signal);
    }

    private static String str(Object o) {
        return o == null ? null : o.toString();
    }
}
