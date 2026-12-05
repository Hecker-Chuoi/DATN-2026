import { typeToken } from '../../constants/jiraTokens.js';
import PriorityBadge from '../ui/PriorityBadge.jsx';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import { getStatusDisplayName } from '../../constants/workConstants.js';
import { C } from '../ui/tokens.js';

/** Cột dùng chung cho dòng tiêu đề bảng (SprintAccordion) và từng hàng. */
export const BACKLOG_COLUMNS = 'minmax(280px, 1fr) 140px 100px 160px 80px';

const STATUS_DOT = { TODO: C.idle, IN_PROGRESS: C.accent, DONE: C.ok };

/**
 * Một hàng công việc trên màn hình Kho việc & Kế hoạch (thuần trình bày, không biết gì về kéo thả).
 * isChild: thụt vào dưới dòng Hạng mục lớn.
 * Hàng dạng bảng: công việc (loại · mã · tiêu đề · cảnh báo) | trạng thái | ưu tiên | người làm | điểm.
 */
export default function BacklogIssueRow({ item, onSelect, isDragging = false, dragHandleProps = {}, isChild = false, depth = 0 }) {
  const type = typeToken(item.typeCode, item.typeName);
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
        display: 'grid',
        gridTemplateColumns: BACKLOG_COLUMNS,
        alignItems: 'center',
        minHeight: 44,
        padding: '4px 14px',
        backgroundColor: isDragging ? '#F4F5FB' : '#FFFFFF',
        borderTop: `1px solid ${C.divider}`,
        cursor: 'pointer',
        fontSize: 13,
        opacity: isDragging ? 0.6 : 1,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, paddingRight: 12, paddingLeft: depth ? depth * 26 : isChild ? 26 : 0 }}>
        <span title={type.label} aria-hidden="true" style={{ flexShrink: 0, width: 8, height: 8, borderRadius: 2, backgroundColor: item.typeColor || type.color }} />

        <span style={{ flexShrink: 0, color: C.muted, fontSize: 12, minWidth: 64, textDecoration: isDone ? 'line-through' : 'none' }}>{item.code}</span>

        <span
          title={item.summary}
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

        {!isChild && !depth && (item.epicCode || item.parentCode) && (
          <span title={`Hạng mục lớn: ${item.epicSummary || item.parentSummary || ''}`} style={{ flexShrink: 0, fontSize: 12, color: C.muted }}>
            {item.epicCode || item.parentCode}
          </span>
        )}

        {flags.map((f) => (
          <span key={f.key} title={f.title} style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: C.muted }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: f.color }} /> {f.text}
          </span>
        ))}
      </div>

      <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingRight: 8, fontSize: 12, color: C.textSoft }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: STATUS_DOT[item.statusCategory] || C.idle, flexShrink: 0 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getStatusDisplayName(item.statusName) || item.statusName}</span>
      </span>

      <div>{item.priority && <PriorityBadge priority={item.priority} />}</div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingRight: 8, fontSize: 12 }}>
        {item.assigneeId ? (
          <>
            <span
              aria-hidden="true"
              style={{
                width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                backgroundColor: getAvatarColor(item.assigneeName || item.assigneeId),
                color: '#FFFFFF', fontSize: 10, fontWeight: 600,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {getInitials(item.assigneeName || '?')}
            </span>
            <span title={item.assigneeName} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.textSoft }}>
              {item.assigneeName || 'Đã phân công'}
            </span>
          </>
        ) : (
          <span style={{ color: C.muted }}>Chưa phân công</span>
        )}
      </div>

      <span style={{ textAlign: 'right', fontSize: 12, color: C.muted }}>
        {item.storyPoints != null ? `${Number(item.storyPoints)} điểm` : '—'}
      </span>
    </div>
  );
}
