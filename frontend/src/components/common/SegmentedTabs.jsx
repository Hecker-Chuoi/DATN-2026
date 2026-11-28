import { C } from '../ui/tokens.js';

/**
 * Bộ chuyển chế độ xem: các nút phẳng, mục đang chọn nền xám nhạt.
 * Dùng cho cấp điều hướng thứ 2 bên trong một tab (vd. Danh sách / Biểu đồ, hoặc chọn loại biểu đồ).
 *
 * items: [{ id, label }]  (icon bị bỏ qua để giao diện gọn hơn)
 */
export default function SegmentedTabs({ items, value, onChange }) {
  return (
    <div role="tablist" style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      <style>{`
        .sg-tab{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
        .sg-tab:hover{background:#F4F4F7}
        .sg-tab[aria-selected="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .sg-tab:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
      `}</style>
      {items.map(({ id, label }) => (
        <button key={id} type="button" role="tab" className="sg-tab" aria-selected={value === id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
