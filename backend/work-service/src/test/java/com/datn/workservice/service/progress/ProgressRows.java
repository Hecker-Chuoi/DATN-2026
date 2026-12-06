package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** Bộ dựng ProgressRow gọn cho test tiến độ. */
final class ProgressRows {

    static final UUID PROJECT = UUID.fromString("00000000-0000-0000-0000-0000000000aa");
    static final UUID TASK_TYPE = UUID.fromString("00000000-0000-0000-0000-0000000000bb");

    private UUID id = UUID.randomUUID();
    private String summary = "Việc";
    private UUID parentId;
    private int level = 0;
    private StatusCategory category = StatusCategory.TODO;
    private WorkItemResolution resolution;
    private WorkItemPriority priority = WorkItemPriority.MEDIUM;
    private UUID assigneeId;
    private BigDecimal points;
    private LocalDate due;
    private LocalDateTime resolvedAt;
    private LocalDateTime createdAt = LocalDateTime.of(2026, 1, 1, 9, 0);
    private UUID sprintId;

    static ProgressRows task(String summary) {
        ProgressRows b = new ProgressRows();
        b.summary = summary;
        return b;
    }

    static ProgressRows epic(String summary) {
        return task(summary).level(1);
    }

    static ProgressRows subtask(String summary) {
        return task(summary).level(-1);
    }

    ProgressRows id(UUID id) { this.id = id; return this; }
    ProgressRows parent(UUID parentId) { this.parentId = parentId; return this; }
    ProgressRows level(int level) { this.level = level; return this; }
    ProgressRows todo() { this.category = StatusCategory.TODO; return this; }
    ProgressRows inProgress() { this.category = StatusCategory.IN_PROGRESS; return this; }
    ProgressRows done() { this.category = StatusCategory.DONE; return this; }
    ProgressRows canceled() { this.category = StatusCategory.DONE; this.resolution = WorkItemResolution.WONT_DO; return this; }
    ProgressRows resolution(WorkItemResolution r) { this.resolution = r; return this; }
    ProgressRows priority(WorkItemPriority p) { this.priority = p; return this; }
    ProgressRows points(double p) { this.points = BigDecimal.valueOf(p); return this; }
    ProgressRows due(LocalDate d) { this.due = d; return this; }
    ProgressRows resolvedAt(LocalDateTime t) { this.resolvedAt = t; return this; }
    ProgressRows sprint(UUID s) { this.sprintId = s; return this; }
    ProgressRows assignee(UUID a) { this.assigneeId = a; return this; }

    ProgressRow build() {
        return new ProgressRow(id, PROJECT, "P-" + summary, summary, parentId, TASK_TYPE, "Task", level,
                category, resolution, priority, assigneeId, points, due, resolvedAt, createdAt, sprintId);
    }
}
