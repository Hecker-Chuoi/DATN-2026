package com.datn.workservice.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Một trang tin nhắn, cũ → mới. {@code hasMore}: còn tin cũ hơn (khi kéo lên) hoặc mới hơn (khi bắt kịp). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatPageResponse {
    private List<ChatMessageResponse> messages;
    private boolean hasMore;
}
