package com.datn.workservice.service.progress;

import com.datn.workservice.dto.model.WorkloadRow;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.datn.workservice.enums.WorkloadRisk;
import lombok.Builder;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Phân tích tiến độ và cảnh báo nguy cơ chậm tiến độ của thành viên. Lớp thuần: không I/O.
 *
 * <ul>
 *   <li>Chỉ dùng công việc cấp 0 chưa hủy (cùng quy tắc phân hệ tiến độ) để không tính trùng cha / con.</li>
 *   <li>Khối lượng = Story Points; phần còn lại = điểm × (thời gian còn lại / ước lượng ban đầu) khi đã ghi nhận
 *       thời gian, ngược lại là toàn bộ điểm.</li>
 *   <li>Năng lực = điểm đã xong trong {@code historyDays} ngày gần nhất / số ngày làm việc (T2–T6) của cửa sổ;
 *       chưa đủ lịch sử thì dùng năng lực mặc định và ghi rõ trong lý do.</li>
 *   <li>DPR(d) = W(d) / C(d): W(d) là điểm còn lại của công việc có hạn ≤ d (kể cả đã quá hạn),
 *       C(d) là năng lực × số ngày làm việc từ hôm nay tới d (tối thiểu 1 ngày).</li>
 *   <li>Nguy cơ của một công việc = DPR tại chính hạn của nó, nên đã tính cả các việc phải xong trước đó.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class MemberWorkloadAnalyzer {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final WorkloadProperties props;

    public WorkloadAnalysis analyze(List<WorkloadRow> rows, LocalDate today, LocalDate projectStart) {
        List<WorkloadRow> countable = rows.stream()
                .filter(r -> r.level() == 0 && !ProgressCalculator.isCanceled(r.category(), r.resolution()))
                .toList();

        Map<UUID, List<WorkloadRow>> byAssignee = countable.stream()
                .filter(r -> r.assigneeId() != null)
                .collect(Collectors.groupingBy(WorkloadRow::assigneeId, LinkedHashMap::new, Collectors.toList()));

        List<MemberWorkload> members = byAssignee.entrySet().stream()
                .map(e -> analyzeMember(e.getKey(), e.getValue(), today, projectStart))
                .sorted(Comparator.comparingInt((MemberWorkload m) -> memberRank(m.level()))
                        .thenComparing(MemberWorkload::maxDpr, Comparator.nullsLast(Comparator.<BigDecimal>reverseOrder()))
                        .thenComparing(MemberWorkload::remainingPoints, Comparator.reverseOrder()))
                .toList();

        List<WorkloadRow> unassignedOpen = countable.stream()
                .filter(r -> r.assigneeId() == null && !isDone(r))
                .toList();
        double unassignedPoints = unassignedOpen.stream()
                .map(MemberWorkloadAnalyzer::remainingPoints)
                .filter(p -> p != null)
                .mapToDouble(Double::doubleValue).sum();
        int unassignedOverdue = (int) unassignedOpen.stream()
                .filter(r -> r.dueDate() != null && r.dueDate().isBefore(today)).count();

        return new WorkloadAnalysis(members,
                new Unassigned(unassignedOpen.size(), round(unassignedPoints), unassignedOverdue));
    }

    // ───────────────────────────── Một thành viên ─────────────────────────────

    MemberWorkload analyzeMember(UUID userId, List<WorkloadRow> mine, LocalDate today, LocalDate projectStart) {
        List<WorkloadRow> open = mine.stream().filter(r -> !isDone(r)).toList();
        int done = mine.size() - open.size();
        int inProgress = (int) open.stream().filter(r -> r.category() == StatusCategory.IN_PROGRESS).count();

        Capacity cap = capacity(mine, today, projectStart);

        // Các công việc có cả điểm lẫn hạn mới tạo áp lực tại một mốc cụ thể.
        List<WorkloadRow> dated = open.stream()
                .filter(r -> r.storyPoints() != null && r.dueDate() != null)
                .sorted(Comparator.comparing(WorkloadRow::dueDate))
                .toList();
        TreeSet<LocalDate> deadlines = new TreeSet<>();
        for (WorkloadRow r : dated) {
            deadlines.add(r.dueDate().isBefore(today) ? today : r.dueDate());
        }

        TreeMap<LocalDate, DprPoint> timeline = new TreeMap<>();
        for (LocalDate d : deadlines) {
            double w = dated.stream()
                    .filter(r -> !r.dueDate().isAfter(d))
                    .mapToDouble(MemberWorkloadAnalyzer::remainingPoints).sum();
            double c = cap.pointsPerDay() * Math.max(1, workingDays(today, d));
            timeline.put(d, new DprPoint(d, round(w), round(c), round(w / c)));
        }
        DprPoint peak = timeline.values().stream()
                .max(Comparator.comparing(DprPoint::dpr)
                        .thenComparing(DprPoint::date, Comparator.reverseOrder()))
                .orElse(null);

        // Nguy cơ từng công việc.
        Map<WorkloadRisk, Double> pointsByRisk = new EnumMap<>(WorkloadRisk.class);
        for (WorkloadRisk k : List.of(WorkloadRisk.SAFE, WorkloadRisk.WATCH, WorkloadRisk.HIGH,
                WorkloadRisk.OVERDUE, WorkloadRisk.NO_DUE_DATE)) {
            pointsByRisk.put(k, 0d);
        }
        List<TaskRisk> tasks = new ArrayList<>();
        for (WorkloadRow r : open) {
            Double remaining = remainingPoints(r);
            BigDecimal dpr = null;
            WorkloadRisk risk;
            if (r.dueDate() != null && r.dueDate().isBefore(today)) {
                risk = WorkloadRisk.OVERDUE;
            } else if (r.dueDate() == null) {
                risk = WorkloadRisk.NO_DUE_DATE;
            } else if (remaining == null) {
                risk = WorkloadRisk.UNESTIMATED;
            } else {
                dpr = timeline.get(r.dueDate()).dpr();
                risk = classify(dpr.doubleValue());
                if (risk == WorkloadRisk.SAFE && r.category() == StatusCategory.TODO && remaining > 0
                        && workingDays(today, r.dueDate()) <= props.notStartedWarnDays()) {
                    risk = WorkloadRisk.WATCH; // sắp tới hạn mà chưa bắt đầu
                }
            }
            if (remaining != null && pointsByRisk.containsKey(risk)) {
                pointsByRisk.merge(risk, remaining, Double::sum);
            }
            long late = r.dueDate() != null && r.dueDate().isBefore(today)
                    ? ChronoUnit.DAYS.between(r.dueDate(), today) : 0;
            tasks.add(new TaskRisk(r.id(), r.code(), r.summary(), r.priority(), r.statusName(), r.category(),
                    r.dueDate(), r.storyPoints(), remaining == null ? null : round(remaining),
                    r.storyPoints() != null, dpr, risk, late));
        }
        tasks.sort(Comparator.comparing(TaskRisk::dueDate, Comparator.nullsLast(Comparator.<LocalDate>naturalOrder()))
                .thenComparing(Comparator.comparingInt((TaskRisk t) -> ProgressCalculator.priorityRank(t.priority()))
                        .reversed()));

        int overdue = count(tasks, WorkloadRisk.OVERDUE);
        int high = count(tasks, WorkloadRisk.HIGH);
        int watch = count(tasks, WorkloadRisk.WATCH);
        int unestimated = (int) tasks.stream().filter(t -> !t.estimated()).count();
        int noDue = count(tasks, WorkloadRisk.NO_DUE_DATE);
        double remainingTotal = pointsByRisk.values().stream().mapToDouble(Double::doubleValue).sum();

        BigDecimal maxDpr = peak == null ? null : peak.dpr();
        WorkloadRisk level;
        if (overdue > 0) level = WorkloadRisk.OVERDUE;
        else if (high > 0 || (maxDpr != null && maxDpr.doubleValue() > props.highRatio())) level = WorkloadRisk.HIGH;
        else if (watch > 0 || (maxDpr != null && maxDpr.doubleValue() > props.watchRatio())) level = WorkloadRisk.WATCH;
        else level = WorkloadRisk.SAFE;

        Map<WorkloadRisk, BigDecimal> roundedPoints = new LinkedHashMap<>();
        pointsByRisk.forEach((k, v) -> roundedPoints.put(k, round(v)));

        return MemberWorkload.builder()
                .userId(userId)
                .level(level)
                .totalItems(mine.size())
                .doneItems(done)
                .inProgressItems(inProgress)
                .todoItems(open.size() - inProgress)
                .openItems(open.size())
                .overdueItems(overdue)
                .highRiskItems(high)
                .watchItems(watch)
                .unestimatedItems(unestimated)
                .noDueDateItems(noDue)
                .remainingPoints(round(remainingTotal))
                .pointsByRisk(roundedPoints)
                .capacityPerDay(round(cap.pointsPerDay()))
                .capacitySource(cap.source())
                .historyPoints(round(cap.historyPoints()))
                .historyItems(cap.historyItems())
                .maxDpr(maxDpr)
                .maxDprDate(peak == null ? null : peak.date())
                .reasons(reasons(peak, tasks, pointsByRisk, overdue, high, unestimated, noDue, cap))
                .timeline(new ArrayList<>(timeline.values()))
                .tasks(tasks)
                .build();
    }

    private WorkloadRisk classify(double dpr) {
        if (dpr > props.highRatio()) return WorkloadRisk.HIGH;
        if (dpr > props.watchRatio()) return WorkloadRisk.WATCH;
        return WorkloadRisk.SAFE;
    }

    /** Năng suất lịch sử: điểm đã xong trong cửa sổ [today - historyDays, today - 1] / số ngày làm việc. */
    Capacity capacity(List<WorkloadRow> mine, LocalDate today, LocalDate projectStart) {
        LocalDate from = today.minusDays(props.historyDays());
        if (projectStart != null && projectStart.isAfter(from)) from = projectStart;
        LocalDate to = today.minusDays(1);
        LocalDate start = from;

        List<WorkloadRow> finished = mine.stream()
                .filter(r -> isDone(r) && r.resolvedAt() != null
                        && r.storyPoints() != null && r.storyPoints().signum() > 0)
                .filter(r -> {
                    LocalDate d = r.resolvedAt().toLocalDate();
                    return !d.isBefore(start) && !d.isAfter(to);
                })
                .toList();
        double points = finished.stream().mapToDouble(r -> r.storyPoints().doubleValue()).sum();
        long days = workingDays(start, to);

        if (finished.size() >= props.minHistoryItems() && days > 0 && points > 0) {
            return new Capacity(points / days, CapacitySource.HISTORY, points, finished.size());
        }
        return new Capacity(props.defaultPointsPerDay(), CapacitySource.DEFAULT, points, finished.size());
    }

    private List<String> reasons(DprPoint peak, List<TaskRisk> tasks, Map<WorkloadRisk, Double> pointsByRisk,
                                 int overdue, int high, int unestimated, int noDue, Capacity cap) {
        List<String> out = new ArrayList<>();
        if (peak != null && peak.dpr().doubleValue() > props.watchRatio()) {
            out.add("Đến " + peak.date().format(DAY) + " cần xử lý " + fmt(peak.workload())
                    + " điểm nhưng năng lực dự kiến chỉ khoảng " + fmt(peak.capacity())
                    + " điểm (năng suất " + fmt(peak.dpr()) + ").");
        }
        if (overdue > 0) {
            out.add(overdue + " công việc đã quá hạn, còn " + fmt(round(pointsByRisk.get(WorkloadRisk.OVERDUE)))
                    + " điểm chưa xong.");
        }
        if (high > 0) {
            out.add(high + " công việc có khối lượng vượt năng lực dự kiến trước hạn chót.");
        }
        if (unestimated > 0) {
            out.add(unestimated + " công việc chưa ước lượng điểm nên chưa được tính vào áp lực.");
        }
        if (noDue > 0) {
            out.add(noDue + " công việc chưa có hạn chót, cần bổ sung để đánh giá.");
        }
        if (cap.source() == CapacitySource.DEFAULT) {
            out.add("Chưa đủ lịch sử hoàn thành (cần ít nhất " + props.minHistoryItems()
                    + " công việc có điểm trong " + props.historyDays() + " ngày), tạm dùng năng lực mặc định "
                    + fmt(round(cap.pointsPerDay())) + " điểm/ngày.");
        }
        if (out.isEmpty() || (out.size() == 1 && cap.source() == CapacitySource.DEFAULT)) {
            out.add(0, tasks.isEmpty()
                    ? "Không còn công việc đang mở."
                    : "Khối lượng còn lại nằm trong năng lực dự kiến.");
        }
        return out;
    }

    // ───────────────────────────── Tiện ích ─────────────────────────────

    private static boolean isDone(WorkloadRow r) {
        return r.category() == StatusCategory.DONE;
    }

    /** Điểm còn lại; null nếu chưa ước lượng (khác với 0 điểm). */
    static Double remainingPoints(WorkloadRow r) {
        if (r.storyPoints() == null) return null;
        double sp = r.storyPoints().doubleValue();
        long original = nz(r.originalEstimateSeconds());
        long remaining = nz(r.remainingEstimateSeconds());
        long spent = nz(r.timeSpentSeconds());
        if (original > 0 && (remaining > 0 || spent > 0)) {
            return sp * Math.min(1.0, (double) remaining / original);
        }
        return sp;
    }

    /** Số ngày làm việc (thứ Hai – thứ Sáu) trong đoạn [from, to], tính cả hai đầu. */
    static long workingDays(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) return 0;
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        long weeks = days / 7;
        long count = weeks * 5;
        for (LocalDate d = from.plusDays(weeks * 7); !d.isAfter(to); d = d.plusDays(1)) {
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY) count++;
        }
        return count;
    }

    private static int count(List<TaskRisk> tasks, WorkloadRisk risk) {
        return (int) tasks.stream().filter(t -> t.risk() == risk).count();
    }

    private static int memberRank(WorkloadRisk r) {
        return switch (r) {
            case OVERDUE -> 0;
            case HIGH -> 1;
            case WATCH -> 2;
            default -> 3;
        };
    }

    private static long nz(Long v) {
        return v == null ? 0 : v;
    }

    private static BigDecimal round(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }

    private static String fmt(BigDecimal v) {
        return v.stripTrailingZeros().toPlainString().replace('.', ',');
    }

    // ───────────────────────────── Kết quả ─────────────────────────────

    public enum CapacitySource { HISTORY, DEFAULT }

    record Capacity(double pointsPerDay, CapacitySource source, double historyPoints, int historyItems) {
    }

    public record DprPoint(LocalDate date, BigDecimal workload, BigDecimal capacity, BigDecimal dpr) {
    }

    public record TaskRisk(
            UUID id,
            String code,
            String summary,
            WorkItemPriority priority,
            String statusName,
            StatusCategory category,
            LocalDate dueDate,
            BigDecimal storyPoints,
            BigDecimal remainingPoints,
            boolean estimated,
            BigDecimal dpr,
            WorkloadRisk risk,
            long daysOverdue) {
    }

    @Builder(toBuilder = true)
    public record MemberWorkload(
            UUID userId,
            String displayName,
            WorkloadRisk level,
            int totalItems,
            int doneItems,
            int inProgressItems,
            int todoItems,
            int openItems,
            int overdueItems,
            int highRiskItems,
            int watchItems,
            int unestimatedItems,
            int noDueDateItems,
            BigDecimal remainingPoints,
            Map<WorkloadRisk, BigDecimal> pointsByRisk,
            BigDecimal capacityPerDay,
            CapacitySource capacitySource,
            BigDecimal historyPoints,
            int historyItems,
            BigDecimal maxDpr,
            LocalDate maxDprDate,
            List<String> reasons,
            List<DprPoint> timeline,
            List<TaskRisk> tasks) {
    }

    public record Unassigned(int openItems, BigDecimal remainingPoints, int overdueItems) {
    }

    public record WorkloadAnalysis(List<MemberWorkload> members, Unassigned unassigned) {
    }
}
