package com.datn.workservice.dto.model;

import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Một dòng công việc rút gọn cho phép tính tiến độ (projection của WorkItemRepository.findProgressRows).
 * hierarchyLevel: 1 = Hạng mục lớn, 0 = công việc tiêu chuẩn, -1 = công việc con.
 */
public record ProgressRow(
        UUID id,
        UUID projectId,
        String code,
        String summary,
        UUID parentId,
        UUID typeId,
        String typeName,
        Integer hierarchyLevel,
        StatusCategory category,
        WorkItemResolution resolution,
        WorkItemPriority priority,
        UUID assigneeId,
        BigDecimal storyPoints,
        LocalDate dueDate,
        LocalDateTime resolvedAt,
        LocalDateTime createdAt,
        UUID sprintId) {

    public int level() {
        return hierarchyLevel == null ? 0 : hierarchyLevel;
    }
}
