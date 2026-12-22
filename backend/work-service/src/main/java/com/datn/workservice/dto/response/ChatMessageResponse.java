package com.datn.workservice.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Một tin trong phòng trao đổi, kèm thông tin các công việc được nhắc bằng "#[MÃ](id)". */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageResponse {
    private UUID id;
    private UUID projectId;
    private UUID senderId;
    private String senderName;
    private String body;
    private boolean edited;
    private LocalDateTime createdAt;
    private LocalDateTime editedAt;

    /** Chỉ gồm công việc còn tồn tại và thuộc cùng dự án; thẻ không có ở đây giao diện hiện như chữ thường. */
    @Builder.Default
    private List<ItemRef> items = new ArrayList<>();

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ItemRef {
        private UUID id;
        private String code;
        private String summary;
        private String typeName;
        private String typeCode;
        private Integer hierarchyLevel;
        private String statusName;
        /** TODO, IN_PROGRESS hoặc DONE. */
        private String statusCategory;
    }
}
