import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useNotifications } from './NotificationContext.jsx';
import NotificationItem from './NotificationItem.jsx';
import { FILTERS } from './notificationFormat.jsx';
import { C } from '../components/ui/tokens.js';

/**
 * Danh sách thông báo kèm bộ lọc Tất cả / Chưa đọc / Cần xử lý.
 * Dùng cho popover ở chuông (compact) và trang /notifications.
 */
export default function NotificationPanel({ compact = false, onNavigate, maxHeight }) {
  const {
    items, filter, category, counts, loading, loaded, nextCursor, connected,
    load, loadMore, markRead, markAllRead, remove, open,
  } = useNotifications();

  // Mở bảng là tải lại trang đầu (số liệu mới nhất). Bảng nổi ở chuông luôn xem mọi nhóm, mọi dự án;
  // trang /notifications giữ nguyên bộ lọc nhóm / dự án đang chọn.
  useEffect(() => {
    if (compact) load({ filter, category: '', projectId: '' });
    else load({ filter, category });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasUnreadVisible = items.some((n) => !n.read);
  const emptyText = filter === 'unread'
    ? 'Bạn đã đọc hết thông báo.'
    : filter === 'action' ? 'Không còn việc nào cần bạn xử lý.' : 'Chưa có thông báo nào.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <style>{`
        .nt-item:hover{background:#F4F4F7}
        .nt-item:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .nt-ib{width:28px;height:28px;border:0;border-radius:6px;background:transparent;color:${C.muted};display:flex;align-items:center;justify-content:center;cursor:pointer}
        .nt-ib:hover{background:#ECECEF;color:${C.text}}
        .nt-ib.danger:hover{background:${C.dangerBg};color:${C.danger}}
        .nt-ib:focus-visible,.nt-tab:focus-visible,.nt-text:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .nt-tab{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
        .nt-tab:hover{background:#F4F4F7}
        .nt-tab[aria-selected="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .nt-text{border:0;background:none;padding:4px 6px;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.accent};cursor:pointer}
        .nt-text:disabled{color:${C.idle};cursor:default}
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: compact ? '0 10px 8px' : '0 12px 10px', borderBottom: `1px solid ${C.divider}`, flexWrap: 'wrap' }}>
        <div role="tablist" aria-label="Lọc thông báo" style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => {
            const count = f.id === 'unread' ? counts.total : f.id === 'action' ? counts.action : null;
            return (
              <button key={f.id} type="button" role="tab" className="nt-tab" aria-selected={filter === f.id} onClick={() => load({ filter: f.id })}>
                {f.label}
                {count > 0 && <span style={{ fontSize: 12, color: C.muted, fontWeight: 400 }}>{count > 99 ? '99+' : count}</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="nt-text" onClick={markAllRead} disabled={!hasUnreadVisible} style={{ marginLeft: 'auto' }}>
          {compact ? 'Đọc tất cả' : 'Đánh dấu tất cả đã đọc'}
        </button>
      </div>

      {!connected && loaded && (
        <div role="status" style={{ fontSize: 12, color: C.muted, padding: '6px 14px', borderBottom: `1px solid ${C.divider}` }}>
          Đang kết nối lại để nhận thông báo tức thì…
        </div>
      )}

      <div role="list" style={{ overflowY: 'auto', flex: 1, maxHeight: maxHeight || undefined }}>
        {items.map((n) => (
          <NotificationItem
            key={n.id}
            n={n}
            compact={compact}
            onOpen={(x) => { open(x); onNavigate?.(); }}
            onToggleRead={(x, read) => markRead(x, read)}
            onDelete={remove}
          />
        ))}
        {!loading && loaded && items.length === 0 && (
          <div role="status" style={{ padding: '32px 16px', color: C.muted, fontSize: 13 }}>{emptyText}</div>
        )}
        {loading && (
          <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 16, color: C.muted, fontSize: 13 }}>
            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Đang tải…
          </div>
        )}
        {!loading && nextCursor && (
          <div style={{ padding: 10 }}>
            <button type="button" className="nt-text" onClick={loadMore}>Tải thêm</button>
          </div>
        )}
      </div>
    </div>
  );
}
