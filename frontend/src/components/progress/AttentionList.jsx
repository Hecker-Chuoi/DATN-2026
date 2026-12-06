import { SURFACE, PRIORITY_TOKENS } from '../../constants/jiraTokens.js';
import { dueLabel } from '../../utils/progress.js';

/** Bảng màu theo mức độ: đỏ khi có việc quá hạn, cam khi chỉ có việc sắp đến hạn. */
const TONES = {
  danger: { border: '#F09595', headBg: '#FCEBEB', headLine: '#F7C1C1', title: '#791F1F', icon: '#A32D2D', badge: '#E24B4A' },
  warning: { border: '#EF9F27', headBg: '#FAEEDA', headLine: '#FAC775', title: '#633806', icon: '#854F0B', badge: '#BA7517' },
};
const PILL = {
  danger: { background: '#FCEBEB', color: '#A32D2D' },
  warning: { background: '#FAEEDA', color: '#854F0B' },
};

/** Quá hạn / Sắp đến hạn / Chưa có hạn. Bấm dòng mở chi tiết công việc. */
export default function AttentionList({ overdue, dueSoon, noDueDateCount, onOpenItem }) {
  const empty = overdue.count === 0 && dueSoon.count === 0;
  const tone = overdue.count > 0 ? TONES.danger : dueSoon.count > 0 ? TONES.warning : null;
  const total = overdue.count + dueSoon.count;

  return (
    <div style={tone ? { ...card, border: `1.5px solid ${tone.border}` } : { ...card, border: `1px solid ${SURFACE.border}` }}>
      <div
        style={tone
          ? { ...head, backgroundColor: tone.headBg, borderBottom: `1px solid ${tone.headLine}` }
          : { ...head, borderBottom: `1px solid ${SURFACE.border}` }}
      >
        <span aria-hidden="true" style={{ fontSize: 15, lineHeight: 1, color: tone ? tone.icon : SURFACE.textMuted }}>⚠</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: tone ? tone.title : SURFACE.text }}>Cần chú ý</span>
        {tone && (
          <span style={{ ...pill, marginLeft: 'auto', backgroundColor: tone.badge, color: '#FFFFFF' }}>{total} việc</span>
        )}
      </div>
      <div style={{ padding: '8px 10px 12px' }}>
        {empty && (
          <div style={{ fontSize: 13, color: SURFACE.textMuted, padding: '4px 6px' }}>
            Không có việc quá hạn hay sắp đến hạn.
          </div>
        )}
        <Group title={`Quá hạn · ${overdue.count}`} group={overdue} kind="danger" onOpenItem={onOpenItem} />
        <Group title={`Sắp đến hạn · ${dueSoon.count}`} group={dueSoon} kind="warning" onOpenItem={onOpenItem} />
        {noDueDateCount > 0 && (
          <div style={noDueBox}>
            <CalendarOffIcon />
            {noDueDateCount} công việc chưa có hạn chót
          </div>
        )}
      </div>
    </div>
  );
}

function Group({ title, group, kind, onOpenItem }) {
  if (!group.items.length) return null;
  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: PILL[kind].color, padding: '4px 6px' }}>{title}</div>
      {group.items.map((it) => {
        const pr = PRIORITY_TOKENS[it.priority];
        const high = it.priority === 'HIGH' || it.priority === 'HIGHEST';
        return (
          <button
            key={it.id}
            onClick={() => onOpenItem(it.id)}
            style={row}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = SURFACE.subtle; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <span style={codeStyle}>{it.code}</span>
            <span style={summaryStyle}>{it.summary}</span>
            {pr && high && <span style={{ color: pr.color, fontSize: 11, fontWeight: 600 }}>▲{pr.label}</span>}
            <span style={{ ...pill, ...PILL[kind] }}>{dueLabel(it)}</span>
          </button>
        );
      })}
      {group.count > group.items.length && (
        <div style={{ fontSize: 11, color: SURFACE.textLight, padding: '2px 6px' }}>
          … và {group.count - group.items.length} việc khác
        </div>
      )}
    </div>
  );
}

function CalendarOffIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M4 11h16M3 3l18 18" />
    </svg>
  );
}

const card = { borderRadius: 10, backgroundColor: '#FFFFFF', overflow: 'hidden' };
const head = { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px' };
const pill = { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' };
const row = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '6px 6px', border: 'none',
  background: 'transparent', cursor: 'pointer', fontSize: 13, textAlign: 'left', borderRadius: 6,
};
const codeStyle = { color: SURFACE.textLight, width: 64, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 12 };
const summaryStyle = {
  flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: SURFACE.text,
};
const noDueBox = {
  display: 'flex', alignItems: 'center', gap: 8, margin: '10px 6px 0', padding: '8px 10px',
  backgroundColor: '#FAEEDA', borderRadius: 6, fontSize: 12, color: '#633806',
};
