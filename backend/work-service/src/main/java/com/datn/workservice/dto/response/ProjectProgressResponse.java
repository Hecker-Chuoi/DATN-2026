package com.datn.workservice.dto.response;

import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.ProjectHealth;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.service.progress.ProgressCalculator.DueItem;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import com.datn.workservice.service.progress.StageProgressBuilder.StageProgress;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** GET /projects/{projectId}/progress — dữ liệu cho tab Tổng quan (tài liệu 3 §6.1). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProjectProgressResponse {

    private UUID projectId;
    private ProjectType projectType;
    private boolean template;
    /** Đơn vị cấu hình (hoặc mặc định theo loại dự án). */
    private ProgressUnit unit;
    /** Đơn vị thực sự dùng cho con số chính (rơi về ITEM_COUNT khi thiếu điểm, BR-PG08). */
    private ProgressUnit measuredBy;
    private LocalDate asOf;

    private ProgressMetrics metrics;
    private Schedule schedule;
    private Health health;

    private DueGroup overdue;
    private DueGroup dueSoon;
    private int noDueDateCount;
    private ThisWeek thisWeek;

    private List<CategoryCount> byStatusCategory;
    private List<PriorityCount> byPriority;
    private List<TypeCount> byType;
    private List<EpicProgress> epics;

    /** Dự án có chia chu kỳ (Sprint) hay không; false thì stages rỗng và backlogCount null. */
    private boolean usesStages;
    private List<StageProgress> stages;
    private Integer backlogCount;
    private UUID currentStageId;

    public record Schedule(LocalDate startDate, LocalDate endDate, BigDecimal actualPercent,
                           BigDecimal expectedPercent, BigDecimal scheduleGap, Integer daysRemaining) {
    }

    public record Health(ProjectHealth level, List<String> reasons, List<String> notes,
                         Map<String, Integer> thresholds) {
    }

    public record DueGroup(int count, int highPriorityCount, List<DueItem> items) {
    }

    public record ThisWeek(int completed, int created) {
    }

    public record CategoryCount(StatusCategory key, int count) {
    }

    public record PriorityCount(WorkItemPriority key, int open, int done) {
    }

    public record TypeCount(UUID typeId, String name, int open, int done) {
    }

    public record EpicProgress(UUID id, String code, String summary, LocalDate dueDate, boolean closed,
                               int totalItems, int doneItems, BigDecimal percentDone, int overdue) {
    }
}
