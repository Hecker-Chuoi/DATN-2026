package com.datn.workservice.controller;

import com.datn.common.dto.ApiResponse;
import com.datn.workservice.dto.request.SendChatMessageRequest;
import com.datn.workservice.dto.response.ChatMessageResponse;
import com.datn.workservice.dto.response.ChatPageResponse;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.security.RequireProjectPermission;
import com.datn.workservice.security.SecurityUtils;
import com.datn.workservice.service.ProjectChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Phòng trao đổi realtime của dự án (mỗi dự án một phòng chung).
 * Tin mới đến người đang mở phòng qua STOMP {@code /topic/projects/{projectId}/chat} (chỉ là tín hiệu),
 * client tự gọi GET để lấy nội dung nên quyền xem luôn được kiểm tra lại ở REST.
 */
@RestController
@RequestMapping("/api/v1/work")
@RequiredArgsConstructor
public class ProjectChatController {

    /**
     * ──────────────────────────── DANH SÁCH API ────────────────────────────
     * GET    /api/v1/work/projects/{projectId}/chat/messages?before=&after=&limit= : Lấy tin nhắn (cũ → mới)
     * GET    /api/v1/work/projects/{projectId}/chat/messages/{messageId}            : Lấy một tin
     * POST   /api/v1/work/projects/{projectId}/chat/messages                        : Gửi tin
     * PUT    /api/v1/work/projects/{projectId}/chat/messages/{messageId}            : Sửa tin của mình
     * DELETE /api/v1/work/projects/{projectId}/chat/messages/{messageId}            : Xóa tin (xóa mềm)
     * POST   /api/v1/work/projects/{projectId}/chat/read                            : Đánh dấu đã đọc
     * GET    /api/v1/work/projects/{projectId}/chat/unread                          : Số tin chưa đọc
     * ────────────────────────────────────────────────────────────────────────
     */

    private final ProjectChatService chatService;

    @GetMapping("/projects/{projectId}/chat/messages")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<ChatPageResponse>> list(
            @PathVariable("projectId") UUID projectId,
            @RequestParam(value = "before", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before,
            @RequestParam(value = "after", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime after,
            @RequestParam(value = "limit", defaultValue = "50") int limit
    ) {
        return ResponseEntity.ok(ApiResponse.success(chatService.list(projectId, before, after, limit)));
    }

    @GetMapping("/projects/{projectId}/chat/messages/{messageId}")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<ChatMessageResponse>> get(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("messageId") UUID messageId
    ) {
        return ResponseEntity.ok(ApiResponse.success(chatService.get(projectId, messageId)));
    }

    @PostMapping("/projects/{projectId}/chat/messages")
    @RequireProjectPermission(PermissionKey.COMMENT_CREATE)
    public ResponseEntity<ApiResponse<ChatMessageResponse>> send(
            @PathVariable("projectId") UUID projectId,
            @Valid @RequestBody SendChatMessageRequest request
    ) {
        ChatMessageResponse response = chatService.send(projectId, request.getBody(), SecurityUtils.getCurrentUserId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    /** Chỉ người gửi, cần COMMENT_EDIT_OWN (kiểm tra trong service). */
    @PutMapping("/projects/{projectId}/chat/messages/{messageId}")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<ChatMessageResponse>> update(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("messageId") UUID messageId,
            @Valid @RequestBody SendChatMessageRequest request
    ) {
        ChatMessageResponse response = chatService.update(projectId, messageId, request.getBody(), SecurityUtils.getCurrentUserId());
        return ResponseEntity.ok(ApiResponse.success(response, "Đã cập nhật tin nhắn"));
    }

    /** Người gửi (COMMENT_DELETE_OWN) hoặc COMMENT_DELETE_ALL (kiểm tra trong service). */
    @DeleteMapping("/projects/{projectId}/chat/messages/{messageId}")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("messageId") UUID messageId
    ) {
        chatService.delete(projectId, messageId, SecurityUtils.getCurrentUserId());
        return ResponseEntity.ok(ApiResponse.success(null, "Đã xóa tin nhắn"));
    }

    @PostMapping("/projects/{projectId}/chat/read")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<Void>> markRead(@PathVariable("projectId") UUID projectId) {
        chatService.markRead(projectId, SecurityUtils.getCurrentUserId());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/projects/{projectId}/chat/unread")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<Map<String, Long>>> unread(@PathVariable("projectId") UUID projectId) {
        long count = chatService.unreadCount(projectId, SecurityUtils.getCurrentUserId());
        return ResponseEntity.ok(ApiResponse.success(Map.of("unread", count)));
    }
}
