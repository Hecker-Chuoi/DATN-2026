import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi, adminTokenStore } from '../api.js';
import { AuthLayout, Field, Note, GoogleMark } from '../components/ui/auth.jsx';

export default function LoginPage({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const expiredMsg = sessionStorage.getItem('session_expired_notice');
    if (expiredMsg) {
      toast.error(expiredMsg);
      sessionStorage.removeItem('session_expired_notice');
    }
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.username || !form.password) {
      setError('Vui lòng nhập Tên đăng nhập và Mật khẩu.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authApi.login(form.username, form.password);
      const accessToken = res?.data?.access_token;
      const refreshToken = res?.data?.refresh_token;
      if (accessToken) {
        adminTokenStore.set(accessToken, refreshToken);
      }
      toast.success('Đăng nhập Quản trị viên thành công!');
      if (onLoginSuccess) onLoginSuccess();
      const redirectPath = sessionStorage.getItem('redirect_after_login') || '/admin';
      sessionStorage.removeItem('redirect_after_login');
      navigate(redirectPath);
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại. Kiểm tra lại thông tin!');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const redirectUri = `${window.location.origin}/admin/auth/callback`;
      const res = await authApi.googleInit(redirectUri);
      const authUrl = res?.data?.authorizationUrl;

      if (authUrl) {
        window.location.href = authUrl;
      } else {
        throw new Error('Không nhận được Authorization URL từ máy chủ');
      }
    } catch (err) {
      setError(err.message || 'Khởi tạo đăng nhập Google thất bại');
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout title="Đăng nhập quản trị" subtitle="Dành cho quản trị viên hệ thống.">
      <button type="button" className="au-btn" onClick={handleGoogleLogin} disabled={googleLoading}>
        <GoogleMark />
        {googleLoading ? 'Đang chuyển hướng…' : 'Đăng nhập bằng Google'}
      </button>

      <div className="au-or">hoặc dùng tài khoản</div>

      <form className="au-form" onSubmit={handleSubmit} noValidate>
        {error && <Note>{error}</Note>}
        <Field
          label="Tên đăng nhập"
          name="username"
          value={form.username}
          onChange={handleChange}
          autoComplete="username"
          autoFocus
          required
          error={!!error && !form.username}
        />
        <Field
          label="Mật khẩu"
          type="password"
          name="password"
          value={form.password}
          onChange={handleChange}
          placeholder="••••••••"
          autoComplete="current-password"
          required
          error={!!error && !form.password}
        />
        <button type="submit" className="au-btn p" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>

      <div className="au-foot">
        <span>
          <Link className="au-link m" to="/forgot-password">Quên mật khẩu?</Link>
        </span>
        <small>
          Thành viên không gian làm việc? <Link className="au-link m" to="/login">Đăng nhập tại đây</Link>
        </small>
      </div>
    </AuthLayout>
  );
}
