/**
 * Thanh tiến độ 3 đoạn: Hoàn thành / Đang làm / Cần làm.
 * marker (0..100) vẽ vạch "lẽ ra" theo thời gian (BR-G14).
 */
export default function ProgressBar({ done = 0, inProgress = 0, todo = 0, height = 8, marker = null, title }) {
  const total = done + inProgress + todo;
  const pct = (n) => (total > 0 ? (n / total) * 100 : 0);
  const tip = title ?? (total > 0 ? `${done} xong · ${inProgress} đang làm · ${todo} cần làm` : 'Chưa có công việc');

  return (
    <div title={tip} style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          width: '100%',
          height,
          borderRadius: height,
          overflow: 'hidden',
          backgroundColor: '#E2E8F0',
        }}
      >
        <div style={{ width: `${pct(done)}%`, backgroundColor: '#16A34A' }} />
        <div style={{ width: `${pct(inProgress)}%`, backgroundColor: '#60A5FA' }} />
      </div>
      {marker != null && (
        <div
          title={`Theo thời gian lẽ ra đạt ${Math.floor(marker)}%`}
          style={{
            position: 'absolute',
            top: -3,
            left: `calc(${Math.min(100, Math.max(0, marker))}% - 1px)`,
            width: 2,
            height: height + 6,
            backgroundColor: '#0F172A',
            borderRadius: 1,
          }}
        />
      )}
    </div>
  );
}
