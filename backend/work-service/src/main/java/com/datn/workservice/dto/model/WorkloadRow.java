package com.datn.workservice.dto.model;

import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Một dòng công việc rút gọn cho phân tích khối lượng theo thành viên
 * (projection của WorkItemRepository.findWorkloadRows). Khác ProgressRow ở chỗ có thêm
 * tên trạng thái và ba trường thời gian ước lượng để tính phần khối lượng còn lại.
 */
public record WorkloadRow(
        UUID id,
        String code,
        String summary,
        Integer hierarchyLevel,
        String statusName,
        StatusCategory category,
        WorkItemResolution resolution,
        WorkItemPriority priority,
        UUID assigneeId,
        BigDecimal storyPoints,
        Long originalEstimateSeconds,
        Long remainingEstimateSeconds,
        Long timeSpentSeconds,
        LocalDate dueDate,
        LocalDateTime resolvedAt) {

    public int level() {
        return hierarchyLevel == null ? 0 : hierarchyLevel;
    }
}
