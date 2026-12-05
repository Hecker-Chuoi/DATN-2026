import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { workItemApi } from '../../api.js';
import { getStatusDisplayName } from '../../constants/workConstants.js';
import { C } from '../ui/tokens.js';

const formatDateTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
};

/**
 * Nút "Chờ xác nhận (n)": các công việc đang "Tạm hoàn thành" của dự án (cả trong giai đoạn lẫn kho việc).
 * Bấm một dòng để mở chi tiết — Admin dự án xác nhận / từ chối ngay trong modal.
 * Ẩn khi không có yêu cầu nào.
 */
export default function PendingCompletionsButton({ projectId, refreshKey, isAdmin, onOpenItem }) {
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!projectId) return undefined;
    let cancelled = false;
    workItemApi
      .listCompletionRequests(projectId)
      .then((res) => {
        if (!cancelled) setRequests(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err) => console.debug('Không tải được yêu cầu xác nhận hoàn thành:', err));
    return () => {
      cancelled = true;
    };
  }, [projectId, refreshKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (requests.length === 0) return null;

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={isAdmin ? 'Các công việc đang chờ bạn xác nhận hoàn thành' : 'Các công việc đang chờ Admin dự án xác nhận hoàn thành'}
        style={{
          height: 32,
          padding: '0 12px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          borderRadius: 6,
          border: '1px solid #DCDCE1',
          background: open ? '#F4F4F7' : '#FFFFFF',
          color: C.text,
          fontSize: 13,
          fontWeight: 500,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#D97706' }} />
        Chờ xác nhận ({requests.length})
        <ChevronDown size={12} color={C.muted} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            right: 0,
            top: 36,
            width: 340,
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: 360,
            overflowY: 'auto',
            background: '#FFFFFF',
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            zIndex: 30,
          }}
        >
          <div style={{ padding: '8px 12px', fontSize: 12, color: C.muted, borderBottom: `1px solid ${C.divider}` }}>
            {isAdmin ? 'Mở công việc để xác nhận hoặc từ chối.' : 'Chỉ Admin dự án mới xác nhận được các công việc này.'}
          </div>
          {requests.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              className="pc-item"
              onClick={() => {
                setOpen(false);
                onOpenItem?.(r.workItemId);
              }}
            >
              <div style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <span style={{ color: C.muted, marginRight: 6 }}>{r.workItemCode}</span>
                {r.workItemSummary}
              </div>
              <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                {r.requestedByName || 'Thành viên'} · {formatDateTime(r.requestedAt)}
                {r.targetStatusName ? ` → ${getStatusDisplayName(r.targetStatusName)}` : ''}
              </div>
            </button>
          ))}
          <style>{`
            .pc-item{display:block;width:100%;text-align:left;padding:8px 12px;border:0;border-bottom:1px solid ${C.divider};background:transparent;font-family:inherit;color:${C.text};cursor:pointer}
            .pc-item:hover{background:#F4F4F7}
            .pc-item:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
          `}</style>
        </div>
      )}
    </div>
  );
}
