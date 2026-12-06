package com.datn.workservice.service.progress;

import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.ProjectHealth;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StageDisplayState;
import com.datn.workservice.service.progress.HealthEvaluator.HealthInput;
import com.datn.workservice.service.progress.HealthEvaluator.HealthResult;
import com.datn.workservice.service.progress.HealthEvaluator.StageSignal;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Một test cho mỗi luật 1–12 của bảng BR-H (tài liệu 2 §4.2) cùng các quy tắc BR-H01…H05.
 * Lịch mặc định giống KB-02: bắt đầu H − 40, kết thúc H + 50 nên kỳ vọng = 40/90 = 44,4%.
 */
class HealthEvaluatorTest {

    private static final LocalDate H = LocalDate.of(2026, 11, 9);
    private final HealthEvaluator evaluator = new HealthEvaluator(ProgressProperties.defaults());

    // ───────────── dựng đầu vào ─────────────

    private static ProgressMetrics m(int total, int done) {
        return new ProgressMetrics(total, done, 0, total - done, 0,
                ProgressCalculator.percent(done, total),
                BigDecimal.ZERO, BigDecimal.ZERO, null, 0, true);
    }

    private static final class In {
        boolean template;
        ProgressMetrics metrics = m(10, 0);
        ProgressUnit unit = ProgressUnit.ITEM_COUNT;
        LocalDate start = H.minusDays(40);
        LocalDate end = H.plusDays(50);
        int overdue;
        int overdueHigh;
        String topHigh;
        int noDue;
        List<StageSignal> stages = List.of();

        In metrics(int total, int done) { this.metrics = m(total, done); return this; }
        In end(LocalDate end) { this.end = end; return this; }
        In start(LocalDate start) { this.start = start; return this; }
        In overdue(int n) { this.overdue = n; return this; }
        In high(int n, String top) { this.overdueHigh = n; this.topHigh = top; return this; }
        In stages(StageSignal... s) { this.stages = List.of(s); return this; }

        HealthInput build() {
            return new HealthInput(template, metrics, unit, start, end, H, overdue, overdueHigh, topHigh, noDue, stages);
        }
    }

    private static In in() {
        return new In();
    }

    private HealthResult eval(In in) {
        return evaluator.evaluate(in.build());
    }

    private static StageSignal active(String name, LocalDate end, int daysRemaining, double pct, int open) {
        StageDisplayState ds = StageProgressBuilder.displayState(SprintState.ACTIVE, end, H, 7);
        return new StageSignal(name, SprintState.ACTIVE, ds, end, daysRemaining, BigDecimal.valueOf(pct), open);
    }

    // ───────────── 12 luật ─────────────

    @Nested
    @DisplayName("Bảng luật BR-H")
    class Rules {

        @Test
        @DisplayName("Luật 1: không có việc tính tiến độ → NO_DATA")
        void rule1() {
            HealthResult r = eval(in().metrics(0, 0));
            assertThat(r.level()).isEqualTo(ProjectHealth.NO_DATA);
            assertThat(r.reasons()).containsExactly("Dự án chưa có công việc nào để đánh giá.");
        }

        @Test
        @DisplayName("Luật 2: không còn việc mở → COMPLETED")
        void rule2() {
            HealthResult r = eval(in().metrics(9, 9).end(H.minusDays(3)));
            assertThat(r.level()).isEqualTo(ProjectHealth.COMPLETED);
            assertThat(r.reasons()).containsExactly("Tất cả 9 công việc đã hoàn thành.");
        }

        @Test
        @DisplayName("Luật 3: đã qua ngày kết thúc dự án → OFF_TRACK")
        void rule3() {
            HealthResult r = eval(in().metrics(9, 6).end(H.minusDays(1)));
            assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
            assertThat(r.reasons().get(0)).isEqualTo("Đã quá hạn dự án 1 ngày, còn 3 công việc chưa xong.");
        }

        @Test
        @DisplayName("Luật 4: chậm hơn 25 điểm % → OFF_TRACK (KB-02 bước 1)")
        void rule4() {
            HealthResult r = eval(in().metrics(10, 0));
            assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
            assertThat(r.reasons().get(0)).isEqualTo("Chậm 44 điểm % so với lịch (đạt 0%, kỳ vọng 44%).");
            assertThat(r.expectedPercent()).isEqualByComparingTo("44.4");
        }

