const ITEM_DOT = { TODO: '#A0A3AA', IN_PROGRESS: '#2563EB', DONE: '#2E9E5B' };

/** Chip công việc trong tin nhắn: chấm trạng thái + mã + tiêu đề rút gọn; bấm để mở chi tiết. */
export default function ItemChip({ code, item, onOpenItem }) {
  if (!item) {
    return (
      <span
        title="Công việc không còn hoặc bạn không xem được"
        style={{ color: '#6B6F76', textDecoration: 'line-through', textDecorationColor: '#A0A3AA' }}
      >
        #{code}
      </span>
    );
  }
  const tip = [item.code, item.summary, item.typeName, item.statusName].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      title={tip}
      onClick={() => onOpenItem?.(item.id)}
      disabled={!onOpenItem}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        maxWidth: '100%',
        verticalAlign: 'baseline',
        margin: '1px 0',
        padding: '0 7px',
        height: 22,
        border: '1px solid #E6E6EA',
        borderRadius: 6,
        background: '#FFFFFF',
        color: '#1B1B1F',
        font: 'inherit',
        fontSize: 12.5,
        lineHeight: 1,
        cursor: onOpenItem ? 'pointer' : 'default',
      }}
    >
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: ITEM_DOT[item.statusCategory] || '#A0A3AA' }} />
      <span style={{ fontWeight: 600, flexShrink: 0 }}>{item.code}</span>
      {item.summary && (
        <span style={{ color: '#6B6F76', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{item.summary}</span>
      )}
    </button>
  );
}
