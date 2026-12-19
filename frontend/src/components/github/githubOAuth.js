import { githubIntegrationApi } from '../../api.js';
import { GITHUB_OAUTH_CHANNEL } from '../../pages/GitHubCallback.jsx';

/**
 * Liên kết tài khoản GitHub của người đang đăng nhập (token dùng chung mọi dự án) mà không rời màn hình hiện tại.
 * PHẢI gọi trực tiếp trong sự kiện bấm: popup được mở trước mọi await, nếu không trình duyệt chặn lặng lẽ.
 * projectId chỉ dùng để server ký `state` chống CSRF.
 * Trả về trạng thái GitHub mới; ném Error có message tiếng Việt khi bị chặn / thất bại / người dùng đóng cửa sổ.
 */
export function connectGitHubAccount(projectId) {
  const width = 600;
  const height = 720;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;
  const popup = window.open('', 'github_oauth_popup',
    `width=${width},height=${height},top=${top},left=${left},status=no,toolbar=no,menubar=no`);
  if (!popup) {
    return Promise.reject(new Error('Trình duyệt đang chặn cửa sổ bật lên. Cho phép popup với trang này rồi bấm lại.'));
  }
  try {
    popup.document.title = 'Kết nối GitHub';
    popup.document.body.style.cssText = 'font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#6B6F76';
    popup.document.body.textContent = 'Đang mở GitHub…';
  } catch {
    /* cửa sổ cũ đang ở trang khác origin: sẽ chuyển URL bên dưới */
  }

  return new Promise((resolve, reject) => {
    let done = false;
    let handling = false;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(GITHUB_OAUTH_CHANNEL) : null;
    let watch = null;
    let giveUp = null;

    const cleanup = () => {
      window.removeEventListener('message', onWindowMessage);
      channel?.close();
      if (watch) window.clearInterval(watch);
      if (giveUp) window.clearTimeout(giveUp);
    };
    const finish = (fn, value) => {
      if (done) return;
      done = true;
      cleanup();
      fn(value);
    };

    const handle = async (data) => {
      if (done || handling || !data) return;
      if (data.type === 'GITHUB_OAUTH_ERROR') {
        finish(reject, new Error(data.error || 'GitHub từ chối cấp quyền'));
        return;
      }
      if (data.type !== 'GITHUB_OAUTH_CODE' || !data.code) return;
      handling = true;
      try {
        const res = await githubIntegrationApi.handleCallback(projectId, data.code, data.state, { skipErrorToast: true });
        finish(resolve, res?.data || null);
      } catch (err) {
        finish(reject, new Error(err?.message || 'Không kết nối được GitHub'));
      }
    };
    function onWindowMessage(event) {
      if (event.origin === window.location.origin) handle(event.data);
    }

    window.addEventListener('message', onWindowMessage);
    if (channel) channel.onmessage = (e) => handle(e.data);

    githubIntegrationApi.getAuthUrl(projectId, { skipErrorToast: true })
      .then((res) => {
        const authUrl = res?.data?.authUrl;
        if (!authUrl) throw new Error('Không lấy được URL ủy quyền từ máy chủ');
        popup.location.href = authUrl;
        popup.focus();
        // popup.closed có thể báo true sớm khi GitHub cắt opener (COOP): chỉ coi là huỷ sau 2 phút không có kết quả
        watch = window.setInterval(() => {
          if (popup.closed && !handling && !giveUp) {
            giveUp = window.setTimeout(() => finish(reject, new Error('Đã đóng cửa sổ GitHub trước khi kết nối xong')), 120000);
          }
        }, 800);
      })
      .catch((err) => {
        try { popup.close(); } catch { /* bỏ qua */ }
        finish(reject, new Error(err?.message || 'Không thể bắt đầu ủy quyền GitHub'));
      });
  });
}
