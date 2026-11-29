import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api.js';
import { AuthLayout, Field, Note } from '../components/ui/auth.jsx';

/** Nhập email để nhận link đặt lại mật khẩu. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      setLoading(true);
      const res = await authApi.forgotPassword(email.trim());
      setSent(res?.message || 'Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.');
    } catch {
      // interceptor đã hiện toast lỗi
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Đã gửi hướng dẫn">
        <Note tone="ok">{sent}</Note>
        <Link to="/login" className="au-btn p">Về trang đăng nhập</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout hero title="Quên mật khẩu" subtitle="Nhập email đã đăng ký. Liên kết đặt lại có hiệu lực 30 phút.">
      <form className="au-form" onSubmit={submit}>
        <Field
          label="Email"
          type="email"
          required
          autoFocus
          autoComplete="email"
          placeholder="ban@congty.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="au-btn p" disabled={loading}>
          {loading ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
        </button>
      </form>
      <div className="au-foot">
        <Link className="au-link m" to="/login">Quay lại đăng nhập</Link>
      </div>
    </AuthLayout>
  );
}
