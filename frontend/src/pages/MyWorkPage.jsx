import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { workItemApi } from '../api.js';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Spinner } from '../components/ui/kit.jsx';
import PriorityBadge from '../components/ui/PriorityBadge.jsx';
import { getStatusDisplayName } from '../constants/workConstants.js';
import { sortByPriority } from '../utils/prioritySort.js';

const GROUPS = [
  ['IN_PROGRESS', 'Đang làm'],
  ['TODO', 'Cần làm'],
  ['DONE', 'Đã xong'],
];

const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd theo giờ máy
const byDue = (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
const shortDate = (d) => d.split('-').reverse().join('/');

/** Việc đang giao cho tôi trong không gian hiện tại: ưu tiên cao trước, rồi tới hạn gần. */
export default function MyWorkPage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    workItemApi
      .listMine(workspaceId)
      .then((res) => {
        setItems(res.data || []);
        setError(false);
      })
      .catch(() => setError(true));
  }, [workspaceId]);

  useEffect(() => {
    load();
  }, [load]);

  const note = (children) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.muted }}>{children}</div>
  );

  return (
    <div style={{ flex: 1, height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <style>{`.mw-row:hover{background:#F4F4F7}.mw-row:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}`}</style>
      <div style={{ maxWidth: 880, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Công việc của tôi</h1>

        {error && note(<>Không tải được. <button type="button" onClick={load} style={{ border: 0, background: 'none', color: C.accent, cursor: 'pointer' }}>Thử lại</button></>)}
        {!error && items === null && note(<><Spinner /> Đang tải…</>)}
        {!error && items?.length === 0 && note('Bạn chưa được giao công việc nào.')}

        {!error && GROUPS.map(([category, title]) => {
          const rows = sortByPriority((items || []).filter((i) => (i.statusCategory || 'TODO') === category).sort(byDue));
          if (!rows.length) return null;
          return (
            <Section key={category} title={`${title} · ${rows.length}`}>
              <Card>
                {rows.map((i, index) => {
                  const overdue = i.dueDate && category !== 'DONE' && i.dueDate < today();
                  return (
                    <button
                      key={i.id}
                      type="button"
                      className="mw-row"
                      onClick={() => navigate(`/browse/${i.code}`)}
                      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, padding: '6px 12px', border: 0, borderTop: index ? `1px solid ${C.divider}` : 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', fontSize: 13, color: C.text, backgroundColor: 'transparent' }}
                    >
                      <span style={{ color: C.muted, fontSize: 12, flexShrink: 0 }}>{i.code}</span>
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.summary}</span>
                      <span style={{ fontSize: 12, color: C.muted, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.projectName}</span>
                      <span style={{ width: 80, flexShrink: 0 }}>{i.priority && <PriorityBadge priority={i.priority} />}</span>
                      <span style={{ fontSize: 12, width: 110, flexShrink: 0, color: overdue ? C.danger : C.muted }}>
                        {i.dueDate ? `${overdue ? 'Quá hạn ' : ''}${shortDate(i.dueDate)}` : ''}
                      </span>
                      <span style={{ fontSize: 12, color: C.muted, width: 110, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getStatusDisplayName(i.statusName)}
                      </span>
                    </button>
                  );
                })}
              </Card>
            </Section>
          );
        })}
      </div>
    </div>
  );
}
