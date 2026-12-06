import { useMemo, useState } from 'react';
import { SURFACE, priorityToken, statusToken } from '../../constants/jiraTokens.js';
import { formatDate } from '../../utils/progress.js';
import { PRIORITY_RANK, RISK_RANK, fmtNum, riskToken } from '../../utils/workloadRisk.js';
import ProductivityTerm from './ProductivityTerm.jsx';

const SORTS = [
  { id: 'risk', label: 'Mức nguy cơ' },
  { id: 'due', label: 'Hạn chót' },
  { id: 'priority', label: 'Ưu tiên' },
];

const byDue = (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
const COMPARE = {
  risk: (a, b) => (RISK_RANK[a.risk] ?? 9) - (RISK_RANK[b.risk] ?? 9) || byDue(a, b),
  due: (a, b) => byDue(a, b) || (RISK_RANK[a.risk] ?? 9) - (RISK_RANK[b.risk] ?? 9),
  priority: (a, b) => (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2) || byDue(a, b),
};

/** Danh sách công việc đang mở của một thành viên, sắp xếp được theo nguy cơ / hạn chót / ưu tiên. */
export default function MemberTaskTable({ tasks, onOpenItem }) {
  const [sort, setSort] = useState('risk');
  const sorted = useMemo(() => [...(tasks || [])].sort(COMPARE[sort]), [tasks, sort]);

  if (!sorted.length) {
    return <div style={{ fontSize: 13, color: SURFACE.textMuted, padding: '12px 0' }}>Không còn công việc đang mở.</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 12, color: SURFACE.textMuted }}>
        Sắp xếp theo
        {SORTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSort(s.id)}
            style={{
              padding: '3px 10px', borderRadius: 999, fontSize: 12, cursor: 'pointer',
              border: `1px solid ${sort === s.id ? '#93C5FD' : SURFACE.border}`,
              backgroundColor: sort === s.id ? '#EFF6FF' : '#FFFFFF',
              color: sort === s.id ? '#1D4ED8' : SURFACE.textMuted,
              fontWeight: sort === s.id ? 600 : 500,
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
          <thead>
            <tr>
              {['Công việc', 'Ưu tiên', 'Trạng thái', 'Hạn chót', 'Ước lượng', 'Còn lại', 'Mức nguy cơ'].map((h) => (
                <th key={h} style={th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const p = priorityToken(t.priority);
              const s = statusToken(t.category);
              const r = riskToken(t.risk);
              return (
                <tr key={t.id} style={{ borderTop: `1px solid ${SURFACE.border}` }}>
                  <td style={td}>
                    <button type="button" onClick={() => onOpenItem?.(t.id)} style={linkBtn} title={t.summary}>
                      <span style={{ color: SURFACE.textMuted, marginRight: 6 }}>{t.code}</span>
                      {t.summary}
                    </button>
                  </td>
                  <td style={td}><span style={{ color: p.color, fontWeight: 600 }}>{p.label}</span></td>
                  <td style={td}>
                    <span style={{ ...pill, color: s.color, backgroundColor: s.bg }}>{t.statusName || s.label}</span>
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>
                    {t.dueDate ? formatDate(t.dueDate) : <span style={{ color: SURFACE.textLight }}>Chưa có</span>}
                    {t.daysOverdue > 0 && (
                      <div style={{ fontSize: 11, color: '#BF2600' }}>trễ {t.daysOverdue} ngày</div>
                    )}
                  </td>
                  <td style={td}>{t.estimated ? `${fmtNum(t.storyPoints)} điểm` : <i style={{ color: SURFACE.textLight }}>Chưa ước lượng</i>}</td>
                  <td style={td}>{t.estimated ? `${fmtNum(t.remainingPoints)} điểm` : '—'}</td>
                  <td style={td}>
                    <span style={{ ...pill, color: r.color === '#FFAB00' ? '#974F0C' : r.color, backgroundColor: r.bg }}>
                      {r.label}
                    </span>
                    {t.dpr != null && (
                      <div style={{ fontSize: 11, color: SURFACE.textMuted, marginTop: 2 }}>
                        <ProductivityTerm>Năng suất {fmtNum(t.dpr, 2)}</ProductivityTerm>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const th = {
  textAlign: 'left', fontSize: 11, fontWeight: 600, color: SURFACE.textMuted,
  textTransform: 'uppercase', letterSpacing: 0.3, padding: '6px 8px',
};
const td = { padding: '8px', verticalAlign: 'top', color: SURFACE.text };
const pill = { display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600 };
const linkBtn = {
  border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left',
  font: 'inherit', color: SURFACE.text, maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis',
  whiteSpace: 'nowrap', display: 'block',
};
