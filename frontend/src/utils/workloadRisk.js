/**
 * workloadRisk.js - Nhãn, màu và tiện ích cho phân tích nguy cơ chậm tiến độ theo thành viên.
 * Mức nguy cơ do backend tính (MemberWorkloadAnalyzer); ở đây chỉ hiển thị.
 */

export const RISK_TOKENS = {
  OVERDUE: { label: 'Quá hạn', color: '#BF2600', bg: '#FFEBE6' },
  HIGH: { label: 'Nguy cơ cao', color: '#FF5630', bg: '#FFF1EE' },
  WATCH: { label: 'Cần theo dõi', color: '#FFAB00', bg: '#FFFAE6' },
  SAFE: { label: 'An toàn', color: '#36B37E', bg: '#E3FCEF' },
  NO_DUE_DATE: { label: 'Chưa có hạn', color: '#C1C7D0', bg: '#F4F5F7' },
  UNESTIMATED: { label: 'Chưa ước lượng', color: '#8993A4', bg: '#F4F5F7' },
};

/** Thứ tự các đoạn trên thanh xếp chồng: phần nguy hiểm nằm bên trái. */
export const BAR_SEGMENTS = ['OVERDUE', 'HIGH', 'WATCH', 'SAFE', 'NO_DUE_DATE'];

export const RISK_RANK = { OVERDUE: 0, HIGH: 1, WATCH: 2, UNESTIMATED: 3, NO_DUE_DATE: 4, SAFE: 5 };
export const PRIORITY_RANK = { HIGHEST: 0, HIGH: 1, MEDIUM: 2, LOW: 3, LOWEST: 4 };

/** Tên hiển thị của chỉ số DPR (Deadline Pressure Ratio) và ghi chú hiện khi di chuột. */
export const PRODUCTIVITY_LABEL = 'Năng suất';
export const PRODUCTIVITY_NOTE =
  'Năng suất (DPR – tỷ lệ áp lực deadline) = khối lượng còn lại phải xong đến mốc hạn ÷ năng lực xử lý dự kiến '
  + 'đến mốc đó.\n'
  + '• Dưới 1: đủ năng lực, có khả năng xong đúng hạn.\n'
  + '• Bằng 1: khối lượng vừa khít năng lực.\n'
  + '• Trên 1: khối lượng vượt năng lực, có nguy cơ trễ hạn.\n'
  + 'Năng lực tính theo điểm đã hoàn thành gần đây và số ngày làm việc. '
  + 'Đây là chỉ báo áp lực khối lượng, không phải xác suất trễ hạn.';

/** Bảng màu phân biệt các đường năng suất của từng thành viên. */
export const MEMBER_COLORS = [
  '#0052CC', '#6554C0', '#00A3BF', '#FF8B00', '#E5493A', '#36B37E', '#8777D9', '#57D9A3',
];

export function riskToken(level) {
  return RISK_TOKENS[level] || RISK_TOKENS.SAFE;
}

export function fmtNum(v, digits = 1) {
  if (v == null || Number.isNaN(Number(v))) return '—';
  return Number(v).toLocaleString('vi-VN', { maximumFractionDigits: digits });
}

export function memberName(m) {
  return m?.displayName || `Thành viên ${String(m?.userId || '').slice(0, 8)}`;
}
