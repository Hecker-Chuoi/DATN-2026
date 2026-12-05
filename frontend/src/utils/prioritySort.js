const RANK = { HIGHEST: 0, HIGH: 1, MEDIUM: 2, LOW: 3, LOWEST: 4 };

/** Ưu tiên cao đứng trước; cùng mức thì giữ nguyên thứ tự cũ. */
export const sortByPriority = (items = []) =>
  [...items].sort((a, b) => (RANK[a.priority] ?? 2) - (RANK[b.priority] ?? 2));
