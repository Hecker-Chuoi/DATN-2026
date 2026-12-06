package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.SprintReportSnapshot;
import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StageDisplayState;
import com.datn.workservice.service.progress.StageProgressBuilder.Source;
import com.datn.workservice.service.progress.StageProgressBuilder.StageProgress;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static com.datn.workservice.service.progress.ProgressRows.subtask;
import static com.datn.workservice.service.progress.ProgressRows.task;
import static org.assertj.core.api.Assertions.assertThat;

class StageProgressBuilderTest {

    private static final LocalDate H = LocalDate.of(2026, 11, 9);
    private final StageProgressBuilder builder = new StageProgressBuilder(new ProgressCalculator());

    private static Sprint sprint(String name, SprintState state, LocalDate start, LocalDate end) {
        return Sprint.builder().id(UUID.randomUUID()).name(name).state(state)
                .startDate(start == null ? null : start.atStartOfDay())
                .endDate(end == null ? null : end.atTime(23, 59))
                .build();
    }

    private List<StageProgress> build(List<Sprint> sprints, List<ProgressRow> rows,
                                      Map<UUID, SprintReportSnapshot> snaps, ProgressUnit unit) {
        return builder.build(sprints, rows, snaps, unit, H, 7, 50);
    }

    @Test
    @DisplayName("BR-G10: chu kỳ đang chạy đếm theo BR-PG (bỏ việc con và việc hủy)")
    void activeCountsLikeProject() {
        Sprint s = sprint("GĐ1", SprintState.ACTIVE, H.minusDays(10), H.plusDays(2));
        List<ProgressRow> rows = List.of(
                task("A1").done().sprint(s.getId()).build(),
                task("A2").done().sprint(s.getId()).build(),
                task("A3").sprint(s.getId()).build(),
                task("A4").canceled().sprint(s.getId()).build(),
                subtask("S1").sprint(s.getId()).build(),
                task("other").build());

        StageProgress p = build(List.of(s), rows, Map.of(), ProgressUnit.ITEM_COUNT).get(0);

        assertThat(p.totalItems()).isEqualTo(3);
        assertThat(p.doneItems()).isEqualTo(2);
        assertThat(p.percentDone()).isEqualByComparingTo("66.6");
        assertThat(p.source()).isEqualTo(Source.LIVE);
        assertThat(p.daysRemaining()).isEqualTo(2);
        assertThat(p.timePercent()).isEqualByComparingTo("83.3"); // 10/12 ngày (BR-G14)
        assertThat(p.displayState()).isEqualTo(StageDisplayState.ENDING_SOON);
    }

    @Test
    @DisplayName("BR-G11: chu kỳ đã hoàn tất đọc snapshot, không đếm lại")
    void closedReadsSnapshot() {
        Sprint s = sprint("GĐ1", SprintState.CLOSED, H.minusDays(20), H.minusDays(5));
        SprintReportSnapshot snap = SprintReportSnapshot.builder().sprintId(s.getId())
                .totalItems(3).completedItems(2).build();
        List<ProgressRow> rows = List.of(
                task("A1").done().sprint(s.getId()).build(),
                task("A2").done().sprint(s.getId()).build());

        StageProgress p = build(List.of(s), rows, Map.of(s.getId(), snap), ProgressUnit.ITEM_COUNT).get(0);

        assertThat(p.percentDone()).isEqualByComparingTo("66.6");
        assertThat(p.totalItems()).isEqualTo(3);
        assertThat(p.source()).isEqualTo(Source.SNAPSHOT);
        assertThat(p.displayState()).isEqualTo(StageDisplayState.COMPLETED);
    }

    @Test
    @DisplayName("BR-G12: chu kỳ đã hoàn tất mà thiếu snapshot thì ước tính")
    void closedWithoutSnapshotIsEstimated() {
        Sprint s = sprint("Cũ", SprintState.CLOSED, H.minusDays(20), H.minusDays(5));
        StageProgress p = build(List.of(s), List.of(task("A").done().sprint(s.getId()).build()),
                Map.of(), ProgressUnit.ITEM_COUNT).get(0);

        assertThat(p.source()).isEqualTo(Source.ESTIMATED);
        assertThat(p.percentDone()).isEqualByComparingTo("100.0");
    }

