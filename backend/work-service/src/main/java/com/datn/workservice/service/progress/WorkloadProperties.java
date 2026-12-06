package com.datn.workservice.service.progress;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Ngưỡng của chức năng "Phân tích tiến độ và cảnh báo nguy cơ chậm tiến độ của thành viên"
 * ({@code app.progress.workload.*}). Đây là chỉ báo quản trị nên mọi ngưỡng đều chỉnh được.
 */
@ConfigurationProperties(prefix = "app.progress.workload")
public record WorkloadProperties(
        /* Số ngày nhìn lại để tính năng suất (điểm/ngày làm việc) của từng thành viên. */
        @DefaultValue("42") int historyDays,
        /* Tối thiểu bấy nhiêu công việc có điểm đã xong trong cửa sổ lịch sử mới tin năng suất lịch sử. */
        @DefaultValue("3") int minHistoryItems,
        /* Năng lực mặc định (điểm/ngày làm việc) khi thành viên chưa đủ lịch sử. */
        @DefaultValue("1.0") double defaultPointsPerDay,
        /* DPR lớn hơn mức này: Cần theo dõi. */
        @DefaultValue("0.8") double watchRatio,
        /* DPR lớn hơn mức này: Nguy cơ cao. */
        @DefaultValue("1.0") double highRatio,
        /* Công việc chưa bắt đầu mà còn ≤ bấy nhiêu ngày làm việc tới hạn thì ít nhất là Cần theo dõi. */
        @DefaultValue("2") int notStartedWarnDays) {

    /** Giá trị mặc định, dùng cho unit test. */
    public static WorkloadProperties defaults() {
        return new WorkloadProperties(42, 3, 1.0, 0.8, 1.0, 2);
    }
}
