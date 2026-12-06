package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;
import com.datn.workservice.service.progress.ProgressCalculator.OverdueStats;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static com.datn.workservice.service.progress.ProgressRows.epic;
import static com.datn.workservice.service.progress.ProgressRows.subtask;
import static com.datn.workservice.service.progress.ProgressRows.task;
import static org.assertj.core.api.Assertions.assertThat;

class ProgressCalculatorTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 9);
    private final ProgressCalculator calc = new ProgressCalculator();

    @Test
    @DisplayName("BR-PG02: Hạng mục lớn và công việc con không vào phép tính")
    void excludesEpicsAndSubtasks() {
        List<ProgressRow> rows = List.of(
                epic("E1").done().build(),
                task("T1").done().build(),
                task("T2").build(),
                subtask("S1").done().build(),
                subtask("S2").done().build());

        ProgressMetrics m = calc.measure(rows, 50);

        assertThat(m.totalItems()).isEqualTo(2);
        assertThat(m.doneItems()).isEqualTo(1);
        assertThat(m.percentDone()).isEqualByComparingTo("50.0");
    }

    @Test
    @DisplayName("BR-PG03: việc hủy bị loại khỏi tử và mẫu nhưng vẫn đếm riêng (ví dụ 12/28 = 42,8%)")
    void canceledExcludedButCounted() {
        List<ProgressRow> rows = new ArrayList<>();
        for (int i = 0; i < 12; i++) rows.add(task("D" + i).done().build());
        rows.add(task("X1").done().resolution(WorkItemResolution.DUPLICATE).build());
        rows.add(task("X2").done().resolution(WorkItemResolution.DUPLICATE).build());
        for (int i = 0; i < 16; i++) rows.add(task("O" + i).build());

        ProgressMetrics m = calc.measure(rows, 50);

        assertThat(m.totalItems()).isEqualTo(28);
        assertThat(m.canceledItems()).isEqualTo(2);
        assertThat(m.percentDone()).isEqualByComparingTo("42.8");
    }

    @Test
    @DisplayName("BR-PG04: nhóm DONE với resolution NULL hoặc FIXED vẫn là đã xong")
    void nullResolutionCountsAsDone() {
        ProgressMetrics m = calc.measure(List.of(
                task("A").done().build(),
                task("B").done().resolution(WorkItemResolution.FIXED).build()), 50);

        assertThat(m.doneItems()).isEqualTo(2);
        assertThat(m.percentDone()).isEqualByComparingTo("100.0");
    }

    @Test
    @DisplayName("BR-PG07: không có việc tính tiến độ thì percentDone = null")
    void emptyGivesNull() {
        ProgressMetrics m = calc.measure(List.of(epic("E").build(), task("X").canceled().build()), 50);

        assertThat(m.totalItems()).isZero();
        assertThat(m.percentDone()).isNull();
    }

    @Test
    @DisplayName("BR-PG06: làm tròn xuống, 299/300 không thành 100%")
    void roundsDown() {
        List<ProgressRow> rows = new ArrayList<>();
        for (int i = 0; i < 299; i++) rows.add(task("D" + i).done().build());
        rows.add(task("open").build());

        assertThat(calc.measure(rows, 50).percentDone()).isEqualByComparingTo("99.6");
        assertThat(ProgressCalculator.percent(2, 3)).isEqualByComparingTo("66.6");
    }

    @Test
    @DisplayName("BR-PG08: dưới 50% việc có điểm thì cờ pointsCoverageLow bật")
    void pointsCoverage() {
        ProgressMetrics low = calc.measure(List.of(
                task("A").points(5).done().build(),
                task("B").build(),
                task("C").build()), 50);
        ProgressMetrics ok = calc.measure(List.of(
                task("A").points(5).done().build(),
                task("B").points(3).build()), 50);

        assertThat(low.pointsCoverageLow()).isTrue();
        assertThat(ok.pointsCoverageLow()).isFalse();
        assertThat(ok.totalPoints()).isEqualByComparingTo(BigDecimal.valueOf(8));
        assertThat(ok.percentDonePoints()).isEqualByComparingTo("62.5");
    }

    @Test
    @DisplayName("Đếm Đang làm / Cần làm theo nhóm trạng thái")
    void distribution() {
        ProgressMetrics m = calc.measure(List.of(
                task("A").inProgress().build(),
                task("B").todo().build(),
                task("C").done().build()), 50);

        assertThat(m.inProgressItems()).isEqualTo(1);
        assertThat(m.todoItems()).isEqualTo(1);
        assertThat(m.openItems()).isEqualTo(2);
    }

    @Test
    @DisplayName("BR-D02/D03: biên quá hạn là hôm qua, biên sắp đến hạn là hôm nay và hôm nay + 7")
    void overdueBoundaries() {
        List<ProgressRow> rows = List.of(
                task("yesterday").due(TODAY.minusDays(1)).build(),
                task("today").due(TODAY).build(),
                task("plus7").due(TODAY.plusDays(7)).build(),
                task("plus8").due(TODAY.plusDays(8)).build(),
                task("doneLate").done().due(TODAY.minusDays(3)).build(),
                subtask("subLate").due(TODAY.minusDays(2)).build(),
                epic("epicLate").due(TODAY.minusDays(2)).build(),
                task("noDue").build());

        OverdueStats s = calc.overdue(rows, TODAY, 7);

        assertThat(s.overdue()).extracting(ProgressCalculator.DueItem::summary)
                .containsExactlyInAnyOrder("yesterday", "subLate");
        assertThat(s.dueSoon()).extracting(ProgressCalculator.DueItem::summary)
                .containsExactly("today", "plus7");
        assertThat(s.noDueDateCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("BR-D04: quá hạn sắp theo ưu tiên giảm dần rồi số ngày trễ giảm dần")
    void overdueOrdering() {
        List<ProgressRow> rows = List.of(
                task("medOld").due(TODAY.minusDays(10)).build(),
                task("highNew").priority(WorkItemPriority.HIGH).due(TODAY.minusDays(1)).build(),
                task("highOld").priority(WorkItemPriority.HIGH).due(TODAY.minusDays(5)).build());

        OverdueStats s = calc.overdue(rows, TODAY, 7);

        assertThat(s.overdue()).extracting(ProgressCalculator.DueItem::summary)
                .containsExactly("highOld", "highNew", "medOld");
        assertThat(s.overdue().get(0).daysOverdue()).isEqualTo(5);
    }

    @Test
    @DisplayName("BR-D06: việc đã hủy không bao giờ quá hạn")
    void canceledNeverOverdue() {
        OverdueStats s = calc.overdue(List.of(task("X").canceled().due(TODAY.minusDays(3)).build()), TODAY, 7);
        assertThat(s.overdue()).isEmpty();
    }
}