    @Test
    @DisplayName("BR-G13: đơn vị điểm thì % chu kỳ tính theo điểm khi đủ độ phủ")
    void pointsUnit() {
        Sprint s = sprint("S1", SprintState.ACTIVE, H.minusDays(1), H.plusDays(13));
        List<ProgressRow> rows = List.of(
                task("A").points(8).done().sprint(s.getId()).build(),
                task("B").points(2).sprint(s.getId()).build());

        assertThat(build(List.of(s), rows, Map.of(), ProgressUnit.STORY_POINTS).get(0).percentDone())
                .isEqualByComparingTo("80.0");
        assertThat(build(List.of(s), rows, Map.of(), ProgressUnit.ITEM_COUNT).get(0).percentDone())
                .isEqualByComparingTo("50.0");
    }

    @Test
    @DisplayName("BR-G §5.3: đủ 6 trạng thái hiển thị đúng biên ngày")
    void displayStates() {
        assertThat(StageProgressBuilder.displayState(SprintState.CLOSED, H.minusDays(1), H, 7))
                .isEqualTo(StageDisplayState.COMPLETED);
        assertThat(StageProgressBuilder.displayState(SprintState.ACTIVE, H.minusDays(1), H, 7))
                .isEqualTo(StageDisplayState.OVERDUE);
        assertThat(StageProgressBuilder.displayState(SprintState.ACTIVE, H, H, 7))
                .isEqualTo(StageDisplayState.ENDING_SOON);
        assertThat(StageProgressBuilder.displayState(SprintState.ACTIVE, H.plusDays(7), H, 7))
                .isEqualTo(StageDisplayState.ENDING_SOON);
        assertThat(StageProgressBuilder.displayState(SprintState.ACTIVE, H.plusDays(8), H, 7))
                .isEqualTo(StageDisplayState.RUNNING);
        assertThat(StageProgressBuilder.displayState(SprintState.FUTURE, H.minusDays(1), H, 7))
                .isEqualTo(StageDisplayState.MISSED);
        assertThat(StageProgressBuilder.displayState(SprintState.FUTURE, H, H, 7))
                .isEqualTo(StageDisplayState.PLANNED);
    }

    @Test
    @DisplayName("BR-G20: đang chạy → dự kiến theo ngày bắt đầu → đã hoàn tất mới nhất trước")
    void displayOrder() {
        Sprint closedOld = sprint("closedOld", SprintState.CLOSED, H.minusDays(40), H.minusDays(30));
        closedOld.setCompletedDate(LocalDateTime.of(2026, 10, 10, 0, 0));
        Sprint closedNew = sprint("closedNew", SprintState.CLOSED, H.minusDays(30), H.minusDays(20));
        closedNew.setCompletedDate(LocalDateTime.of(2026, 10, 20, 0, 0));
        Sprint futureLate = sprint("futureLate", SprintState.FUTURE, H.plusDays(20), H.plusDays(30));
        Sprint futureSoon = sprint("futureSoon", SprintState.FUTURE, H.plusDays(5), H.plusDays(19));
        Sprint active = sprint("active", SprintState.ACTIVE, H.minusDays(5), H.plusDays(5));

        List<StageProgress> out = build(List.of(closedOld, futureLate, active, closedNew, futureSoon),
                List.of(), Map.of(), ProgressUnit.ITEM_COUNT);

        assertThat(out).extracting(StageProgress::name)
                .containsExactly("active", "futureSoon", "futureLate", "closedNew", "closedOld");
        assertThat(out.get(1).percentDone()).isNull(); // chu kỳ chưa có việc (BR-PG07)
    }

    @Test
    @DisplayName("Kho việc: chỉ đếm việc cấp 0 chưa xong, chưa xếp chu kỳ")
    void backlogCount() {
        UUID sprintId = UUID.randomUUID();
        int count = builder.backlogCount(List.of(
                task("a").build(),
                task("b").inProgress().build(),
                task("c").done().build(),
                task("d").canceled().build(),
                subtask("e").build(),
                task("f").sprint(sprintId).build()));
        assertThat(count).isEqualTo(2);
    }

    @Test
    @DisplayName("BR-G14: phần thời gian kẹp trong [0, 100]")
    void timePercentClamp() {
        assertThat(StageProgressBuilder.timePercent(H.plusDays(1), H.plusDays(11), H)).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(StageProgressBuilder.timePercent(H.minusDays(20), H.minusDays(10), H)).isEqualByComparingTo("100.0");
        assertThat(StageProgressBuilder.timePercent(H, H, H)).isNull();
    }
}