        @Test
        @DisplayName("Luật 5: ≥ 25% việc mở đã quá hạn → OFF_TRACK (KB-02 bước 6)")
        void rule5() {
            HealthResult r = eval(in().metrics(9, 4).overdue(2).high(1, "T6"));
            assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
            assertThat(r.reasons().get(0)).isEqualTo("2/5 công việc chưa xong đã quá hạn.");
        }

        @Test
        @DisplayName("Luật 6: chu kỳ đang chạy đã quá ngày kết thúc → OFF_TRACK")
        void rule6ActiveOverdue() {
            HealthResult r = eval(in().metrics(9, 4).stages(active("Giai đoạn 1", H.minusDays(3), -3, 50, 2)));
            assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
            assertThat(r.reasons().get(0)).isEqualTo("Chu kỳ 'Giai đoạn 1' đã quá hạn 3 ngày, còn 2 việc chưa xong.");
        }

        @Test
        @DisplayName("Luật 6: chu kỳ dự kiến đã lỡ lịch → OFF_TRACK")
        void rule6Missed() {
            StageSignal missed = new StageSignal("Giai đoạn 2", SprintState.FUTURE, StageDisplayState.MISSED,
                    H.minusDays(1), null, BigDecimal.ZERO, 3);
            HealthResult r = eval(in().metrics(9, 4).stages(missed));
            assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
            assertThat(r.reasons().get(0)).startsWith("Chu kỳ 'Giai đoạn 2' đã lỡ lịch");
        }

        @Test
        @DisplayName("Luật 7: chậm 10–25 điểm % → AT_RISK")
        void rule7() {
            HealthResult r = eval(in().metrics(10, 3)); // 30% so với 44,4%
            assertThat(r.level()).isEqualTo(ProjectHealth.AT_RISK);
            assertThat(r.reasons().get(0)).isEqualTo("Chậm 14 điểm % so với lịch.");
        }

        @Test
        @DisplayName("Luật 8: có việc ưu tiên Cao quá hạn → AT_RISK (KB-02 bước 5)")
        void rule8() {
            HealthResult r = eval(in().metrics(9, 4).overdue(1).high(1, "T6"));
            assertThat(r.level()).isEqualTo(ProjectHealth.AT_RISK);
            assertThat(r.reasons().get(0)).isEqualTo("1 công việc ưu tiên Cao đã quá hạn: 'T6'.");
        }

        @Test
        @DisplayName("Luật 9: có việc quá hạn → AT_RISK")
        void rule9() {
            HealthResult r = eval(in().metrics(9, 4).overdue(1));
            assertThat(r.level()).isEqualTo(ProjectHealth.AT_RISK);
            assertThat(r.reasons()).containsExactly("1 công việc đã quá hạn.");
        }

        @Test
        @DisplayName("Luật 10: còn ≤ 7 ngày đến hạn mà chưa đạt 90% → AT_RISK")
        void rule10() {
            HealthResult r = eval(in().start(H.minusDays(85)).end(H.plusDays(5)).metrics(9, 8)); // 88,8% vs 94,4%
            assertThat(r.level()).isEqualTo(ProjectHealth.AT_RISK);
            assertThat(r.reasons().get(0)).isEqualTo("Còn 5 ngày đến hạn dự án nhưng mới đạt 88%.");
        }

        @Test
        @DisplayName("Luật 11: chu kỳ đang chạy còn ≤ 7 ngày mà dưới 70% → AT_RISK")
        void rule11() {
            HealthResult r = eval(in().metrics(9, 4).stages(active("Giai đoạn 2", H.plusDays(2), 2, 33.3, 4)));
            assertThat(r.level()).isEqualTo(ProjectHealth.AT_RISK);
            assertThat(r.reasons().get(0)).isEqualTo("Chu kỳ 'Giai đoạn 2' còn 2 ngày, mới đạt 33%.");
        }

        @Test
        @DisplayName("Luật 12: còn lại → ON_TRACK (KB-02 bước 2)")
        void rule12() {
            HealthResult r = eval(in().metrics(9, 4));
            assertThat(r.level()).isEqualTo(ProjectHealth.ON_TRACK);
            assertThat(r.reasons()).containsExactly("Đạt 44%, kỳ vọng 44%. Không có việc quá hạn.");
            assertThat(r.scheduleGap()).isEqualByComparingTo("0.0");
        }
    }

