import ModalShell, { ModalFooter, ToneButton } from '../ui/modal.jsx';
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
      tone={type === 'info' ? undefined : danger ? 'danger' : 'warning'}
      onClose={onCancel}
      busy={loading}
      zIndex={10000}
      footer={
        <ModalFooter>
          <SecondaryButton onClick={onCancel} disabled={loading}>{cancelText}</SecondaryButton>
          {type === 'info' ? (
            <PrimaryButton onClick={onConfirm} disabled={loading} data-autofocus>
              {loading ? 'Đang xử lý…' : confirmText}
            </PrimaryButton>
          ) : (
            <ToneButton tone={danger ? 'danger' : 'warning'} onClick={onConfirm} disabled={loading}>
              {loading ? 'Đang xử lý…' : confirmText}
            </ToneButton>
          )}
        </ModalFooter>
      }
    >
      <div style={{ fontSize: 13, color: C.textSoft, lineHeight: 1.5, wordBreak: 'break-word' }}>{message}</div>
    </ModalShell>
  );
}
