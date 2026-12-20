/**
 * Điểm ước lượng của công việc cha là "ngân sách" chia cho các công việc con:
 * tổng điểm các công việc con không được vượt điểm của cha (BE chặn cùng luật ở StoryPointBudgetValidator).
 * Ví dụ cha 13 điểm, con đã có 8 thì con kế tiếp tối đa 5.
 */

const toNum = (v) => {
  const n = v == null || v === '' ? 0 : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n) => Math.round(n * 100) / 100;

/** 5 -> "5", 2.5 -> "2.5" */
export function formatPoints(n) {
  return String(round2(toNum(n)));
}

/** Tổng điểm các công việc con trong `item.subtasks`, bỏ qua `excludeId` nếu có. */
export function sumSubtaskPoints(item, excludeId = null) {
  return round2(
    (item?.subtasks || [])
      .filter((s) => !excludeId || s.id !== excludeId)
      .reduce((acc, s) => acc + toNum(s.storyPoints), 0)
  );
}

/**
 * Ngân sách còn lại của công việc cha.
 * @param parent chi tiết công việc cha (có `storyPoints`, `subtasks`, `code`)
 * @param excludeId công việc con đang sửa: điểm hiện có của nó không tính vào "đã dùng"
 */
export function childBudget(parent, excludeId = null) {
  if (!parent) return null;
  const total = toNum(parent.storyPoints);
  const used = sumSubtaskPoints(parent, excludeId);
  return { code: parent.code, total, used, remaining: Math.max(0, round2(total - used)) };
}

/** Câu lỗi khi gán `points` cho công việc con vượt ngân sách; chuỗi rỗng nếu hợp lệ. */
export function checkChildPoints(budget, points) {
  const pts = toNum(points);
  if (!budget || pts <= 0) return '';
  if (budget.total <= 0) {
    return `Công việc cha ${budget.code} chưa có điểm ước lượng. Hãy ước lượng điểm cho công việc cha trước.`;
  }
  if (budget.remaining <= 0) {
    return `Công việc cha ${budget.code} (${formatPoints(budget.total)} điểm) đã chia hết cho các công việc con khác.`;
  }
  if (pts > budget.remaining) {
    return `Tối đa ${formatPoints(budget.remaining)} điểm: công việc cha ${budget.code} có ${formatPoints(budget.total)} điểm, các công việc con khác đã dùng ${formatPoints(budget.used)} điểm.`;
  }
  return '';
}

/** Dòng gợi ý ngắn dưới ô chọn điểm của công việc con. */
export function childBudgetHint(budget) {
  if (!budget) return '';
  if (budget.total <= 0) return `Công việc cha ${budget.code} chưa có điểm ước lượng`;
  return `Cha ${budget.code} có ${formatPoints(budget.total)} điểm · công việc này tối đa ${formatPoints(budget.remaining)} điểm`;
}
