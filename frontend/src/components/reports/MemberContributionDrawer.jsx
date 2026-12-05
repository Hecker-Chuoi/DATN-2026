import { useEffect, useState } from 'react';
import { contributionApi } from '../../api.js';
import ModalShell, { InlineStatus } from '../ui/modal.jsx';
import { C } from '../ui/tokens.js';

const th = { padding: '8px 12px', fontWeight: 400, fontSize: 12, color: C.muted, textAlign: 'left', background: '#FAFAFB', borderBottom: `1px solid ${C.divider}`, whiteSpace: 'nowrap' };
const td = { padding: '10px 12px', borderBottom: `1px solid ${C.divider}`, verticalAlign: 'top' };

function Stat({ value, label, color }) {
  return (
    <div style={{ flex: 1, padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8 }}>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', color: color || C.text }}>{value}</div>
      <div style={{ fontSize: 12, color: C.muted }}>{label}</div>
    </div>
  );
}

function noteColor(note) {
  if (note?.includes('Đúng hạn')) return C.ok;
  if (note?.includes('Trễ')) return '#B45309';
  if (note?.includes('mở lại')) return C.danger;
  return C.muted;
}

/** Chi tiết đóng góp của một thành viên trong giai đoạn: số liệu, điểm theo tuần, danh sách công việc được ghi công. */
export default function MemberContributionDrawer({ projectId, userId, sprintId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await contributionApi.getMemberDetail(projectId, userId, { sprintId: sprintId || undefined });
        if (!cancelled) {
          setData(res?.data || null);
          setError('');
        }
      } catch (err) {
        console.warn('Không tải được chi tiết thành viên:', err);
        if (!cancelled) setError('Không tải được chi tiết thành viên');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, userId, sprintId, reloadKey]);

  const weekly = data?.weeklyPoints || [];
  const maxPts = Math.max(...weekly.map((p) => Number(p.points)), 10);

  return (
    <ModalShell
      title={`${data?.name || 'Chi tiết thành viên'} · ${data?.sprintName || 'Giai đoạn'}`}
      size="xl"
      top="8vh"
      onClose={onClose}
      zIndex={1040}
    >
      <InlineStatus
        loading={loading}
        error={error}
        empty={!loading && !error && !data ? 'Không tìm thấy dữ liệu.' : ''}
        onRetry={() => {
          setLoading(true);
          setReloadKey((k) => k + 1);
        }}
      />
      {!loading && !error && data && (
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 280px', maxWidth: 340, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <Stat value={data.totalPoints} label="Điểm" />
              <Stat value={data.completedTasks} label="Việc xong" />
              <Stat value={`${data.onTimeRatePercent}%`} label="Đúng hạn" color={C.ok} />
            </div>

            <div>
              <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>Điểm theo tuần</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, paddingBottom: 4, borderBottom: `1px solid ${C.border}` }}>
                {weekly.map((w, idx) => {
                  const barHeight = Math.max(6, (Number(w.points) / maxPts) * 100);
                  return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', minWidth: 0 }}>
                      <span style={{ fontSize: 12, fontWeight: 500, marginBottom: 4 }}>{w.points}</span>
                      <div style={{ width: '100%', maxWidth: 28, height: barHeight, backgroundColor: C.accent, borderRadius: '3px 3px 0 0' }} />
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                {weekly.map((w, idx) => (
                  <span key={idx} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 11, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {w.weekLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div style={{ flex: '2 1 420px', minWidth: 0, border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={th}>Việc</th>
                  <th style={{ ...th, textAlign: 'right', width: 80 }}>Ghi công</th>
                  <th style={{ ...th, width: 150 }}>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {(data.workItems || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ ...td, color: C.muted, fontSize: 12 }}>Chưa có công việc nào trong giai đoạn này.</td>
                  </tr>
                ) : (
                  data.workItems.map((item, idx) => {
                    const pts = Number(item.points);
                    return (
                      <tr key={idx}>
                        <td style={td}>
                          {item.code && <span style={{ color: C.muted, marginRight: 6 }}>{item.code}</span>}
                          {item.title}
                        </td>
                        <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 500, color: pts > 0 ? C.ok : pts < 0 ? C.danger : C.muted }}>
                          {pts > 0 ? `+${pts}` : pts}
                        </td>
                        <td style={{ ...td, color: noteColor(item.note), fontSize: 12 }}>{item.note || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
