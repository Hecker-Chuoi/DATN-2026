import { SURFACE } from '../../constants/jiraTokens.js';
import { STAGE_TOKENS, floorPct, formatShortDate } from '../../utils/progress.js';
import ProgressBar from './ProgressBar.jsx';

const MAX_ROWS = 5;

/** Danh sách giai đoạn theo thứ tự BR-G20 (backend đã sắp) + số việc trong Kho việc. */
export default function StageSummary({ stages, backlogCount, onOpenPlan }) {
  const shown = stages.slice(0, MAX_ROWS);
  return (
    <div style={card}>
      <div style={header}>
        <span>CHU KỲ / GIAI ĐOẠN</span>
        <button onClick={onOpenPlan} style={linkBtn}>Kho việc & Kế hoạch →</button>
      </div>
      {shown.length === 0 && (
        <div style={{ fontSize: 13, color: SURFACE.textMuted }}>
          Chưa có giai đoạn nào. Hãy lập giai đoạn đầu tiên ở Kho việc & Kế hoạch.
        </div>
      )}
      {shown.map((s) => {
        const tok = STAGE_TOKENS[s.displayState] || STAGE_TOKENS.PLANNED;
        const pct = floorPct(s.percentDone);
        const showDays = s.state === 'ACTIVE' && s.daysRemaining != null && s.daysRemaining >= 0;
        return (
          <div key={s.id} style={{ padding: '8px 0', borderTop: `1px solid ${SURFACE.track}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: SURFACE.text, flex: 1, minWidth: 140 }}>{s.name}</span>
              <span style={{ ...badge, color: tok.color, backgroundColor: tok.bg }}>
                {tok.label}
                {showDays && ` · còn ${s.daysRemaining} ngày`}
              </span>
              <span style={{ fontSize: 12, color: SURFACE.textMuted, whiteSpace: 'nowrap' }}>
                {s.startDate ? formatShortDate(s.startDate) : '?'} → {s.endDate ? formatShortDate(s.endDate) : '?'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <div style={{ flex: 1 }}>
                <ProgressBar
                  done={s.doneItems}
                  todo={s.openItems}
                  height={6}
                  marker={s.state === 'ACTIVE' ? s.timePercent : null}
                />
              </div>
              <span style={{ fontSize: 12, color: SURFACE.text, whiteSpace: 'nowrap' }}>
                {pct == null ? 'Chưa có việc' : `${pct}% · ${s.doneItems}/${s.totalItems}`}
              </span>
            </div>
            {s.source !== 'LIVE' && (
              <div style={{ fontSize: 11, color: SURFACE.textLight, marginTop: 2 }}>
                {s.source === 'SNAPSHOT' ? 'Số liệu lúc hoàn tất' : 'Ước tính (không có ảnh chụp lúc hoàn tất)'}
              </div>
            )}
          </div>
        );
      })}
      {stages.length > MAX_ROWS && (
        <div style={{ fontSize: 12, color: SURFACE.textMuted, paddingTop: 6 }}>
          … và {stages.length - MAX_ROWS} giai đoạn khác
        </div>
      )}
      {backlogCount != null && (
        <div style={{ fontSize: 12, color: SURFACE.textMuted, paddingTop: 8, borderTop: `1px solid ${SURFACE.track}` }}>
          Kho việc: {backlogCount} việc chưa xếp vào giai đoạn
        </div>
      )}
    </div>
  );
}

const card = { padding: '14px 16px', borderRadius: 10, border: `1px solid ${SURFACE.border}`, backgroundColor: '#FFFFFF' };
const header = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6,
  fontSize: 11, fontWeight: 700, color: SURFACE.textMuted, letterSpacing: 0.4,
};
const badge = { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' };
const linkBtn = { border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer', fontSize: 12, padding: 0 };
