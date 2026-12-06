package com.datn.workservice.dto.response;

import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.MemberWorkload;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.Unassigned;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * GET /projects/{projectId}/progress/members — phân tích tiến độ và cảnh báo nguy cơ chậm tiến độ
 * của thành viên (khối lượng còn lại theo mức nguy cơ, DPR theo mốc hạn chót, danh sách công việc).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MemberWorkloadResponse {

    private UUID projectId;
    private boolean template;
    private LocalDate asOf;
    /** Đơn vị khối lượng: luôn là Story Points. */
    private String unit;
    /** Ngưỡng đang áp dụng, để giao diện giải thích cách phân loại. */
    private Map<String, Object> thresholds;
    private Summary summary;
    private Unassigned unassigned;
    private List<MemberWorkload> members;

    public record Summary(
            int memberCount,
            int atRiskMembers,
            int overdueItems,
            int highRiskItems,
            int unestimatedItems,
            int noDueDateItems,
            BigDecimal remainingPoints) {
    }
}
