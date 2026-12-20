/** Biểu tượng Task Central: nền xanh, chữ T kèm huy hiệu hoàn thành. Dùng ở trang đăng nhập, thanh bên… */
export default function BrandMark({ size = 24, title }) {
  const thin = size <= 24;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      style={{ flexShrink: 0 }}
    >
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      {/* Chữ T */}
      <path d="M7 9h15M14.5 9v11.5" fill="none" stroke="#fff" strokeWidth={thin ? 3.6 : 3.4} strokeLinecap="round" strokeLinejoin="round" />
      {/* Huy hiệu tick: viền xanh để tách khỏi thân chữ T */}
      <circle cx="22.4" cy="22.4" r="7.1" fill="#2563EB" />
      <circle cx="22.4" cy="22.4" r="5.4" fill="#fff" />
      <path d="M19.92 22.5l1.94 2.05 3.35-3.78" fill="none" stroke="#2563EB" strokeWidth={thin ? 2.2 : 2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
