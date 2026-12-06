package com.datn.workservice.enums;

/** Trạng thái hiển thị của chu kỳ (Sprint), suy ra từ state + ngày, không lưu DB (BR-G §5.3). */
public enum StageDisplayState {
    PLANNED,
    MISSED,
    RUNNING,
    ENDING_SOON,
    OVERDUE,
    COMPLETED
}
