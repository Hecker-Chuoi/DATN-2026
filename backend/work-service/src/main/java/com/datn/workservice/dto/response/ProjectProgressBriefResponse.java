package com.datn.workservice.dto.response;

import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.ProjectHealth;
import com.datn.workservice.enums.StageDisplayState;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** GET /progress/projects?ids=… — tóm tắt tiến độ cho thẻ dự án (tài liệu 3 §6.2). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProjectProgressBriefResponse {

    private UUID projectId;
    private ProgressUnit measuredBy;
    private int totalItems;
    private int doneItems;
    private int inProgressItems;
    private BigDecimal percentDone;
    private int overdue;
    private ProjectHealth health;
    private String healthReason;
    private LocalDate endDate;
    private CurrentStage currentStage;

    public record CurrentStage(UUID id, String name, LocalDate endDate, Integer daysRemaining,
                               BigDecimal percentDone, StageDisplayState displayState) {
    }
}
