package com.datn.workservice.service.progress;

import com.datn.workservice.enums.ProgressUnit;
import com.datn.workservice.enums.ProjectHealth;
import com.datn.workservice.enums.SprintState;
import com.datn.workservice.enums.StageDisplayState;
import com.datn.workservice.service.progress.ProgressCalculator.ProgressMetrics;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;

/**
 * Tình trạng dự án theo bậc thang luật BR-H (tài liệu 2 §4.2): xét từ trên xuống, luật đầu tiên khớp
 * quyết định tình trạng; các luật xấu khác cũng khớp được gom làm lý do phụ (tối đa 3, BR-H01).
 * Các luật cùng {@code topic} (vd. luật 5 và 9 cùng nói về việc quá hạn) chỉ góp một lý do.
 * Thứ tự luật là dữ liệu (danh sách {@link Rule}) để mỗi dòng có đúng một unit test.
 */
@Component
@RequiredArgsConstructor
public class HealthEvaluator {

    private static final int MAX_EXTRA_REASONS = 3;
    private static final DateTimeFormatter VN_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /** Chủ đề lý do: luật cùng chủ đề không lặp lại làm lý do phụ. */
    private static final String T_PROJECT_END = "PROJECT_END";
    private static final String T_GAP = "SCHEDULE_GAP";
    private static final String T_OVERDUE = "OVERDUE";

    private final ProgressProperties props;

    public HealthResult evaluate(HealthInput in) {
        if (in.template()) {
            return new HealthResult(ProjectHealth.NO_DATA, List.of("Dự án mẫu không theo dõi tiến độ."), List.of(),
                    null, null, null, null, in.unit());
        }

        Ctx c = new Ctx(in);
        List<Rule> rules = rules();

        int first = -1;
        for (int i = 0; i < rules.size(); i++) {
            if (rules.get(i).when().test(c)) {
                first = i;
                break;
            }
        }
        Rule decided = rules.get(first);
        List<String> reasons = new ArrayList<>();
        reasons.add(decided.reason().apply(c));
        Set<String> topics = new HashSet<>();
        if (decided.topic() != null) topics.add(decided.topic());

        if (decided.level() == ProjectHealth.OFF_TRACK || decided.level() == ProjectHealth.AT_RISK) {
            for (int i = first + 1; i < rules.size() && reasons.size() <= MAX_EXTRA_REASONS; i++) {
                Rule r = rules.get(i);
                boolean bad = r.level() == ProjectHealth.OFF_TRACK || r.level() == ProjectHealth.AT_RISK;
                if (!bad || (r.topic() != null && topics.contains(r.topic())) || !r.when().test(c)) continue;
                reasons.add(r.reason().apply(c));
                if (r.topic() != null) topics.add(r.topic());
            }
        }

        return new HealthResult(decided.level(), reasons, notes(c), c.actual, c.expected, c.gap,
                c.daysToEnd, c.measuredBy);
    }

