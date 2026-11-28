import { Clock } from 'lucide-react';
import { typeToken, priorityToken } from '../../constants/jiraTokens.js';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import { C } from '../ui/tokens.js';

/**
 * Thẻ công việc trên bảng - THUẦN TRÌNH BÀY, không biết gì về kéo thả.
 * Mỗi dòng một ý: mã + loại, tiêu đề (tối đa 2 dòng), cảnh báo (chấm + chữ), tiến độ việc con, hạn + điểm + người làm.
 * Không đổ bóng; màu chỉ dùng để báo trạng thái cần chú ý (bị chặn, quá hạn, chờ duyệt).
 */
export default function BoardCard({ item, isOverlay = false, onSelect, dragHandleProps = {} }) {
  const type = typeToken(item.typeCode, item.typeName);
  const prio = priorityToken(item.priority);
  const progress = subtaskProgress(item.subtaskCount, item.subtaskDoneCount);
  const flags = [
    item.completionPending && { key: 'pending', color: '#D97706', text: 'Chờ duyệt hoàn thành', title: 'Tạm hoàn thành: đã báo xong, chờ Admin dự án xác nhận' },
    item.isBlocked && { key: 'blocked', color: C.danger, text: 'Bị chặn', title: 'Bị công việc tiền đề cản trở' },
    item.isOverdue && { key: 'overdue', color: '#D97706', text: 'Quá hạn', title: 'Đã quá hạn' },
  ].filter(Boolean);

  return (
    <div
      className="bd-card"
      onClick={() => onSelect?.(item.id)}
      {...dragHandleProps}
      style={{
        backgroundColor: '#FFFFFF',
        border: `1px solid ${C.border}`,
        borderRadius: 8,
        padding: '10px 12px',
        cursor: 'pointer',
        boxShadow: isOverlay ? '0 0 0 2px rgba(37,99,235,0.35)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }}>
        <span title={type.label} style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: item.typeColor || type.color, flexShrink: 0 }} />
        <span style={{ fontWeight: 500 }}>{item.code}</span>
        {item.parentCode && <span title="Hạng mục cha" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>· {item.parentCode}</span>}
        {item.priority && item.priority !== 'MEDIUM' && (
          <span title={prio.label} style={{ marginLeft: 'auto', color: prio.color, fontSize: 13, lineHeight: 1 }}>
            {priorityGlyph(item.priority)}
          </span>
        )}
      </div>

      <div
        style={{
          fontSize: 13,
          lineHeight: 1.4,
          color: C.text,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}
      >
        {item.summary}
      </div>

      {flags.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px 10px', flexWrap: 'wrap', fontSize: 12, color: C.muted }}>
          {flags.map((f) => (
            <span key={f.key} title={f.title} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: f.color }} /> {f.text}
            </span>
          ))}
        </div>
      )}

      {progress && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} title={`${progress.done}/${progress.total} việc con đã xong`}>
          <div style={{ flex: 1, height: 3, borderRadius: 999, backgroundColor: '#ECECEF' }}>
            <div style={{ width: `${progress.percent}%`, height: '100%', borderRadius: 999, backgroundColor: progress.percent === 100 ? C.ok : C.accent }} />
          </div>
          <span style={{ fontSize: 12, color: C.muted }}>
            {progress.done}/{progress.total}
          </span>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 22, fontSize: 12, color: C.muted }}>
          {item.dueDate && (
            <span title="Hạn chót" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: item.isOverdue ? C.danger : C.muted }}>
              <Clock size={11} aria-hidden="true" /> {formatDate(item.dueDate)}
            </span>
          )}
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            {item.storyPoints != null && <span title="Điểm ước lượng">{Number(item.storyPoints)} điểm</span>}
            {item.assigneeId ? (
              <span
                title={item.assigneeName || 'Đã phân công'}
                style={{
                  width: 22, height: 22, borderRadius: '50%',
                  backgroundColor: getAvatarColor(item.assigneeName || item.assigneeId),
                  color: '#FFFFFF', fontSize: 10, fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {getInitials(item.assigneeName || '?')}
              </span>
            ) : (
              <span title="Chưa phân công" style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed #C9CAD1' }} />
            )}
          </span>
        </div>
    </div>
  );
}

function subtaskProgress(total, done) {
  const t = Number(total) || 0;
  if (t <= 0) return null;
  const d = Math.max(0, Number(done) || 0);
  return { total: t, done: d, percent: Math.min(100, Math.round((d / t) * 100)) };
}

function priorityGlyph(priority) {
  switch (priority) {
    case 'HIGHEST': return '⇈';
    case 'HIGH': return '↑';
    case 'LOW': return '↓';
    case 'LOWEST': return '⇊';
    default: return '=';
  }
}

function formatDate(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
}
