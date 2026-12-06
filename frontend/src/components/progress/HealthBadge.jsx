import { healthToken } from '../../utils/progress.js';

/** Huy hiệu tình trạng dự án. Luôn có chữ (không chỉ màu) để người mù màu đọc được. */
export default function HealthBadge({ level, size = 'sm', title }) {
  const t = healthToken(level);
  const big = size === 'md';
  return (
    <span
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: big ? '4px 12px' : '2px 8px',
        borderRadius: 999,
        fontSize: big ? 13 : 11,
        fontWeight: 600,
        color: t.color,
        backgroundColor: t.bg,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: big ? 8 : 6, height: big ? 8 : 6, borderRadius: '50%', backgroundColor: t.color }} />
      {t.label}
    </span>
  );
}