    private List<Rule> rules() {
        ProgressProperties.Health h = props.health();
        return List.of(
                // 1
                new Rule(ProjectHealth.NO_DATA, c -> c.total == 0,
                        c -> "Dự án chưa có công việc nào để đánh giá."),
                // 2
                new Rule(ProjectHealth.COMPLETED, c -> c.open == 0,
                        c -> "Tất cả %d công việc đã hoàn thành.".formatted(c.total)),
                // 3
                new Rule(ProjectHealth.OFF_TRACK, T_PROJECT_END, c -> c.daysToEnd != null && c.daysToEnd < 0,
                        c -> "Đã quá hạn dự án %d ngày, còn %d công việc chưa xong.".formatted(-c.daysToEnd, c.open)),
                // 4
                new Rule(ProjectHealth.OFF_TRACK, T_GAP, c -> c.gapAbove(h.offTrackGap()),
                        c -> "Chậm %d điểm %% so với lịch (đạt %d%%, kỳ vọng %d%%)."
                                .formatted(floor(c.gap), floor(c.actual), floor(c.expected))),
                // 5
                new Rule(ProjectHealth.OFF_TRACK, T_OVERDUE, c -> c.overdue * 100L >= (long) c.open * h.offTrackOverduePct(),
                        c -> "%d/%d công việc chưa xong đã quá hạn.".formatted(c.overdue, c.open)),
                // 6
                new Rule(ProjectHealth.OFF_TRACK, c -> c.lateStage().isPresent(),
                        c -> stageLateReason(c.lateStage().orElseThrow(), c.today)),
                // 7
                new Rule(ProjectHealth.AT_RISK, T_GAP, c -> c.gapAbove(h.atRiskGap()) && !c.gapAbove(h.offTrackGap()),
                        c -> "Chậm %d điểm %% so với lịch.".formatted(floor(c.gap))),
                // 8
                new Rule(ProjectHealth.AT_RISK, c -> c.overdueHigh > 0,
                        c -> c.topOverdueHigh != null
                                ? "%d công việc ưu tiên Cao đã quá hạn: '%s'.".formatted(c.overdueHigh, c.topOverdueHigh)
                                : "%d công việc ưu tiên Cao đã quá hạn.".formatted(c.overdueHigh)),
                // 9
                new Rule(ProjectHealth.AT_RISK, T_OVERDUE, c -> c.overdue > 0,
                        c -> "%d công việc đã quá hạn.".formatted(c.overdue)),
                // 10
                new Rule(ProjectHealth.AT_RISK, T_PROJECT_END,
                        c -> c.daysToEnd != null && c.daysToEnd <= h.finalStretchDays()
                                && c.actual.compareTo(BigDecimal.valueOf(h.finalStretchMinPct())) < 0,
                        c -> "Còn %d ngày đến hạn dự án nhưng mới đạt %d%%.".formatted(c.daysToEnd, floor(c.actual))),
                // 11
                new Rule(ProjectHealth.AT_RISK, c -> c.slowStage(h.finalStretchDays(), h.stageMinPct()).isPresent(),
                        c -> {
                            StageSignal s = c.slowStage(h.finalStretchDays(), h.stageMinPct()).orElseThrow();
                            return "Chu kỳ '%s' còn %d ngày, mới đạt %d%%."
                                    .formatted(s.name(), s.daysRemaining(), floor(nz(s.percentDone())));
                        }),
                // 12
                new Rule(ProjectHealth.ON_TRACK, c -> true,
                        c -> c.expected != null
                                ? "Đạt %d%%, kỳ vọng %d%%. Không có việc quá hạn.".formatted(floor(c.actual), floor(c.expected))
                                : "Đạt %d%%. Không có việc quá hạn.".formatted(floor(c.actual)))
        );
    }

    private List<String> notes(Ctx c) {
        List<String> notes = new ArrayList<>();
        if (c.in.endDate() == null && c.total > 0) {
            notes.add("Dự án chưa đặt ngày kết thúc nên chỉ đánh giá theo hạn chót công việc.");
        }
        if (c.in.unit() == ProgressUnit.STORY_POINTS && c.measuredBy == ProgressUnit.ITEM_COUNT && c.total > 0) {
            notes.add("Nhiều công việc chưa ước lượng điểm nên đang đo theo số lượng.");
        }
        if (c.open > 0 && c.in.noDueDate() * 2 > c.open) {
            notes.add("Nhiều công việc chưa có hạn chót, đánh giá tình trạng có thể chưa chính xác.");
        }
        return notes;
    }

    private static String stageLateReason(StageSignal s, LocalDate today) {
        if (s.state() == SprintState.ACTIVE) {
            return "Chu kỳ '%s' đã quá hạn %d ngày, còn %d việc chưa xong."
                    .formatted(s.name(), ChronoUnit.DAYS.between(s.endDate(), today), s.openItems());
        }
        return "Chu kỳ '%s' đã lỡ lịch: dự kiến kết thúc %s nhưng chưa bắt đầu."
                .formatted(s.name(), s.endDate().format(VN_DATE));
    }

