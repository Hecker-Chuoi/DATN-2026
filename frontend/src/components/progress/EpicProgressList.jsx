import { SURFACE } from '../../constants/jiraTokens.js';
import { floorPct } from '../../utils/progress.js';
import ProgressBar from './ProgressBar.jsx';

/** Tiến độ theo Hạng mục lớn; backend đã sắp % tăng dần (việc chậm lên đầu). */
export default function EpicProgressList({ epics, onOpenItem }) {
  if (!epics.length) return null;
  return (
    <div style={card}>
      <div style={header}>HẠNG MỤC LỚN</div>
      {epics.map((e) => {
        const pct = floorPct(e.percentDone);
        const openKids = e.totalItems - e.doneItems;
        return (
          <div key={e.id} style={rowStyle}>
            <button onClick={() => onOpenItem(e.id)} style={nameBtn} title={`${e.code} · ${e.summary}`}>
              <span style={{ color: SURFACE.textLight, marginRight: 6 }}>{e.code}</span>
              {e.summary}
            </button>
            <div style={{ width: 120 }}>
              <ProgressBar done={e.doneItems} todo={openKids} height={6} />
            </div>
            <span style={{ width: 92, textAlign: 'right', fontSize: 12, color: SURFACE.text, whiteSpace: 'nowrap' }}>
              {pct == null ? 'Chưa chia nhỏ' : `${pct}% · ${e.doneItems}/${e.totalItems}`}
            </span>
            <span
              style={{ width: 40, fontSize: 11, color: '#DC2626', whiteSpace: 'nowrap' }}
              title={e.overdue > 0 ? `${e.overdue} việc quá hạn` : undefined}
            >
              {e.overdue > 0 ? `⚠ ${e.overdue}` : ''}
            </span>
            {e.closed && openKids > 0 && (
              <span
                style={{ fontSize: 11, color: '#B45309', whiteSpace: 'nowrap' }}
                title={`Hạng mục lớn đã đóng nhưng còn ${openKids} việc chưa xong`}
              >
                Đã đóng sớm
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

const card = { padding: '14px 16px', borderRadius: 10, border: `1px solid ${SURFACE.border}`, backgroundColor: '#FFFFFF' };
const header = { fontSize: 11, fontWeight: 700, color: SURFACE.textMuted, letterSpacing: 0.4, marginBottom: 6 };
const rowStyle = { display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: `1px solid ${SURFACE.track}` };
const nameBtn = {
  flex: 1, minWidth: 0, textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer',
  fontSize: 13, color: SURFACE.text, padding: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
};
