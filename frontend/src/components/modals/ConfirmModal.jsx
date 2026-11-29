import ModalShell, { ModalFooter } from '../ui/modal.jsx';
import { C } from '../ui/tokens.js';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';

/**
 * Hộp xác nhận gọn: tiêu đề, một đoạn nội dung, nút Hủy + nút chính.
 * type = 'danger' → nút chính màu đỏ; 'warning' / 'info' → nút chính màu nhấn.
 */
export default function ConfirmModal({
  isOpen,
  title = 'Xác nhận',
  message = 'Bạn có chắc chắn muốn thực hiện hành động này?',
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  type = 'danger',
  onConfirm,
  onCancel,
  loading = false,
}) {
  if (!isOpen) return null;
  const danger = type === 'danger';

  return (
    <ModalShell
      title={title}
      size="sm"
      onClose={onCancel}
      busy={loading}
      zIndex={10000}
      footer={
        <ModalFooter>
          <SecondaryButton onClick={onCancel} disabled={loading}>{cancelText}</SecondaryButton>
          {danger ? (
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              style={{ height: 32, padding: '0 14px', borderRadius: 6, border: `1px solid ${C.danger}`, background: C.danger, color: '#FFFFFF', fontSize: 13, fontWeight: 500, fontFamily: 'inherit', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
            >
              {loading ? 'Đang xử lý…' : confirmText}
            </button>
          ) : (
            <PrimaryButton onClick={onConfirm} disabled={loading} data-autofocus>
              {loading ? 'Đang xử lý…' : confirmText}
            </PrimaryButton>
          )}
        </ModalFooter>
      }
    >
      <div style={{ fontSize: 13, color: C.textSoft, lineHeight: 1.5, wordBreak: 'break-word' }}>{message}</div>
    </ModalShell>
  );
}
