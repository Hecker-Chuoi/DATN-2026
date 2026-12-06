import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { SURFACE, STATUS_TOKENS, PRIORITY_TOKENS } from '../../constants/jiraTokens.js';
import { AXIS, GRID, TOOLTIP_BOX } from '../../constants/chartTheme.js';

const MODES = [
  { id: 'status', label: 'Trạng thái' },
  { id: 'priority', label: 'Ưu tiên' },
  { id: 'type', label: 'Loại' },
];

/** Phân bổ công việc tính tiến độ theo trạng thái / ưu tiên / loại (biểu đồ cột ngang). */
export default function DistributionChart({ data }) {
  const [mode, setMode] = useState('status');

  let rows;
  if (mode === 'status') {
    rows = data.byStatusCategory.map((c) => ({
      name: STATUS_TOKENS[c.key]?.label || c.key,
      done: c.key === 'DONE' ? c.count : 0,
      open: c.key === 'DONE' ? 0 : c.count,
    }));
  } else if (mode === 'priority') {
    rows = data.byPriority.map((p) => ({ name: PRIORITY_TOKENS[p.key]?.label || p.key, open: p.open, done: p.done }));
  } else {
    rows = data.byType.map((t) => ({ name: t.name, open: t.open, done: t.done }));
  }

  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: SURFACE.textMuted, letterSpacing: 0.4 }}>PHÂN BỔ</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {MODES.map((m) => (
            <button key={m.id} onClick={() => setMode(m.id)} style={pill(mode === m.id)}>{m.label}</button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={Math.max(140, rows.length * 34 + 30)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
          <CartesianGrid {...GRID} horizontal={false} vertical />
          <XAxis type="number" allowDecimals={false} {...AXIS} />
          <YAxis type="category" dataKey="name" width={96} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_BOX} />
          <Bar dataKey="done" name="Đã xong" stackId="a" fill="#16A34A" />
          <Bar dataKey="open" name="Chưa xong" stackId="a" fill="#93C5FD" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const card = { padding: '14px 16px', borderRadius: 10, border: `1px solid ${SURFACE.border}`, backgroundColor: '#FFFFFF' };
const pill = (active) => ({
  padding: '3px 10px', borderRadius: 999, fontSize: 11, cursor: 'pointer',
  fontWeight: active ? 600 : 500,
  border: `1px solid ${active ? '#93C5FD' : SURFACE.border}`,
  backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
  color: active ? '#1D4ED8' : SURFACE.textMuted,
});
