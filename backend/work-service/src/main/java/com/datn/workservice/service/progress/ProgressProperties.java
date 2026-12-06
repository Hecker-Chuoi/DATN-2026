package com.datn.workservice.service.progress;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.ZoneId;

/**
 * Ngưỡng cấu hình của phân hệ Quản lý tiến độ ({@code app.progress.*}).
 * Không viết cứng trong code để mỗi ngành có thể chỉnh (BR-H04).
 */
@ConfigurationProperties(prefix = "app.progress")
public record ProgressProperties(
        @DefaultValue("Asia/Ho_Chi_Minh") ZoneId zone,
        @DefaultValue("7") int dueSoonDays,
        @DefaultValue("50") int pointsCoverageMinPercent,
        @DefaultValue Health health) {

    public record Health(
            @DefaultValue("25") int offTrackGap,         // luật 4
            @DefaultValue("10") int atRiskGap,           // luật 7
            @DefaultValue("25") int offTrackOverduePct,  // luật 5
            @DefaultValue("7") int finalStretchDays,     // luật 10
            @DefaultValue("90") int finalStretchMinPct,  // luật 10
            @DefaultValue("70") int stageMinPct) {       // luật 11
    }

    /** Giá trị mặc định, dùng cho unit test. */
    public static ProgressProperties defaults() {
        return new ProgressProperties(ZoneId.of("Asia/Ho_Chi_Minh"), 7, 50,
                new Health(25, 10, 25, 7, 90, 70));
    }
}
