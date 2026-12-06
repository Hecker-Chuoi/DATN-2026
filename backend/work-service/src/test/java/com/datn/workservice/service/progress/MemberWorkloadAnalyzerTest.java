package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.WorkloadRow;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;
import com.datn.workservice.enums.WorkloadRisk;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.CapacitySource;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.MemberWorkload;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.TaskRisk;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.WorkloadAnalysis;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class MemberWorkloadAnalyzerTest {

    /** Thứ Hai. */
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 16);
    private static final UUID ANNA = UUID.randomUUID();
    private static final UUID BINH = UUID.randomUUID();

    private final MemberWorkloadAnalyzer analyzer = new MemberWorkloadAnalyzer(WorkloadProperties.defaults());

    @Test
    @DisplayName("Số ngày làm việc bỏ thứ Bảy, Chủ nhật và tính cả hai đầu")
    void workingDays() {
        assertThat(MemberWorkloadAnalyzer.workingDays(TODAY, TODAY)).isEqualTo(1);
        assertThat(MemberWorkloadAnalyzer.workingDays(TODAY, TODAY.plusDays(6))).isEqualTo(5);
        assertThat(MemberWorkloadAnalyzer.workingDays(TODAY, TODAY.plusDays(13))).isEqualTo(10);
        assertThat(MemberWorkloadAnalyzer.workingDays(TODAY.plusDays(5), TODAY.plusDays(6))).isZero();
        assertThat(MemberWorkloadAnalyzer.workingDays(TODAY, TODAY.minusDays(1))).isZero();
    }

    @Test
    @DisplayName("Việc đã xong và đã hủy không vào khối lượng còn lại; công việc con không bị tính trùng")
    void excludesDoneCanceledAndSubtasks() {
        List<WorkloadRow> rows = List.of(
                row(ANNA, 5, TODAY.plusDays(10)).build(),
                row(ANNA, 8, TODAY.plusDays(10)).done().build(),
                row(ANNA, 3, TODAY.plusDays(10)).done().resolution(WorkItemResolution.WONT_DO).build(),
                row(ANNA, 13, TODAY.plusDays(10)).level(-1).build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.totalItems()).isEqualTo(2);
        assertThat(m.doneItems()).isEqualTo(1);
        assertThat(m.openItems()).isEqualTo(1);
        assertThat(m.remainingPoints()).isEqualByComparingTo("5");
    }

    @Test
    @DisplayName("Việc chưa ước lượng được đánh dấu riêng, khác với việc 0 điểm")
    void unestimatedIsNotZero() {
        List<WorkloadRow> rows = List.of(
                row(ANNA, null, TODAY.plusDays(3)).build(),
                row(ANNA, 0, TODAY.plusDays(3)).inProgress().build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.unestimatedItems()).isEqualTo(1);
        assertThat(m.tasks()).extracting(TaskRisk::risk)
                .containsExactlyInAnyOrder(WorkloadRisk.UNESTIMATED, WorkloadRisk.SAFE);
        TaskRisk zero = m.tasks().stream().filter(TaskRisk::estimated).findFirst().orElseThrow();
        assertThat(zero.remainingPoints()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("Một việc gấp có nguy cơ cao dù các việc khác an toàn (không lấy trung bình)")
    void singleUrgentTaskDetected() {
        List<WorkloadRow> rows = new ArrayList<>();
        // Không có lịch sử -> năng lực mặc định 1 điểm/ngày.
        rows.add(row(ANNA, 5, TODAY.plusDays(1)).inProgress().build());   // 5 điểm trong 2 ngày -> DPR 2,5
        for (int i = 0; i < 4; i++) rows.add(row(ANNA, 1, TODAY.plusDays(28)).build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.level()).isEqualTo(WorkloadRisk.HIGH);
        assertThat(m.highRiskItems()).isEqualTo(1);
        assertThat(m.maxDpr()).isEqualByComparingTo("2.5");
        assertThat(m.maxDprDate()).isEqualTo(TODAY.plusDays(1));
        assertThat(m.capacitySource()).isEqualTo(CapacitySource.DEFAULT);
        // Mốc sau: W = 9 điểm, C = 21 ngày làm việc -> an toàn.
        assertThat(m.tasks()).filteredOn(t -> t.dueDate().equals(TODAY.plusDays(28)))
                .extracting(TaskRisk::risk).containsOnly(WorkloadRisk.SAFE);
    }

    @Test
    @DisplayName("DPR cộng dồn mọi việc có hạn sớm hơn hoặc bằng mốc, kể cả việc cùng hạn")
    void dprAccumulates() {
        List<WorkloadRow> rows = List.of(
                row(ANNA, 2, TODAY.plusDays(4)).inProgress().build(),   // thứ Sáu: 5 ngày làm việc
                row(ANNA, 2, TODAY.plusDays(4)).inProgress().build(),
                row(ANNA, 3, TODAY.plusDays(11)).build());               // thứ Sáu tuần sau: 10 ngày

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.timeline()).hasSize(2);
        assertThat(m.timeline().get(0).workload()).isEqualByComparingTo("4");
        assertThat(m.timeline().get(0).dpr()).isEqualByComparingTo("0.8");
        assertThat(m.timeline().get(1).workload()).isEqualByComparingTo("7");
        assertThat(m.timeline().get(1).dpr()).isEqualByComparingTo("0.7");
        assertThat(m.level()).isEqualTo(WorkloadRisk.SAFE);
    }

    @Test
    @DisplayName("Việc quá hạn xếp nhóm Quá hạn và vẫn tính phần còn lại vào tải")
    void overdueStillCounted() {
        List<WorkloadRow> rows = List.of(
                row(ANNA, 3, TODAY.minusDays(2)).inProgress().build(),
                row(ANNA, 2, TODAY.plusDays(14)).build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.level()).isEqualTo(WorkloadRisk.OVERDUE);
        assertThat(m.overdueItems()).isEqualTo(1);
        assertThat(m.pointsByRisk().get(WorkloadRisk.OVERDUE)).isEqualByComparingTo("3");
        assertThat(m.timeline().get(0).date()).isEqualTo(TODAY);
        assertThat(m.timeline().get(0).dpr()).isEqualByComparingTo("3");
        assertThat(m.timeline().get(1).workload()).isEqualByComparingTo("5");
        assertThat(m.tasks().get(0).daysOverdue()).isEqualTo(2);
    }

    @Test
    @DisplayName("Năng lực lấy từ lịch sử khi đủ dữ liệu")
    void capacityFromHistory() {
        List<WorkloadRow> rows = new ArrayList<>();
        // 3 việc x 10 điểm xong trong 2 tuần gần nhất; dự án bắt đầu 2 tuần trước -> 10 ngày làm việc.
        for (int i = 1; i <= 3; i++) {
            rows.add(row(ANNA, 10, null).done().resolvedOn(TODAY.minusDays(i)).build());
        }
        rows.add(row(ANNA, 6, TODAY.plusDays(1)).inProgress().build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, TODAY.minusDays(14)));

        assertThat(m.capacitySource()).isEqualTo(CapacitySource.HISTORY);
        assertThat(m.capacityPerDay()).isEqualByComparingTo("3");
        assertThat(m.maxDpr()).isEqualByComparingTo("1");
        assertThat(m.level()).isEqualTo(WorkloadRisk.WATCH);
    }

    @Test
    @DisplayName("Phần còn lại tỷ lệ theo thời gian còn lại khi đã ghi nhận thời gian")
    void remainingByTimeTracking() {
        WorkloadRow r = row(ANNA, 8, TODAY.plusDays(7)).estimate(8 * 3600L, 2 * 3600L, 6 * 3600L).build();
        assertThat(MemberWorkloadAnalyzer.remainingPoints(r)).isEqualTo(2.0);

        WorkloadRow untouched = row(ANNA, 8, TODAY.plusDays(7)).estimate(8 * 3600L, 0L, 0L).build();
        assertThat(MemberWorkloadAnalyzer.remainingPoints(untouched)).isEqualTo(8.0);
    }

    @Test
    @DisplayName("Việc chưa bắt đầu sắp tới hạn ít nhất là Cần theo dõi; thiếu hạn chót hiển thị riêng")
    void notStartedAndNoDueDate() {
        List<WorkloadRow> rows = List.of(
                row(BINH, 1, TODAY.plusDays(1)).build(),
                row(BINH, 5, null).build());

        MemberWorkload m = only(analyzer.analyze(rows, TODAY, null));

        assertThat(m.tasks()).extracting(TaskRisk::risk)
                .containsExactly(WorkloadRisk.WATCH, WorkloadRisk.NO_DUE_DATE);
        assertThat(m.noDueDateItems()).isEqualTo(1);
        assertThat(m.pointsByRisk().get(WorkloadRisk.NO_DUE_DATE)).isEqualByComparingTo("5");
        assertThat(m.remainingPoints()).isEqualByComparingTo("6");
    }

    @Test
    @DisplayName("Nhóm theo người được giao, việc chưa giao tách riêng, thành viên rủi ro lên đầu")
    void groupsAndSorts() {
        List<WorkloadRow> rows = List.of(
                row(ANNA, 1, TODAY.plusDays(20)).build(),
                row(BINH, 3, TODAY.minusDays(1)).build(),
                row(null, 4, TODAY.minusDays(1)).build());

        WorkloadAnalysis a = analyzer.analyze(rows, TODAY, null);

        assertThat(a.members()).extracting(MemberWorkload::userId).containsExactly(BINH, ANNA);
        assertThat(a.unassigned().openItems()).isEqualTo(1);
        assertThat(a.unassigned().overdueItems()).isEqualTo(1);
        assertThat(a.unassigned().remainingPoints()).isEqualByComparingTo("4");
    }

    // ───────────────────────────── Dữ liệu mẫu ─────────────────────────────

    private static MemberWorkload only(WorkloadAnalysis a) {
        assertThat(a.members()).hasSize(1);
        return a.members().get(0);
    }

    private static Builder row(UUID assignee, Integer points, LocalDate due) {
        return new Builder(assignee, points, due);
    }

    private static final class Builder {
        private final UUID assignee;
        private final BigDecimal points;
        private final LocalDate due;
        private StatusCategory category = StatusCategory.TODO;
        private WorkItemResolution resolution;
        private int level;
        private LocalDate resolvedOn;
        private Long original;
        private Long remaining;
        private Long spent;

        Builder(UUID assignee, Integer points, LocalDate due) {
            this.assignee = assignee;
            this.points = points == null ? null : BigDecimal.valueOf(points);
            this.due = due;
        }

        Builder done() { category = StatusCategory.DONE; return this; }
        Builder inProgress() { category = StatusCategory.IN_PROGRESS; return this; }
        Builder resolution(WorkItemResolution r) { resolution = r; return this; }
        Builder level(int l) { level = l; return this; }
        Builder resolvedOn(LocalDate d) { resolvedOn = d; return this; }
        Builder estimate(long o, long r, long s) { original = o; remaining = r; spent = s; return this; }

        WorkloadRow build() {
            return new WorkloadRow(UUID.randomUUID(), "T-" + UUID.randomUUID().toString().substring(0, 4), "Việc",
                    level, category.name(), category, resolution, WorkItemPriority.MEDIUM, assignee, points,
                    original, remaining, spent, due, resolvedOn == null ? null : resolvedOn.atTime(10, 0));
        }
    }
}
