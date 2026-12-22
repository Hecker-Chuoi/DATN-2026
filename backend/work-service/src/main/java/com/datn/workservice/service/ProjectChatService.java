package com.datn.workservice.service;

import com.datn.workservice.dto.response.ChatMessageResponse;
import com.datn.workservice.dto.response.ChatPageResponse;

import java.time.LocalDateTime;
import java.util.UUID;

/** Phòng trao đổi realtime: mỗi dự án một phòng chung, tin giữ vĩnh viễn (xoá mềm). */
public interface ProjectChatService {

    /**
     * Lấy tin nhắn (cũ → mới). Không có mốc: trang mới nhất. {@code before}: các tin cũ hơn mốc.
     * {@code after}: các tin mới hơn mốc (bắt kịp sau tín hiệu realtime). Có cả hai thì {@code after} thắng.
     */
    ChatPageResponse list(UUID projectId, LocalDateTime before, LocalDateTime after, int limit);

    /** Một tin chưa xoá của dự án (để client làm mới sau tín hiệu "đã sửa"); không có thì 404. */
    ChatMessageResponse get(UUID projectId, UUID messageId);

    ChatMessageResponse send(UUID projectId, String body, UUID userId);

    /** Chỉ người gửi, cần quyền COMMENT_EDIT_OWN. */
    ChatMessageResponse update(UUID projectId, UUID messageId, String body, UUID userId);

    /** Người gửi (COMMENT_DELETE_OWN) hoặc người có COMMENT_DELETE_ALL. */
    void delete(UUID projectId, UUID messageId, UUID userId);

    /** Đặt mốc đã đọc của người dùng tới thời điểm hiện tại. */
    void markRead(UUID projectId, UUID userId);

    /** Số tin của người khác gửi sau mốc đã đọc. */
    long unreadCount(UUID projectId, UUID userId);
}
