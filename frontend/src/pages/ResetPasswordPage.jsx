import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../api.js';
import { AuthLayout, Field, Note } from '../components/ui/auth.jsx';

/** Trang đích của link "Đặt lại mật khẩu": /reset-password?token=... */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) return setError('Mật khẩu phải có ít nhất 6 ký tự.');
    if (password !== confirm) return setError('Mật khẩu nhập lại không khớp.');
    try {
      setLoading(true);
      const res = await authApi.resetPassword(token, password);
      setDone(res?.message || 'Đặt lại mật khẩu thành công.');
    } catch (err) {
      setError(err?.message || 'Liên kết không hợp lệ hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout title="Liên kết không hợp lệ">
        <Note>Thiếu mã đặt lại mật khẩu trong liên kết.</Note>
        <Link to="/forgot-password" className="au-btn p">Yêu cầu liên kết mới</Link>
      </AuthLayout>
    );
  }
  if (done) {
    return (
      <AuthLayout title="Đã đổi mật khẩu">
        <Note tone="ok">{done}</Note>
        <Link to="/login" className="au-btn p">Đăng nhập</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout hero title="Đặt mật khẩu mới" subtitle="Tối thiểu 6 ký tự.">
      <form className="au-form" onSubmit={submit}>
        {error && <Note>{error}</Note>}
        <Field
          label="Mật khẩu mới"
          type="password"
          required
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={!!error && password.length < 6}
        />
        <Field
          label="Nhập lại mật khẩu"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={!!error && password !== confirm}
        />
        <button type="submit" className="au-btn p" disabled={loading}>
          {loading ? 'Đang lưu…' : 'Đổi mật khẩu'}
        </button>
      </form>
      <div className="au-foot">
        <span>Liên kết hết hạn? <Link className="au-link" to="/forgot-password">Yêu cầu lại</Link></span>
      </div>
    </AuthLayout>
  );
}
