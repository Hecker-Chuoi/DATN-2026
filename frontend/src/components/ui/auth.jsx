import './auth.css';
import BrandMark from './BrandMark.jsx';

/**
 * Khung trang công khai (đăng nhập, đăng ký, quên mật khẩu…).
 * hero: thêm nửa trái giới thiệu sản phẩm (ẩn khi màn hẹp); không có thì chỉ một cột 360px căn giữa.
 */
export function AuthLayout({ title, subtitle, children, hero = false }) {
  const form = (
    <div className="au-col">
      <header>
        <div className={hero ? 'au-brand-sm' : undefined} style={{ marginBottom: 12 }}>
          <BrandMark size={hero ? 28 : 24} />
        </div>
        <h1 className="au-h1">{title}</h1>
        {subtitle && <p className="au-sub">{subtitle}</p>}
      </header>
      {children}
    </div>
  );
  if (!hero) return <main className="au-page">{form}</main>;
  return (
    <div className="au-split">
      <AuthHero />
      <main className="au-page au-formside">{form}</main>
    </div>
  );
}

const PREVIEW = [
  { dot: '#A0A3AA', name: 'Cần làm', n: 2, cards: [['Thiết kế trang đăng nhập', 'TC-12', '#7C5CFC', 'T'], ['Viết tài liệu API', 'TC-15', '#F59E0B', 'H']] },
  { dot: '#2563EB', name: 'Đang thực hiện', n: 1, cards: [['Tích hợp thông báo thời gian thực', 'TC-09', '#2563EB', 'S']] },
  { dot: '#2E9E5B', name: 'Hoàn thành', n: 2, cards: [['Cấu hình quy trình dự án', 'TC-04', '#14B8A6', 'L', true], ['Thiết lập phân quyền', 'TC-02', '#2563EB', 'S', true]] },
];

/** Nửa trái: giới thiệu ngắn và bản xem trước bảng công việc (tĩnh, chỉ để minh họa). */
function AuthHero() {
  return (
    <aside className="au-hero" aria-hidden="true">
      <div className="au-hero-brand">
        <BrandMark size={28} />
        <span>Task Central</span>
      </div>
      <div className="au-hero-copy">
        <h2>Mọi công việc,<br />một nơi theo dõi.</h2>
        <p>Lập kế hoạch, giao việc và xem tiến độ của cả nhóm trên cùng một bảng.</p>
      </div>
      <div className="au-prev">
        <div className="au-prev-head">
          <b>Giai đoạn 3</b><span>·</span><span>5 công việc</span>
          <span style={{ flex: 1 }} />
          <span className="au-prev-bar"><i /></span>
          <span>40%</span>
        </div>
        <div className="au-prev-cols">
          {PREVIEW.map((col) => (
            <div className="au-prev-col" key={col.name}>
              <div className="au-prev-colh"><span className="au-dot" style={{ background: col.dot }} />{col.name} · {col.n}</div>
              {col.cards.map(([t, id, color, ini, done]) => (
                <div className="au-prev-card" key={id}>
                  <span style={done ? { color: '#6B6F76', textDecoration: 'line-through' } : undefined}>{t}</span>
                  <div className="au-prev-meta"><span>{id}</span><span style={{ flex: 1 }} /><i style={{ background: color }}>{ini}</i></div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="au-hero-feats">
        <div><b>Bảng và giai đoạn</b><span>Kéo thả trạng thái, theo dõi vận tốc.</span></div>
        <div><b>Báo cáo tự động</b><span>Burndown, đóng góp từng thành viên.</span></div>
        <div><b>Phân quyền theo dự án</b><span>Mỗi người chỉ thấy phần của mình.</span></div>
      </div>
    </aside>
  );
}

/** Ô nhập kèm nhãn; `error` đánh dấu ô lỗi, `hint` là dòng gợi ý 12px. */
export function Field({ label, hint, error, ...inputProps }) {
  return (
    <label className="au-field">
      {label}
      <input className="au-in" aria-invalid={error ? 'true' : undefined} {...inputProps} />
      {hint && <span className="au-hint">{hint}</span>}
    </label>
  );
}

/** Thông báo một dòng: mặc định là lỗi (nền dangerBg), `tone="ok"` là thông tin trung tính. */
export function Note({ tone = 'error', children }) {
  return (
    <div className={`au-note${tone === 'ok' ? ' ok' : ''}`} role={tone === 'ok' ? 'status' : 'alert'}>
      {children}
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}
