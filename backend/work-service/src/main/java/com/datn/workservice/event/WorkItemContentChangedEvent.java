package com.datn.workservice.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * Tiêu đề / mô tả của Task vừa sửa trong DATN. Listener chạy sau commit để đẩy sang GitHub Issue đã liên kết.
 * Sửa do webhook GitHub ({@code issues.edited}) thì KHÔNG phát (tránh vòng lặp).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkItemContentChangedEvent {

    private UUID workItemId;

    /** null = tiêu đề không đổi. */
    private String newSummary;

    /** null = mô tả không đổi; chuỗi rỗng = đã xoá mô tả. */
    private String newDescription;

    private UUID changedByUserId;
}
