import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

export const GITHUB_OAUTH_CHANNEL = 'datn-github-oauth';

/**
 * Gửi kết quả OAuth về trang đã mở popup. Khi GitHub bắt đăng nhập lại, trình duyệt có thể cắt
 * window.opener (Cross-Origin-Opener-Policy của github.com) nên gửi thêm qua BroadcastChannel cùng origin.
 * Trang nhận bỏ qua mã trùng.
 */
function sendToApp(message) {
  if (window.opener) {
    try {
      window.opener.postMessage(message, window.location.origin);
    } catch {
      /* opener đã bị cắt: dùng kênh dự phòng bên dưới */
    }
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(GITHUB_OAUTH_CHANNEL);
    channel.postMessage(message);
    channel.close();
  }
}

export default function GitHubCallback() {
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');
  const hasDispatchedRef = useRef(false);

  const status = error ? 'error' : (code ? 'success' : 'processing');

  useEffect(() => {
    if (hasDispatchedRef.current) return;

    if (error) {
      hasDispatchedRef.current = true;
      sendToApp({ type: 'GITHUB_OAUTH_ERROR', error: errorDescription || error });
      setTimeout(() => window.close(), 2500);
      return;
    }

    if (code) {
      hasDispatchedRef.current = true;
      sendToApp({ type: 'GITHUB_OAUTH_CODE', code, state });
      // Tự động đóng cửa sổ popup sau khi gửi message
      setTimeout(() => window.close(), 800);
    }
  }, [code, state, error, errorDescription]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        backgroundColor: '#1B1B1F',
        color: '#FAFAFB',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding: 24,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          background: '#1B1B1F',
          borderRadius: 16,
          padding: '36px 32px',
          maxWidth: 420,
          width: '100%',
          boxShadow: 'none',
          border: '1px solid #3C3F45',
        }}
      >
        {status === 'processing' && (
          <>
            <Loader2 size={48} className="animate-spin" style={{ color: '#2563EB', margin: '0 auto 16px' }} />
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>Đang xác thực với GitHub...</h2>
            <p style={{ fontSize: 13, color: '#6B6F76', margin: 0 }}>Vui lòng đợi trong giây lát</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle size={48} style={{ color: '#2E9E5B', margin: '0 auto 16px' }} />
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px', color: '#2E9E5B' }}>
              Xác thực thành công!
            </h2>
            <p style={{ fontSize: 13, color: '#6B6F76', margin: 0 }}>
              Đang chuyển hướng dữ liệu về hệ thống. Cửa sổ này sẽ tự đóng...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle size={48} style={{ color: '#B42318', margin: '0 auto 16px' }} />
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px', color: '#B42318' }}>
              Xác thực thất bại
            </h2>
            <p style={{ fontSize: 13, color: '#6B6F76', margin: '0 0 16px' }}>
              {errorDescription || error || 'Không tìm thấy mã xác thực từ GitHub.'}
            </p>
            <button
              onClick={() => window.close()}
              style={{
                backgroundColor: '#3C3F45',
                color: '#FFFFFF',
                border: 'none',
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Đóng cửa sổ
            </button>
          </>
        )}
      </div>
    </div>
  );
}
