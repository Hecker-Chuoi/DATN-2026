package com.datn.workservice.dto.response;

import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record MyWorkItemResponse(
        UUID id,
        String code,
        String summary,
        UUID projectId,
        String projectName,
        String statusName,
        StatusCategory statusCategory,
        WorkItemPriority priority,
        LocalDate dueDate,
        LocalDateTime updatedAt
) {
}
