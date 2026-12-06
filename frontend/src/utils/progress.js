/**
 * progress.js - Hàm dùng chung của phân hệ Quản lý tiến độ (tab Tổng quan, thẻ dự án, lọc bảng).
 * Số liệu chính do backend tính (GET /progress); ở đây chỉ định dạng và lọc hiển thị.
 */

export const HEALTH_TOKENS = {
  ON_TRACK: { label: 'Đúng tiến độ', color: '#16A34A', bg: '#DCFCE7', rank: 2 },
  AT_RISK: { label: 'Có rủi ro', color: '#B45309', bg: '#FEF3C7', rank: 1 },
  OFF_TRACK: { label: 'Chậm tiến độ', color: '#DC2626', bg: '#FEE2E2', rank: 0 },
  COMPLETED: { label: 'Đã hoàn thành', color: '#2563EB', bg: '#DBEAFE', rank: 3 },
  NO_DATA: { label: 'Chưa có dữ liệu', color: '#64748B', bg: '#F1F5F9', rank: 4 },
};

export function healthToken(level) {
  return HEALTH_TOKENS[level] || HEALTH_TOKENS.NO_DATA;
}

/** Trạng thái hiển thị của giai đoạn (StageDisplayState từ backend). */
export const STAGE_TOKENS = {
  RUNNING: { label: 'Đang chạy', color: '#16A34A', bg: '#DCFCE7' },
  ENDING_SOON: { label: 'Sắp hết hạn', color: '#B45309', bg: '#FEF3C7' },
  OVERDUE: { label: 'Quá hạn', color: '#DC2626', bg: '#FEE2E2' },
  PLANNED: { label: 'Dự kiến', color: '#64748B', bg: '#F1F5F9' },
  MISSED: { label: 'Lỡ lịch', color: '#E11D48', bg: '#FFF1F2' },
  COMPLETED: { label: 'Đã hoàn tất', color: '#2563EB', bg: '#DBEAFE' },
};

/** BR-PG06: luôn làm tròn xuống; null (chưa có việc) trả về null để giao diện ghi chữ thay vì 0%. */
export function floorPct(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return Math.floor(Number(value));
}

export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDate(iso) {
  if (!iso) return '';
  const [, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}`;
}

/** yyyy-MM-dd theo giờ máy người dùng (đủ cho lọc hiển thị; số chính thức do backend tính theo Asia/Ho_Chi_Minh). */
export function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function addDaysIso(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** BR-D02: hạn < hôm nay và chưa ở nhóm DONE. */
export function isOverdue(item, today = todayIso()) {
  return Boolean(item?.dueDate) && item.statusCategory !== 'DONE' && String(item.dueDate).slice(0, 10) < today;
}

/** BR-D03: hôm nay ≤ hạn ≤ hôm nay + 7 và chưa ở nhóm DONE. */
export function isDueSoon(item, today = todayIso(), days = 7) {
  if (!item?.dueDate || item.statusCategory === 'DONE') return false;
  const due = String(item.dueDate).slice(0, 10);
  return due >= today && due <= addDaysIso(today, days);
}

export function dueLabel(item) {
  if (item.daysOverdue > 0) return `Trễ ${item.daysOverdue} ngày`;
  const today = todayIso();
  const due = String(item.dueDate || '').slice(0, 10);
  if (due === today) return 'Hạn hôm nay';
  const diff = Math.round((Date.parse(due) - Date.parse(today)) / 86400000);
  return diff > 0 ? `Còn ${diff} ngày` : formatDate(due);
}

/** Nhãn đơn vị cho con số chính. */
export function unitLabel(measuredBy) {
  return measuredBy === 'STORY_POINTS' ? 'điểm' : 'công việc';
}

/** Chân thẻ dự án: hạn dự án và số việc quá hạn. */
export function briefFooter(brief) {
  if (!brief) return null;
  const parts = [];
  if (brief.endDate) parts.push(`Hạn ${formatShortDate(brief.endDate)}`);
  if (brief.overdue > 0) parts.push(`${brief.overdue} quá hạn`);
  return parts.length ? parts.join(' · ') : 'Chưa đặt hạn dự án';
}
