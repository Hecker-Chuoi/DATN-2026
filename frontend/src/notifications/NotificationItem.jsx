import { Check, Circle, Trash2 } from 'lucide-react';
import { C } from '../components/ui/tokens.js';
import { ACTION_COLOR, CATEGORY_META, formatRelative, plainTitle, renderTitle, SEVERITY_META } from './notificationFormat.jsx';

/**
 * Một dòng thông báo: chấm xanh khi chưa đọc, biểu tượng nhóm, tiêu đề (đậm hơn khi chưa đọc),
 * dòng phụ, dự án · thời gian, trạng thái "Cần xử lý" / mức độ (chấm + chữ), nút đọc–chưa đọc và xoá.
 * Kiểu dáng `.nt-*` được khai báo trong NotificationPanel.
 */
export default function NotificationItem({ n, onOpen, onToggleRead, onDelete, compact = false }) {
  const sev = SEVERITY_META[n.severity] || SEVERITY_META.INFO;
  const cat = CATEGORY_META[n.category] || CATEGORY_META.TASK;
  const CatIcon = cat.Icon;
  const unread = !n.read;
  const pendingAction = n.actionRequired && !n.actionResolved;
  const context = n.projectName || n.workspaceName;

  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className="nt-item"
      aria-label={plainTitle(n.title)}
      onClick={() => onOpen?.(n)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen?.(n);
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: compact ? '10px 8px 10px 12px' : '12px 12px 12px 16px',
        borderBottom: `1px solid ${C.divider}`,
        cursor: n.link ? 'pointer' : 'default',
        opacity: n.actionRequired && n.actionResolved ? 0.7 : 1,
      }}
    >
      <span
        aria-hidden="true"
        title={unread ? 'Chưa đọc' : undefined}
        style={{ width: 6, height: 6, borderRadius: '50%', marginTop: 7, flexShrink: 0, background: unread ? C.accent : 'transparent' }}
      />
      <span title={cat.label} style={{ color: C.muted, marginTop: 2, flexShrink: 0, display: 'flex' }}>
        <CatIcon size={15} />
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, lineHeight: 1.45, color: C.text, fontWeight: unread ? 500 : 400, overflowWrap: 'anywhere' }}>
          {renderTitle(n.title)}
        </div>
        {n.body && <div style={{ fontSize: 12, color: C.muted, marginTop: 2, overflowWrap: 'anywhere', lineHeight: 1.4 }}>{n.body}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 10px', marginTop: 4, fontSize: 12, color: C.muted }}>
          <span>
            {context ? `${context} · ` : ''}
            {formatRelative(n.updatedAt || n.createdAt)}
          </span>
          {(n.severity === 'WARNING' || n.severity === 'URGENT') && <Dot color={sev.color}>{sev.label}</Dot>}
          {n.actionRequired && (pendingAction ? <Dot color={ACTION_COLOR.color}>Cần xử lý</Dot> : <Dot color={C.idle}>Đã xử lý</Dot>)}
          {n.actorCount > 1 && <span title="Đã gộp các cập nhật">{n.actorCount} người</span>}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <IconButton title={unread ? 'Đánh dấu đã đọc' : 'Đánh dấu chưa đọc'} onClick={stop(() => onToggleRead?.(n, unread))}>
          {unread ? <Check size={14} /> : <Circle size={13} />}
        </IconButton>
        <IconButton title="Xoá thông báo" danger onClick={stop(() => onDelete?.(n))}>
          <Trash2 size={14} />
        </IconButton>
      </div>
    </div>
  );
}

function Dot({ color, children }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color }} />
      {children}
    </span>
  );
}

function IconButton({ title, onClick, danger = false, children }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className={`nt-ib${danger ? ' danger' : ''}`}>
      {children}
    </button>
  );
}
