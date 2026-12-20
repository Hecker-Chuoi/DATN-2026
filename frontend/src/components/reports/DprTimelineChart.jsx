import { useMemo } from 'react';
import {
  CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AXIS, GRID, LEGEND_STYLE, legendFormatter, CHART_HEIGHT, TOOLTIP_BOX } from '../../constants/chartTheme.js';
import { formatDate, formatShortDate } from '../../utils/progress.js';
import { MEMBER_COLORS, fmtNum, memberName } from '../../utils/workloadRisk.js';
import { EmptyChart } from './BurndownChart.jsx';

const MAX_LINES = 8;

/**
 * Biểu đồ áp lực deadline: trục X là các mốc hạn chót, trục Y là áp lực (DPR) = khối lượng còn lại / năng lực dự kiến.
 * Đường áp lực = 1 là ngưỡng khối lượng bằng năng lực. Khi đang chọn một thành viên thì chỉ vẽ người đó.
 */
export default function DprTimelineChart({ members, selectedId, watchRatio, highRatio }) {
  const shown = useMemo(() => {
    const withPoints = (members || []).filter((m) => m.timeline?.length);
    if (selectedId) return withPoints.filter((m) => m.userId === selectedId);
    return withPoints.slice(0, MAX_LINES);
  }, [members, selectedId]);

  const rows = useMemo(() => {
    const byDate = new Map();
    shown.forEach((m, i) => {
      m.timeline.forEach((p) => {
        const r = byDate.get(p.date) || { date: p.date, label: formatShortDate(p.date) };
        r[`m${i}`] = Number(p.dpr);
        r[`m${i}_w`] = Number(p.workload);
        r[`m${i}_c`] = Number(p.capacity);
        byDate.set(p.date, r);
      });
    });
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [shown]);

  if (!rows.length) {
    return <EmptyChart message="Chưa có công việc nào vừa có điểm ước lượng vừa có hạn chót để tính áp lực." />;
  }

  const total = (members || []).filter((m) => m.timeline?.length).length;
  const yMax = Math.max(1.2, ...rows.flatMap((r) => shown.map((_, i) => r[`m${i}`] ?? 0))) * 1.1;

  return (
    <>
      {!selectedId && total > MAX_LINES && (
        <div style={{ fontSize: 11, color: '#64748B', marginBottom: 6 }}>
          Đang hiển thị {MAX_LINES}/{total} thành viên có rủi ro cao nhất. Chọn một thành viên để xem riêng.
        </div>
      )}
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <LineChart data={rows} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="label" {...AXIS} />
          <YAxis {...AXIS} domain={[0, Number(yMax.toFixed(1))]} tickFormatter={(v) => fmtNum(v, 1)} />
          <Tooltip content={<DprTooltip shown={shown} />} />
          <Legend wrapperStyle={LEGEND_STYLE} formatter={legendFormatter} />
          <ReferenceLine
            y={highRatio} stroke="#BF2600" strokeDasharray="4 4"
            label={{ value: `Áp lực = ${fmtNum(highRatio, 2)}`, position: 'insideTopRight', style: { fontSize: 11, fill: '#BF2600' } }}
          />
          {watchRatio < highRatio && (
            <ReferenceLine y={watchRatio} stroke="#FFAB00" strokeDasharray="2 4" />
          )}
          {shown.map((m, i) => (
            <Line
              key={m.userId}
              type="monotone"
              dataKey={`m${i}`}
              name={memberName(m)}
              stroke={MEMBER_COLORS[i % MEMBER_COLORS.length]}
              strokeWidth={selectedId ? 2.5 : 2}
              dot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </>
  );
}

function DprTooltip({ active, payload, shown }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div style={TOOLTIP_BOX}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>Mốc {formatDate(row.date)}</div>
      {shown.map((m, i) => {
        const dpr = row[`m${i}`];
        if (dpr == null) return null;
        return (
          <div key={m.userId} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length] }} />
            <span style={{ flex: 1 }}>{memberName(m)}</span>
            <b style={{ color: dpr > 1 ? '#BF2600' : undefined }}>Áp lực {fmtNum(dpr, 2)}</b>
            <span style={{ color: '#64748B' }}>
              ({fmtNum(row[`m${i}_w`])} / {fmtNum(row[`m${i}_c`])} điểm)
            </span>
          </div>
        );
      })}
    </div>
  );
}
