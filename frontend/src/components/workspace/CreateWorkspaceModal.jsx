import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { workspaceApi } from '../../api/workspaceServiceApi';
import { useWorkspace } from '../../context/WorkspaceContext';
import { wsPath } from '../../utils/workspacePath';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';

/**
 * Modal tạo Không gian làm việc mới (Workspace).
 *
 * Hai điểm KHÁC có chủ đích so với bản gốc:
 * - Đọc lỗi bằng err.body?.message. Chuỗi err.response?.data?.message trong
 *   response interceptor của api.js
 *   throw một Error mới chỉ mang .status và .body.
 * - KHÔNG gọi toast.error. Interceptor đã toast tập trung rồi, page toast thêm
 *   là toast thứ hai. Ở đây chỉ set inline error.
 */
export default function CreateWorkspaceModal() {
  const { isCreateOpen, closeCreateWorkspace, refreshWorkspaces } = useWorkspace();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const close = () => {
    setName('');
    setDescription('');
    setError('');
    closeCreateWorkspace();
  };

  useEffect(() => {
    if (isCreateOpen) {
      setName('');
      setDescription('');
      setError('');
    }
  }, [isCreateOpen]);

  if (!isCreateOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên không gian làm việc');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const res = await workspaceApi.create({
        name: name.trim(),
        description: description.trim() || null,
      });

      await refreshWorkspaces();
      toast.success('Đã tạo không gian làm việc mới');
      close();
      const newId = res?.data?.id || res?.id;
      if (newId) {
        navigate(wsPath(newId, '/projects'));
      }
    } catch (err) {
      setError(err.body?.message || err.message || 'Không thể tạo không gian làm việc. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = submitting || !name.trim();

  return (
    <ModalShell
      title="Tạo không gian làm việc"
      onClose={close}
      busy={submitting}
      footer={
        <ModalFooter>
          <SecondaryButton onClick={close} disabled={submitting}>Hủy</SecondaryButton>
          <PrimaryButton type="submit" form="create-workspace-form" disabled={disabled}>
            {submitting ? 'Đang tạo…' : 'Tạo'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <form id="create-workspace-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Tên không gian làm việc" htmlFor="ws-name" required hint="Đường dẫn (slug) được sinh tự động từ tên." error={error}>
          <input
            id="ws-name"
            className="ms-in"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ví dụ: Công ty ABC, Đồ án tốt nghiệp"
            data-autofocus
            disabled={submitting}
            aria-invalid={!!error}
          />
        </Field>
        <Field label="Mô tả (tùy chọn)" htmlFor="ws-desc">
          <textarea
            id="ws-desc"
            className="ms-in"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mục tiêu hoặc phạm vi của không gian làm việc"
            disabled={submitting}
          />
        </Field>
      </form>
    </ModalShell>
  );
}
