import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { authApi } from '../api.js';
import { AuthLayout, Note } from '../components/ui/auth.jsx';

/** Trang đích của link "Xác thực email": /verify-email?token=... */
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState(() =>
    token ? { status: 'loading', message: '' } : { status: 'error', message: 'Liên kết thiếu mã xác thực.' });
  const ran = useRef(false); // StrictMode gọi effect 2 lần; token chỉ dùng được 1 lần

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) return;
    authApi
      .verifyEmail(token)
      .then((res) => setState({ status: 'ok', message: res?.message || 'Xác thực email thành công.' }))
      .catch((err) => setState({ status: 'error', message: err?.message || 'Liên kết không hợp lệ hoặc đã hết hạn.' }));
  }, [token]);

  if (state.status === 'loading') {
    return (
      <AuthLayout title="Xác thực email">
        <div className="au-status" role="status">
          <Loader2 size={14} className="au-spin" aria-hidden="true" /> Đang xác thực…
        </div>
      </AuthLayout>
    );
  }
  if (state.status === 'ok') {
    return (
      <AuthLayout title="Đã xác thực email">
        <Note tone="ok">{state.message}</Note>
        <Link to="/login" className="au-btn p">Đăng nhập</Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Không xác thực được">
      <Note>{state.message}</Note>
      <Link to="/login" className="au-btn p">Về trang đăng nhập</Link>
      <div className="au-foot">
        <small>Nếu liên kết đã hết hạn, nhập tài khoản ở trang đăng nhập rồi chọn "Gửi lại email xác thực".</small>
      </div>
    </AuthLayout>
  );
}
