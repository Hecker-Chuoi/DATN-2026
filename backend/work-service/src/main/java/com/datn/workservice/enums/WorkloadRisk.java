package com.datn.workservice.enums;

/**
 * Mức nguy cơ chậm tiến độ của một công việc / một thành viên.
 * UNESTIMATED và NO_DUE_DATE chỉ dùng cho công việc: không đủ dữ liệu để đánh giá áp lực.
 */
public enum WorkloadRisk {
    SAFE,
    WATCH,
    HIGH,
    OVERDUE,
    UNESTIMATED,
    NO_DUE_DATE
}
