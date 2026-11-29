import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { C } from '../ui/tokens.js';

/**
 * Một cột trên bảng: tên cột + số lượng (kèm giới hạn WIP) + vùng thả.
 *
 * `forbidden` = thẻ đang kéo không thể chuyển sang cột này (quy trình không cho phép).
 * Khi đó vùng thả bị VÔ HIỆU HOÁ hẳn - trung thực hơn là để người dùng thả rồi mới báo lỗi.
 */
export default function BoardColumn({
  column,
  items,
  laneKey = null,
  forbidden = false,
  onSelectItem,
  renderCard,
}) {
  const droppableId = laneKey ? `col:${column.id}|lane:${laneKey}` : `col:${column.id}`;
  const { setNodeRef, isOver } = useDroppable({ id: droppableId, disabled: forbidden });

  const overMax = column.maxWipLimit != null && items.length > column.maxWipLimit;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minWidth: 280,
        backgroundColor: isOver ? '#F4F5FB' : '#F7F7F9',
        border: `1px solid ${overMax ? C.danger : isOver ? C.accent : 'transparent'}`,
        borderRadius: 8,
        transition: 'background-color .15s ease, border-color .15s ease',
        opacity: forbidden ? 0.45 : 1,
      }}
    >
      <div style={{ padding: '10px 12px 8px 12px', display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: C.text }}>{column.name}</h3>
        <WipBadge current={items.length} max={column.maxWipLimit} min={column.minWipLimit} />
      </div>

      <div
        ref={setNodeRef}
        style={{
          flex: 1,
          minHeight: 80,
          padding: '0 8px 10px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          overflowY: 'auto',
        }}
      >
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.length === 0 ? (
            <div style={{ padding: '16px 8px', fontSize: 12, color: C.muted }}>
              {forbidden ? 'Không thể chuyển sang cột này' : 'Chưa có công việc'}
            </div>
          ) : (
            items.map((item) => renderCard(item, onSelectItem))
          )}
        </SortableContext>
      </div>
    </div>
  );
}

/** Hiện "3" hoặc "2/4" (số việc / giới hạn WIP); quá giới hạn thì chữ đỏ, dưới mức tối thiểu thì chữ cam. */
export function WipBadge({ current, max, min }) {
  const overMax = max != null && current > max;
  const belowMin = min != null && current < min;
  const color = overMax ? C.danger : belowMin ? '#B45309' : C.muted;

  return (
    <span
      title={
        max != null
          ? `Giới hạn việc đang làm tối đa: ${max}`
          : belowMin
            ? `Dưới giới hạn việc đang làm tối thiểu: ${min}`
            : undefined
      }
      style={{ fontSize: 12, color }}
    >
      {max != null ? `${current}/${max}${overMax ? ' · vượt giới hạn' : ''}` : current}
    </span>
  );
}
