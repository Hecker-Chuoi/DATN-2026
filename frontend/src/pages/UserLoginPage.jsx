import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi, userTokenStore } from '../api.js';
import { AuthLayout, Field, Note, GoogleMark } from '../components/ui/auth.jsx';

export default function UserLoginPage({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);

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
        userTokenStore.set(accessToken, refreshToken);
      }
      toast.success('Đăng nhập thành công!');
      if (onLoginSuccess) onLoginSuccess();
      const redirectPath = sessionStorage.getItem('redirect_after_login') || '/projects';
      sessionStorage.removeItem('redirect_after_login');
      navigate(redirectPath);
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin!');
      setNeedsVerification(err?.status === 403); // 403 = tài khoản chưa xác thực email
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      setResending(true);
      const res = await authApi.resendVerification(form.username.trim());
      toast.success(res?.message || 'Đã gửi lại email xác thực.');
    } catch {
      // interceptor đã hiện toast lỗi
    } finally {
      setResending(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const redirectUri = `${window.location.origin}/auth/callback`;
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
    <AuthLayout hero title="Đăng nhập" subtitle="Chào mừng quay lại Task Central.">
      <button type="button" className="au-btn" onClick={handleGoogleLogin} disabled={googleLoading}>
        <GoogleMark />
        {googleLoading ? 'Đang chuyển hướng…' : 'Đăng nhập bằng Google'}
      </button>

      <div className="au-or">hoặc dùng tài khoản</div>

      <form className="au-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <Note>
            <span>{error}</span>
            {needsVerification && (
              <button type="button" className="au-link" onClick={handleResendVerification} disabled={resending || !form.username}>
                {resending ? 'Đang gửi…' : 'Gửi lại email xác thực'}
              </button>
            )}
          </Note>
        )}
        <Field
          label="Tên đăng nhập"
          name="username"
          value={form.username}
          onChange={handleChange}
          placeholder="VD: nguyen.van.a"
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
          Chưa có tài khoản? <Link className="au-link" to="/register">Đăng ký</Link>
          {' · '}
          <Link className="au-link m" to="/forgot-password">Quên mật khẩu?</Link>
        </span>
        <small>
          Quản trị viên hệ thống? <Link className="au-link m" to="/admin/login">Cổng Quản trị</Link>
        </small>
      </div>
    </AuthLayout>
  );
}
