import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api';
import { AuthLayout, Field, Note } from '../components/ui/auth.jsx';

/** Chỉ nhận đường dẫn nội bộ (bắt đầu bằng một dấu "/"), tránh chuyển hướng ra trang ngoài. */
const safeNext = (next) => (next && /^\/(?!\/)/.test(next) ? next : null);

export default function RegisterPage() {
  const navigate = useNavigate();
  // Link trong email mời: /register?email=...&next=/invitations
  const [params] = useSearchParams();
  const invitedEmail = params.get('email') || '';
  const [form, setForm] = useState({
    username: '',
    password: '',
    email: invitedEmail,
    firstName: '',
    lastName: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.username || !form.password || !form.email) {
      setError('Vui lòng điền các trường bắt buộc (Tên đăng nhập, Mật khẩu, Email).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await authApi.register(form);
      // Đăng nhập xong thì vào thẳng trang lời mời (nếu mở link xác thực ở tab khác, vẫn thấy lời mời ở chuông / sidebar)
      const next = safeNext(params.get('next'));
      if (next) sessionStorage.setItem('redirect_after_login', next);
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 5000);
    } catch (err) {
      setError(err.message || 'Đăng ký thất bại. Vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout hero title="Tạo tài khoản" subtitle="Dùng email thật để nhận liên kết xác thực.">
      <form className="au-form" onSubmit={handleSubmit} noValidate>
        {error && <Note>{error}</Note>}
        {invitedEmail && !success && (
          <Note tone="ok">
            Lời mời được gửi tới {invitedEmail}. Hãy đăng ký bằng đúng email này để nhận lời mời.
          </Note>
        )}
        {success && (
          <Note tone="ok">
            Đã gửi email xác thực tới {form.email}. Mở email và bấm "Xác thực email" trước khi đăng nhập. Đang chuyển sang trang đăng nhập…
          </Note>
        )}
        <div className="au-row2">
          <Field label="Tên" name="firstName" value={form.firstName} onChange={handleChange} placeholder="Văn" autoComplete="given-name" autoFocus />
          <Field label="Họ và tên đệm" name="lastName" value={form.lastName} onChange={handleChange} placeholder="Nguyễn" autoComplete="family-name" />
        </div>
        <Field
          label="Tên đăng nhập"
          name="username"
          value={form.username}
          onChange={handleChange}
          placeholder="nguyen.van.a"
          autoComplete="username"
          required
          error={!!error && !form.username}
        />
        <Field
          label="Email"
          type="email"
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder="ban@congty.com"
          autoComplete="email"
          required
          error={!!error && !form.email}
        />
        <Field
          label="Mật khẩu"
          type="password"
          name="password"
          value={form.password}
          onChange={handleChange}
          placeholder="••••••••"
          autoComplete="new-password"
          required
          error={!!error && !form.password}
        />
        <button type="submit" className="au-btn p" disabled={loading || success}>
          {loading ? 'Đang tạo…' : 'Đăng ký'}
        </button>
      </form>

      <div className="au-foot">
        <span>
          Đã có tài khoản? <Link className="au-link" to="/login">Đăng nhập</Link>
        </span>
      </div>
    </AuthLayout>
  );
}
