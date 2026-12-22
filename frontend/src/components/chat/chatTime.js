/** Định dạng thời gian cho phòng trao đổi. createdAt là chuỗi ISO không múi giờ do server trả về. */

const pad = (n) => String(n).padStart(2, '0');

/** "14:05". */
export function formatClock(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Khoá ngày địa phương "2026-12-22", dùng để chia nhóm theo ngày. */
export function dayKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "Hôm nay", "Hôm qua" hoặc "22/12/2026". */
export function formatDayLabel(iso, now = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const key = dayKey(iso);
  if (key === dayKey(now)) return 'Hôm nay';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === dayKey(yesterday)) return 'Hôm qua';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Lùi mốc thời gian `ms` mili giây, trả về chuỗi ISO địa phương không múi giờ ("2026-12-22T14:05:00.000").
 * Dùng làm mốc `after` có chồng lấn: tin vào DB trễ hơn tin đến sau vẫn được lấy lại, client gộp theo id.
 */
export function shiftIso(iso, ms) {
  const d = new Date(new Date(iso).getTime() - ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
}

/** So sánh hai tin theo thời điểm gửi rồi theo id (ổn định khi trùng giờ). */
export function compareMessages(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Gộp tin mới vào danh sách theo id (tin trùng được thay bằng bản mới), sắp cũ → mới. */
export function mergeMessages(current, incoming) {
  if (!incoming.length) return current;
  const map = new Map(current.map((m) => [m.id, m]));
  incoming.forEach((m) => map.set(m.id, m));
  return [...map.values()].sort(compareMessages);
}
