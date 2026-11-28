import { typeToken, priorityToken } from '../../constants/jiraTokens.js';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import { getStatusDisplayName } from '../../constants/workConstants.js';
import { C } from '../ui/tokens.js';

const STATUS_DOT = { TODO: C.idle, IN_PROGRESS: C.accent, DONE: C.ok };

/**
 * Một hàng công việc trên màn hình Kho việc & Kế hoạch (thuần trình bày, không biết gì về kéo thả).
 * isChild: thụt vào dưới dòng Hạng mục lớn.
 * Mỗi hàng: loại · mã · tiêu đề ... cảnh báo (chấm + chữ) · ưu tiên · điểm · trạng thái · người làm.
 */
export default function BacklogIssueRow({ item, onSelect, isDragging = false, dragHandleProps = {}, isChild = false }) {
  const type = typeToken(item.typeCode, item.typeName);
  const prio = priorityToken(item.priority);
  const isDone = item.statusCategory === 'DONE';
  const flags = [
    item.isBlocked && { key: 'b', color: C.danger, text: 'Bị chặn', title: 'Đang bị công việc khác cản trở' },
    item.isOverdue && { key: 'o', color: '#D97706', text: 'Quá hạn', title: 'Đã quá hạn' },
    item.completionPending && { key: 'p', color: '#D97706', text: 'Chờ duyệt', title: 'Tạm hoàn thành: đã báo xong, chờ Admin dự án xác nhận' },
  ].filter(Boolean);

  return (
    <div
      className="blg-row"
      onClick={() => onSelect?.(item.id)}
      {...dragHandleProps}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minHeight: 40,
        padding: `4px 12px 4px ${isChild ? 40 : 14}px`,
        backgroundColor: isDragging ? '#F4F5FB' : '#FFFFFF',
        borderTop: `1px solid ${C.divider}`,
        cursor: 'pointer',
        fontSize: 13,
        opacity: isDragging ? 0.6 : 1,
      }}
    >
      <span title={type.label} aria-hidden="true" style={{ flexShrink: 0, width: 8, height: 8, borderRadius: 2, backgroundColor: item.typeColor || type.color }} />

      <span style={{ flexShrink: 0, color: C.muted, fontSize: 12, minWidth: 64, textDecoration: isDone ? 'line-through' : 'none' }}>{item.code}</span>

      <span
        style={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: isDone ? C.muted : C.text,
          textDecoration: isDone ? 'line-through' : 'none',
        }}
      >
        {item.summary}
      </span>

      {!isChild && (item.epicCode || item.parentCode) && (
        <span title={`Hạng mục lớn: ${item.epicSummary || item.parentSummary || ''}`} style={{ flexShrink: 0, fontSize: 12, color: C.muted }}>
          {item.epicCode || item.parentCode}
        </span>
      )}

      {flags.map((f) => (
        <span key={f.key} title={f.title} style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: C.muted }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: f.color }} /> {f.text}
        </span>
      ))}

      {item.priority && item.priority !== 'MEDIUM' && (
        <span title={prio.label} style={{ flexShrink: 0, color: prio.color, fontSize: 14, lineHeight: 1 }}>
          {priorityGlyph(item.priority)}
        </span>
      )}

      {item.storyPoints != null && (
        <span title="Điểm ước lượng" style={{ flexShrink: 0, minWidth: 28, textAlign: 'right', fontSize: 12, color: C.muted }}>
          {Number(item.storyPoints)}
        </span>
      )}

      <span style={{ flexShrink: 0, width: 110, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.textSoft, overflow: 'hidden' }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: STATUS_DOT[item.statusCategory] || C.idle, flexShrink: 0 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getStatusDisplayName(item.statusName) || item.statusName}</span>
      </span>

      <span style={{ flexShrink: 0, width: 24, height: 24 }}>
        {item.assigneeId ? (
          <span
            title={item.assigneeName || 'Đã phân công'}
            style={{
              width: 24, height: 24, borderRadius: '50%',
              backgroundColor: getAvatarColor(item.assigneeName || item.assigneeId),
              color: '#FFFFFF', fontSize: 10, fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            {getInitials(item.assigneeName || '?')}
          </span>
        ) : (
          <span title="Chưa phân công" style={{ width: 24, height: 24, borderRadius: '50%', border: '1px dashed #C9CAD1', display: 'block', boxSizing: 'border-box' }} />
        )}
      </span>
    </div>
  );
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
