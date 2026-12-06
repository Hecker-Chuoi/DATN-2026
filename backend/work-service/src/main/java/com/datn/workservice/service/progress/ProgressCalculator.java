package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkItemResolution;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Phép tính % hoàn thành và hạn chót (BR-PG, BR-D). Lớp thuần: không I/O, nhận dữ liệu đã nạp.
 */
@Component
public class ProgressCalculator {

    private static final Set<WorkItemResolution> CANCELED = EnumSet.of(
            WorkItemResolution.WONT_DO,
            WorkItemResolution.DUPLICATE,
            WorkItemResolution.CANNOT_REPRODUCE,
            WorkItemResolution.INCOMPLETE);

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /** BR-PG03: nhóm DONE với kết quả "sẽ không làm / trùng / không tái hiện / chưa hoàn chỉnh". */
    public static boolean isCanceled(ProgressRow r) {
        return isCanceled(r.category(), r.resolution());
    }

    /** Cùng quy tắc BR-PG03 cho các projection khác ProgressRow (vd. WorkloadRow). */
    public static boolean isCanceled(StatusCategory category, WorkItemResolution resolution) {
        return category == StatusCategory.DONE && resolution != null && CANCELED.contains(resolution);
    }

    /** BR-PG04: nhóm DONE và không bị hủy (resolution NULL vẫn tính là xong). */
    public static boolean isDone(ProgressRow r) {
        return r.category() == StatusCategory.DONE && !isCanceled(r);
    }

    /** BR-PG01/PG02: chỉ công việc cấp 0 chưa bị hủy mới vào phép tính tiến độ. */
    public static boolean isCountable(ProgressRow r) {
        return r.level() == 0 && !isCanceled(r);
    }

    /** % hoàn thành cho một tập dòng bất kỳ (toàn dự án, một Hạng mục lớn, một chu kỳ). */
    public ProgressMetrics measure(Collection<ProgressRow> rows, int pointsCoverageMinPercent) {
        int total = 0, done = 0, inProgress = 0, todo = 0, canceled = 0, pointed = 0;
        BigDecimal totalPoints = BigDecimal.ZERO;
        BigDecimal donePoints = BigDecimal.ZERO;

        for (ProgressRow r : rows) {
            if (r.level() != 0) continue;
            if (isCanceled(r)) {
                canceled++;
                continue;
            }
            total++;
            BigDecimal points = r.storyPoints() != null ? r.storyPoints() : BigDecimal.ZERO;
            if (points.signum() > 0) pointed++;
            totalPoints = totalPoints.add(points);
            if (isDone(r)) {
                done++;
                donePoints = donePoints.add(points);
            } else if (r.category() == StatusCategory.IN_PROGRESS) {
                inProgress++;
            } else {
                todo++;
            }
        }

        boolean coverageLow = total == 0 || pointed * 100 < total * pointsCoverageMinPercent;
        return new ProgressMetrics(total, done, inProgress, todo, canceled,
                percent(done, total),
                totalPoints, donePoints,
                totalPoints.signum() > 0 ? percent(donePoints, totalPoints) : null,
                pointed, coverageLow);
    }

    /**
     * BR-D02…D06: quá hạn và sắp đến hạn, áp dụng cho công việc cấp 0 và công việc con.
     * Danh sách quá hạn sắp theo ưu tiên giảm dần rồi số ngày trễ giảm dần.
     */
    public OverdueStats overdue(Collection<ProgressRow> rows, LocalDate today, int dueSoonDays) {
        LocalDate soonLimit = today.plusDays(dueSoonDays);
        List<ProgressRow> open = rows.stream()
                .filter(r -> r.level() <= 0 && r.dueDate() != null && r.category() != StatusCategory.DONE)
                .toList();

        List<DueItem> overdue = open.stream()
                .filter(r -> r.dueDate().isBefore(today))
                .map(r -> DueItem.of(r, today))
                .sorted(Comparator.comparingInt((DueItem d) -> priorityRank(d.priority())).reversed()
                        .thenComparing(Comparator.comparingLong(DueItem::daysOverdue).reversed()))
                .toList();

        List<DueItem> dueSoon = open.stream()
                .filter(r -> !r.dueDate().isBefore(today) && !r.dueDate().isAfter(soonLimit))
                .map(r -> DueItem.of(r, today))
                .sorted(Comparator.comparing(DueItem::dueDate)
                        .thenComparing(Comparator.comparingInt((DueItem d) -> priorityRank(d.priority())).reversed()))
                .toList();

        int noDueDate = (int) rows.stream()
                .filter(r -> isCountable(r) && !isDone(r) && r.dueDate() == null)
                .count();
        return new OverdueStats(overdue, dueSoon, noDueDate);
    }

    public static boolean isHighPriority(WorkItemPriority p) {
        return p == WorkItemPriority.HIGH || p == WorkItemPriority.HIGHEST;
    }

    static int priorityRank(WorkItemPriority p) {
        return p == null ? WorkItemPriority.MEDIUM.ordinal() : p.ordinal();
    }

    /** BR-PG06: 1 chữ số thập phân, làm tròn xuống; BR-PG07: mẫu số 0 thì null. */
    public static BigDecimal percent(long part, long whole) {
        return whole == 0 ? null : percent(BigDecimal.valueOf(part), BigDecimal.valueOf(whole));
    }

    public static BigDecimal percent(BigDecimal part, BigDecimal whole) {
        if (whole == null || whole.signum() == 0) return null;
        return part.multiply(HUNDRED).divide(whole, 1, RoundingMode.DOWN);
    }

    public record ProgressMetrics(
            int totalItems,
            int doneItems,
            int inProgressItems,
            int todoItems,
            int canceledItems,
            BigDecimal percentDone,
            BigDecimal totalPoints,
            BigDecimal donePoints,
            BigDecimal percentDonePoints,
            int pointedItems,
            boolean pointsCoverageLow) {

        public int openItems() {
            return totalItems - doneItems;
        }
    }

    public record DueItem(
            UUID id,
            String code,
            String summary,
            WorkItemPriority priority,
            LocalDate dueDate,
            long daysOverdue,
            UUID assigneeId,
            int hierarchyLevel) {

        static DueItem of(ProgressRow r, LocalDate today) {
            long late = ChronoUnit.DAYS.between(r.dueDate(), today);
            return new DueItem(r.id(), r.code(), r.summary(), r.priority(), r.dueDate(),
                    Math.max(late, 0), r.assigneeId(), r.level());
        }
    }

    public record OverdueStats(List<DueItem> overdue, List<DueItem> dueSoon, int noDueDateCount) {
    }
}
