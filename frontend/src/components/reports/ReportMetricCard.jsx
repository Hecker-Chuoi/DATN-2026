import { C } from '../ui/tokens.js';

// Màu chữ chỉ dùng để nhấn nhẹ giá trị; nền luôn trắng, viền 1px.
const VALUE_COLOR = { neutral: C.text, positive: C.ok, warning: '#B45309', info: C.accent };

/** Thẻ số liệu tóm tắt phía trên biểu đồ: nhãn 12px muted, giá trị 20px. */
export default function ReportMetricCard({ label, value, sub, tone = 'neutral' }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 150,
        padding: '12px 14px',
        borderRadius: 8,
        backgroundColor: '#FFFFFF',
        border: `1px solid ${C.border}`,
      }}
    >
      <div style={{ fontSize: 12, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', color: VALUE_COLOR[tone] || C.text, marginTop: 2 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
