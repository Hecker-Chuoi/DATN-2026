import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { projectApi } from '../../api.js';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { C } from '../ui/tokens.js';
import { SecondaryButton } from '../ui/kit.jsx';

export default function DeleteProjectModal({ isOpen, onClose, project, onDeleted }) {
  const [confirmInput, setConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmInput('');
      setIsDeleting(false);
    }
  }, [isOpen]);

  if (!isOpen || !project) return null;

  const expectedKey = (project.key || '').trim().toUpperCase();
  const expectedName = (project.name || '').trim().toLowerCase();
  const inputTrimmed = confirmInput.trim();

  // Cho phép xác nhận bằng cách nhập đúng Key (VD: PRJ) hoặc tên dự án
  const isMatch =
    (expectedKey && inputTrimmed.toUpperCase() === expectedKey) ||
    (expectedName && inputTrimmed.toLowerCase() === expectedName);

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!isMatch || isDeleting) return;

    try {
      setIsDeleting(true);
      await projectApi.delete(project.id);
      toast.success(`Dự án "${project.name}" đã được chuyển vào thùng rác!`);
      if (onDeleted) {
        onDeleted(project);
      }
      onClose();
    } catch (err) {
      console.error('Error deleting project:', err);
      const msg = err.response?.data?.message || err.message || 'Xóa dự án thất bại';
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ModalShell
      title="Xóa dự án"
      onClose={onClose}
      busy={isDeleting}
      zIndex={1100}
      footer={
        <ModalFooter start="Chuyển vào thùng rác tạm thời">
          <SecondaryButton onClick={onClose} disabled={isDeleting}>Hủy</SecondaryButton>
          <button
            type="submit"
            form="delete-project-form"
            disabled={!isMatch || isDeleting}
            style={{ height: 32, padding: '0 14px', borderRadius: 6, border: `1px solid ${isMatch ? C.danger : '#DCDCE1'}`, background: isMatch ? C.danger : '#F4F4F7', color: isMatch ? '#FFFFFF' : C.muted, fontSize: 13, fontWeight: 500, fontFamily: 'inherit', cursor: !isMatch || isDeleting ? 'not-allowed' : 'pointer' }}
          >
            {isDeleting ? 'Đang xóa…' : 'Xóa dự án'}
          </button>
        </ModalFooter>
      }
    >
      <form id="delete-project-form" onSubmit={handleDelete} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '10px 12px', background: C.dangerBg, border: '1px solid #F3D6D3', borderRadius: 6, fontSize: 13, color: C.textSoft, lineHeight: 1.5 }}>
          Dự án <strong style={{ fontWeight: 600 }}>{project.name}</strong> ({project.key}) sẽ bị ẩn cùng toàn bộ công việc, bảng, chu kỳ và lịch sử liên quan.
        </div>
        <Field
          label={`Nhập mã dự án ${project.key} để xác nhận`}
          htmlFor="delete-project-input"
          error={confirmInput && !isMatch ? 'Mã xác nhận chưa chính xác' : undefined}
        >
          <input
            id="delete-project-input"
            className="ms-in"
            type="text"
            data-autofocus
            autoComplete="off"
            placeholder={project.key}
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            disabled={isDeleting}
            aria-invalid={!!confirmInput && !isMatch}
          />
        </Field>
      </form>
    </ModalShell>
  );
}
