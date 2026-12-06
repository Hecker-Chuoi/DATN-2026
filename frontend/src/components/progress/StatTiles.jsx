import { SURFACE } from '../../constants/jiraTokens.js';

/** 5 ô số liệu; Quá hạn / Sắp đến hạn bấm được để mở Bảng đã lọc. */
export default function StatTiles({ data, onOpenBoard }) {
  const { metrics, overdue, dueSoon, thisWeek } = data;
  const tiles = [
    { label: 'Đã hoàn thành', value: metrics.doneItems, color: '#16A34A' },
    { label: 'Đang làm', value: metrics.inProgressItems, color: '#2563EB' },
    { label: 'Quá hạn', value: overdue.count, color: overdue.count > 0 ? '#DC2626' : SURFACE.text, filter: 'overdue' },
    { label: 'Sắp đến hạn', value: dueSoon.count, color: dueSoon.count > 0 ? '#B45309' : SURFACE.text, filter: 'dueSoon' },
    { label: 'Tuần này', value: `+${thisWeek.completed} xong · +${thisWeek.created} mới`, color: SURFACE.text, small: true },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
      {tiles.map((t) => {
        const clickable = Boolean(t.filter && t.value > 0);
        return (
          <button
            key={t.label}
            type="button"
            disabled={!clickable}
            onClick={() => clickable && onOpenBoard(t.filter)}
            title={clickable ? 'Mở Bảng tiến độ với bộ lọc này' : undefined}
            style={{
              textAlign: 'left',
              padding: '12px 14px',
              borderRadius: 8,
              border: `1px solid ${SURFACE.border}`,
              backgroundColor: SURFACE.subtle,
              cursor: clickable ? 'pointer' : 'default',
              font: 'inherit',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: SURFACE.textMuted, textTransform: 'uppercase', letterSpacing: 0.3 }}>
              {t.label}
            </div>
            <div style={{ fontSize: t.small ? 14 : 22, fontWeight: 700, color: t.color, marginTop: 4 }}>{t.value}</div>
          </button>
        );
      })}
    </div>
  );
}
