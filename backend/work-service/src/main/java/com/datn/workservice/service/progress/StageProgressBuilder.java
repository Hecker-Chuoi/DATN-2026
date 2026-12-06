package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.entity.Sprint;
import com.datn.workservice.entity.SprintReportSnapshot;
import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StageDisplayState;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Tiến độ từng chu kỳ (Sprint) của dự án (BR-G10…G14, trạng thái hiển thị BR-G §5.3, thứ tự BR-G20).
 * Chu kỳ đang chạy / dự kiến đếm bằng cùng ProgressCalculator với % dự án;
 * chu kỳ đã hoàn tất đọc số chốt trong snapshot.
 */
@Component
@RequiredArgsConstructor
public class StageProgressBuilder {

    public enum Source { LIVE, SNAPSHOT, ESTIMATED }

    private final ProgressCalculator calculator;

    public List<StageProgress> build(Collection<Sprint> sprints,
                                     Collection<ProgressRow> rows,
                                     Map<UUID, SprintReportSnapshot> snapshots,
                                     ProgressUnit unit,
                                     LocalDate today,
                                     int endingSoonDays,
                                     int pointsCoverageMinPercent) {
        return sprints.stream()
                .sorted(DISPLAY_ORDER)
                .map(s -> one(s, rows, snapshots.get(s.getId()), unit, today, endingSoonDays, pointsCoverageMinPercent))
                .toList();
    }

    /** "Kho việc": công việc cấp 0 chưa xong, chưa hủy và chưa xếp vào chu kỳ nào. */
    public int backlogCount(Collection<ProgressRow> rows) {
        return (int) rows.stream()
                .filter(r -> r.sprintId() == null && ProgressCalculator.isCountable(r) && !ProgressCalculator.isDone(r))
                .count();
    }

    private StageProgress one(Sprint s, Collection<ProgressRow> rows, SprintReportSnapshot snap,
                              ProgressUnit unit, LocalDate today, int endingSoonDays, int coverageMin) {
        LocalDate start = toDate(s.getStartDate());
        LocalDate end = toDate(s.getEndDate());
        List<ProgressRow> inStage = rows.stream().filter(r -> s.getId().equals(r.sprintId())).toList();

        int total;
        int done;
        BigDecimal pct;
        Source source;
        if (s.getState() == SprintState.CLOSED && snap != null) {
            // BR-G11: số chốt lúc hoàn tất, không đếm lại (việc dở đã bị chuyển đi).
            total = nz(snap.getTotalItems());
            done = nz(snap.getCompletedItems());
            boolean byPoints = unit == ProgressUnit.STORY_POINTS
                    && snap.getTotalStoryPoints() != null && snap.getTotalStoryPoints().signum() > 0;
            pct = byPoints
                    ? ProgressCalculator.percent(nzd(snap.getCompletedStoryPoints()), snap.getTotalStoryPoints())
                    : ProgressCalculator.percent(done, total);
            source = Source.SNAPSHOT;
        } else {
            ProgressMetrics m = calculator.measure(inStage, coverageMin);
            total = m.totalItems();
            done = m.doneItems();
            boolean byPoints = unit == ProgressUnit.STORY_POINTS && !m.pointsCoverageLow() && m.percentDonePoints() != null;
            pct = byPoints ? m.percentDonePoints() : m.percentDone();
            // BR-G12: chu kỳ đóng trước khi có snapshot thì chỉ là ước tính.
            source = s.getState() == SprintState.CLOSED ? Source.ESTIMATED : Source.LIVE;
        }

        Integer daysRemaining = null;
        BigDecimal timePercent = null;
        if (s.getState() == SprintState.ACTIVE && end != null) {
            daysRemaining = (int) ChronoUnit.DAYS.between(today, end);
            timePercent = timePercent(start, end, today);
        }

        return new StageProgress(s.getId(), s.getName(), s.getState(),
                displayState(s.getState(), end, today, endingSoonDays),
                start, end, total, done, total - done, pct, timePercent, daysRemaining, source);
    }

    /** BR-G §5.3. */
    static StageDisplayState displayState(SprintState state, LocalDate end, LocalDate today, int endingSoonDays) {
        if (state == SprintState.CLOSED) return StageDisplayState.COMPLETED;
        if (state == SprintState.ACTIVE) {
            if (end == null) return StageDisplayState.RUNNING;
            if (end.isBefore(today)) return StageDisplayState.OVERDUE;
            if (!end.isAfter(today.plusDays(endingSoonDays))) return StageDisplayState.ENDING_SOON;
            return StageDisplayState.RUNNING;
        }
        return end != null && end.isBefore(today) ? StageDisplayState.MISSED : StageDisplayState.PLANNED;
    }

    /** BR-G14: phần thời gian chu kỳ đã trôi qua, kẹp trong [0, 100]. */
    static BigDecimal timePercent(LocalDate start, LocalDate end, LocalDate today) {
        if (start == null || end == null || !end.isAfter(start)) return null;
        long span = ChronoUnit.DAYS.between(start, end);
        long passed = Math.max(0, Math.min(span, ChronoUnit.DAYS.between(start, today)));
        return BigDecimal.valueOf(passed * 100).divide(BigDecimal.valueOf(span), 1, RoundingMode.DOWN);
    }

    /** BR-G20: đang chạy → dự kiến (theo ngày bắt đầu) → đã hoàn tất (mới nhất trước). */
    private static final Comparator<Sprint> DISPLAY_ORDER = Comparator
            .comparingInt((Sprint s) -> switch (s.getState()) {
                case ACTIVE -> 0;
                case FUTURE -> 1;
                case CLOSED -> 2;
            })
            .thenComparing((Sprint s) -> s.getState() == SprintState.CLOSED ? null : s.getStartDate(),
                    Comparator.nullsLast(Comparator.<LocalDateTime>naturalOrder()))
            .thenComparing((Sprint s) -> s.getState() != SprintState.CLOSED ? null
                            : s.getCompletedDate() != null ? s.getCompletedDate() : s.getEndDate(),
                    Comparator.nullsLast(Comparator.<LocalDateTime>reverseOrder()));

    private static LocalDate toDate(LocalDateTime t) {
        return t == null ? null : t.toLocalDate();
    }

    private static int nz(Integer v) {
        return v == null ? 0 : v;
    }

    private static BigDecimal nzd(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    public record StageProgress(
            UUID id,
            String name,
            SprintState state,
            StageDisplayState displayState,
            LocalDate startDate,
            LocalDate endDate,
            int totalItems,
            int doneItems,
            int openItems,
            BigDecimal percentDone,
            BigDecimal timePercent,
            Integer daysRemaining,
            Source source) {
    }
}
