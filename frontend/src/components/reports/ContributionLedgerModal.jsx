import { useEffect, useState } from 'react';
import { contributionApi } from '../../api.js';
import ModalShell, { InlineStatus } from '../ui/modal.jsx';
import { C } from '../ui/tokens.js';

const DAY_NAMES = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function formatDate(isoStr) {
  if (!isoStr) return '';
  const date = new Date(isoStr);
  const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const dayMonth = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return `${DAY_NAMES[date.getDay()]}, ${dayMonth} ${time}`;
}

function describe(item) {
  if (item.entryType === 'REOPENED') return 'bị mở lại';
  if (item.entryType === 'DELETED') return 'đã xóa';
  if (item.entryType === 'MANUAL_ADJUSTMENT') return `điều chỉnh${item.note ? ` (${item.note})` : ''}`;
  return item.note || 'hoàn thành';
}

const th = { padding: '8px 12px', fontWeight: 400, fontSize: 12, color: C.muted, textAlign: 'left', background: '#FAFAFB', borderBottom: `1px solid ${C.divider}`, whiteSpace: 'nowrap' };
const td = { padding: '10px 12px', borderBottom: `1px solid ${C.divider}`, verticalAlign: 'top' };

/** Sổ ghi công của giai đoạn: chỉ ghi thêm, không xóa. Sai thì ghi thêm dòng trừ. */
export default function ContributionLedgerModal({ projectId, sprintId, onClose }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await contributionApi.getLedger(projectId, { sprintId: sprintId || undefined });
        if (!cancelled) {
          setEntries(res?.data || []);
          setError('');
        }
      } catch (err) {
        console.warn('Không tải được Sổ ghi công:', err);
        if (!cancelled) setError('Không tải được Sổ ghi công');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, sprintId, reloadKey]);

  return (
    <ModalShell title="Sổ ghi công" size="xl" top="8vh" onClose={onClose} zIndex={1040} padded={false}>
      <div style={{ padding: '10px 16px', fontSize: 12, color: C.muted, borderBottom: `1px solid ${C.divider}` }}>
        Mỗi lần ghi công là một dòng. Sai thì ghi thêm dòng trừ, không xóa dòng cũ.
      </div>
      <div style={{ padding: loading || error || entries.length === 0 ? '0 16px' : 0 }}>
        <InlineStatus
          loading={loading}
          error={error}
          empty={!loading && !error && entries.length === 0 ? 'Chưa có giao dịch ghi công nào trong giai đoạn này.' : ''}
          onRetry={() => {
            setLoading(true);
            setReloadKey((k) => k + 1);
          }}
        />
        {!loading && !error && entries.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ ...th, width: 150 }}>Lúc</th>
                <th style={{ ...th, width: 160 }}>Thành viên</th>
                <th style={th}>Công việc</th>
                <th style={{ ...th, textAlign: 'right', width: 90 }}>Thay đổi</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((item) => {
                const pts = Number(item.points);
                const negative = pts < 0;
                return (
                  <tr key={item.id}>
                    <td style={{ ...td, color: C.muted, whiteSpace: 'nowrap' }}>{formatDate(item.createdAt)}</td>
                    <td style={{ ...td, fontWeight: 500 }}>{item.userName}</td>
                    <td style={td}>
                      {item.workItemCode && <span style={{ fontWeight: 500 }}>{item.workItemCode} </span>}
                      <span>{item.workItemTitle || 'Công việc'}</span>
                      <span style={{ color: negative ? C.danger : C.muted }}> · {describe(item)}</span>
                    </td>
                    <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 500, color: pts > 0 ? C.ok : negative ? C.danger : C.muted }}>
                      {pts > 0 ? `+${pts}` : pts} đ
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </ModalShell>
  );
}
