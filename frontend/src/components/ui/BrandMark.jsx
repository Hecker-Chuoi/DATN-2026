/** Biểu tượng DevCentral: nền xanh, chữ D kèm dấu hoàn thành. Dùng ở trang đăng nhập, thanh bên… */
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
      <path d="M10.5 8.5h5a7.5 7.5 0 0 1 0 15h-5z" fill="none" stroke="#fff" strokeWidth={thin ? 2.6 : 2.4} strokeLinejoin="round" />
      <path d="M13.6 16.2l2.1 2.1 3.9-4.2" fill="none" stroke="#fff" strokeWidth={thin ? 2.2 : 2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