    // ───────────── BR-H01…H05 ─────────────

    @Test
    @DisplayName("Thứ tự ưu tiên: luật 3 thắng luật 8, luật 8 thành lý do phụ (BR-H01)")
    void orderAndExtraReasons() {
        HealthResult r = eval(in().metrics(9, 6).end(H.minusDays(1)).overdue(1).high(1, "T6"));
        assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
        assertThat(r.reasons().get(0)).startsWith("Đã quá hạn dự án");
        assertThat(r.reasons()).contains("1 công việc ưu tiên Cao đã quá hạn: 'T6'.");
    }

    @Test
    @DisplayName("BR-H01: tối đa 3 lý do phụ")
    void atMostThreeExtras() {
        HealthResult r = eval(in().metrics(10, 0).end(H.minusDays(1)).overdue(5).high(2, "A")
                .stages(active("C1", H.minusDays(2), -2, 0, 4)));
        assertThat(r.reasons()).hasSize(4);
    }

    @Test
    @DisplayName("Luật cùng chủ đề không lặp lý do: luật 5 đã nêu việc quá hạn thì bỏ luật 9")
    void sameTopicNotRepeated() {
        HealthResult r = eval(in().metrics(10, 0).overdue(4));
        assertThat(r.level()).isEqualTo(ProjectHealth.OFF_TRACK);
        assertThat(r.reasons()).contains("4/10 công việc chưa xong đã quá hạn.");
        assertThat(r.reasons()).doesNotContain("4 công việc đã quá hạn.");
    }

    @Test
    @DisplayName("Đã quá hạn dự án thì không thêm lý do 'Còn N ngày đến hạn' (luật 10)")
    void projectEndNotRepeated() {
        HealthResult r = eval(in().metrics(9, 6).end(H.minusDays(1)));
        assertThat(r.reasons()).noneMatch(s -> s.startsWith("Còn "));
    }

    @Test
    @DisplayName("BR-H02: thiếu ngày kết thúc thì bỏ luật thời gian và thêm ghi chú")
    void noEndDate() {
        HealthResult r = eval(in().metrics(10, 0).end(null));
        assertThat(r.level()).isEqualTo(ProjectHealth.ON_TRACK);
        assertThat(r.expectedPercent()).isNull();
        assertThat(r.reasons()).containsExactly("Đạt 0%. Không có việc quá hạn.");
        assertThat(r.notes()).contains("Dự án chưa đặt ngày kết thúc nên chỉ đánh giá theo hạn chót công việc.");
    }

    @Test
    @DisplayName("BR-H03: trước ngày bắt đầu thì kỳ vọng = 0")
    void beforeStart() {
        HealthResult r = eval(in().start(H.plusDays(5)).end(H.plusDays(50)).metrics(10, 0));
        assertThat(r.expectedPercent()).isEqualByComparingTo("0.0");
        assertThat(r.level()).isEqualTo(ProjectHealth.ON_TRACK);
    }

    @Test
    @DisplayName("BR-H05: dự án mẫu không tính tình trạng")
    void template() {
        In in = in().metrics(10, 0);
        in.template = true;
        HealthResult r = eval(in);
        assertThat(r.level()).isEqualTo(ProjectHealth.NO_DATA);
        assertThat(r.reasons()).containsExactly("Dự án mẫu không theo dõi tiến độ.");
    }

    @Test
    @DisplayName("BR-PG08: đơn vị điểm nhưng thiếu điểm thì đo theo số việc kèm ghi chú")
    void pointsFallback() {
        In in = in().metrics(9, 4);
        in.unit = ProgressUnit.STORY_POINTS;
        HealthResult r = eval(in);
        assertThat(r.measuredBy()).isEqualTo(ProgressUnit.ITEM_COUNT);
        assertThat(r.notes()).contains("Nhiều công việc chưa ước lượng điểm nên đang đo theo số lượng.");
    }

    @Test
    @DisplayName("BR-D05: hơn nửa việc mở chưa có hạn chót thì thêm ghi chú")
    void noDueDateNote() {
        In in = in().metrics(9, 4);
        in.noDue = 3;
        assertThat(eval(in).notes())
                .contains("Nhiều công việc chưa có hạn chót, đánh giá tình trạng có thể chưa chính xác.");
    }
}
