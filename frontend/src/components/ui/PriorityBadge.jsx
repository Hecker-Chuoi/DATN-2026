import { getPriorityConfig } from '../../utils/priorityConfig.js';

/** Nhãn độ ưu tiên: chữ trên nền màu, màu càng nóng càng gấp. */
export default function PriorityBadge({ priority, style }) {
  const p = getPriorityConfig(priority);
  return (
    <span
      title={`Độ ưu tiên: ${p.label}`}
      style={{
        display: 'inline-block', flexShrink: 0, padding: '1px 7px', borderRadius: 4,
        fontSize: 11, fontWeight: 600, lineHeight: '16px', whiteSpace: 'nowrap',
        color: p.color, backgroundColor: p.bgColor, ...style,
      }}
    >
      {p.label}
    </span>
  );
}