    private static int floor(BigDecimal v) {
        return v == null ? 0 : v.setScale(0, RoundingMode.FLOOR).intValue();
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    /** Các đại lượng của tài liệu 2 §4.1, tính một lần cho mọi luật. */
    private static final class Ctx {
        final HealthInput in;
        final LocalDate today;
        final int total;
        final int open;
        final int overdue;
        final int overdueHigh;
        final String topOverdueHigh;
        final ProgressUnit measuredBy;
        final BigDecimal actual;     // A
        final BigDecimal expected;   // E%, null khi chưa có ngày kết thúc
        final BigDecimal gap;        // G = E% − A, dương là chậm
        final Integer daysToEnd;     // âm khi đã quá hạn dự án

        Ctx(HealthInput in) {
            this.in = in;
            this.today = in.today();
            ProgressMetrics m = in.metrics();
            this.total = m.totalItems();
            this.open = m.openItems();
            this.overdue = in.overdue();
            this.overdueHigh = in.overdueHigh();
            this.topOverdueHigh = in.topOverdueHighSummary();

            // BR-PG08: đo theo điểm khi được cấu hình và đủ độ phủ, ngược lại đếm số việc.
            boolean byPoints = in.unit() == ProgressUnit.STORY_POINTS
                    && !m.pointsCoverageLow() && m.percentDonePoints() != null;
            this.measuredBy = byPoints ? ProgressUnit.STORY_POINTS : ProgressUnit.ITEM_COUNT;
            this.actual = nz(byPoints ? m.percentDonePoints() : m.percentDone());

            LocalDate start = in.startDate();
            LocalDate end = in.endDate();
            if (end != null && start != null && end.isAfter(start)) {
                long span = ChronoUnit.DAYS.between(start, end);
                long passed = Math.max(0, Math.min(span, ChronoUnit.DAYS.between(start, today))); // BR-H03
                this.expected = BigDecimal.valueOf(passed).multiply(HUNDRED)
                        .divide(BigDecimal.valueOf(span), 1, RoundingMode.DOWN);
                this.gap = expected.subtract(actual);
            } else {
                this.expected = null;
                this.gap = null;
            }
            this.daysToEnd = end != null ? (int) ChronoUnit.DAYS.between(today, end) : null;
        }

        boolean gapAbove(int threshold) {
            return gap != null && gap.compareTo(BigDecimal.valueOf(threshold)) > 0;
        }

        /** Luật 6: chu kỳ đang chạy đã quá ngày kết thúc, hoặc chu kỳ dự kiến đã lỡ lịch. */
        Optional<StageSignal> lateStage() {
            return in.stages().stream()
                    .filter(s -> s.displayState() == StageDisplayState.OVERDUE
                            || s.displayState() == StageDisplayState.MISSED)
                    .findFirst();
        }

        /** Luật 11: chu kỳ đang chạy còn ít ngày mà % còn thấp. */
        Optional<StageSignal> slowStage(int days, int minPct) {
            return in.stages().stream()
                    .filter(s -> s.state() == SprintState.ACTIVE && s.daysRemaining() != null
                            && s.daysRemaining() >= 0 && s.daysRemaining() <= days
                            && nz(s.percentDone()).compareTo(BigDecimal.valueOf(minPct)) < 0)
                    .findFirst();
        }
    }

    private record Rule(ProjectHealth level, String topic, Predicate<Ctx> when, Function<Ctx, String> reason) {
        Rule(ProjectHealth level, Predicate<Ctx> when, Function<Ctx, String> reason) {
            this(level, null, when, reason);
        }
    }

    /** Tín hiệu rút gọn của một chu kỳ ACTIVE/FUTURE dùng cho luật 6 và 11. */
    public record StageSignal(
            String name,
            SprintState state,
            StageDisplayState displayState,
            LocalDate endDate,
            Integer daysRemaining,
            BigDecimal percentDone,
            int openItems) {
    }

    public record HealthInput(
            boolean template,
            ProgressMetrics metrics,
            ProgressUnit unit,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate today,
            int overdue,
            int overdueHigh,
            String topOverdueHighSummary,
            int noDueDate,
            List<StageSignal> stages) {
    }

    public record HealthResult(
            ProjectHealth level,
            List<String> reasons,
            List<String> notes,
            BigDecimal actualPercent,
            BigDecimal expectedPercent,
            BigDecimal scheduleGap,
            Integer daysRemaining,
            ProgressUnit measuredBy) {
    }
}
