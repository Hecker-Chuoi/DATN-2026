import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { projectApi } from '../../api.js';
import { workspaceApi } from '../../api/workspaceServiceApi.js';
import { TEMPLATE_CATEGORIES } from '../../constants/templateConstants.js';
import { generateProjectKey, sanitizeProjectKey, validateProjectForm } from '../../utils/projectValidation.js';
import CustomSelect from '../common/CustomSelect.jsx';
import ModalShell, { ModalFooter, Field, InlineStatus } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

const MODELS = [
  { id: 'SOFTWARE_SCRUM', title: 'Theo chu kỳ, giai đoạn', hint: 'Chia thành các chu kỳ; có kế hoạch và báo cáo tiến độ.' },
  { id: 'SOFTWARE_KANBAN', title: 'Bảng công việc liên tục', hint: 'Công việc phát sinh liên tục, quản lý theo cột trạng thái.' },
];

/**
 * Tạo dự án mẫu mới (chỉ quản trị hệ thống). Mẫu là một dự án có cờ isTemplate: sau khi tạo, mở nó trong
 * không gian làm việc để cấu hình trạng thái, quy trình, chu kỳ và công việc mẫu; người dùng sẽ nhân bản từ đây.
 */
export default function CreateTemplateModal({ onClose, onCreated }) {
  const [workspaces, setWorkspaces] = useState([]);
  const [wsLoading, setWsLoading] = useState(true);
  const [wsError, setWsError] = useState('');
  const [form, setForm] = useState({
    workspaceId: '',
    name: '',
    key: '',
    description: '',
    projectType: 'SOFTWARE_SCRUM',
    templateCategory: 'SOFTWARE',
  });
  const [keyEdited, setKeyEdited] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspaces = () => {
    setWsLoading(true);
    setWsError('');
    workspaceApi
      .listMine()
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setWorkspaces(list);
        setForm((f) => ({ ...f, workspaceId: f.workspaceId || list[0]?.id || '' }));
      })
      .catch(() => setWsError('Không tải được danh sách không gian làm việc'))
      .finally(() => setWsLoading(false));
  };

  useEffect(() => {
    loadWorkspaces();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validateProjectForm({ name: form.name, key: form.key });
    const errs = { ...v.errors };
    if (!form.workspaceId) errs.workspaceId = 'Hãy chọn không gian làm việc chứa mẫu';
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    try {
      setSubmitting(true);
      const res = await projectApi.create({
        workspaceId: form.workspaceId,
        name: form.name.trim(),
        key: form.key.trim().toUpperCase(),
        description: form.description.trim() || undefined,
        projectType: form.projectType,
        isTemplate: true,
        templateCategory: form.templateCategory,
      });
      toast.success(`Đã tạo mẫu ${res?.data?.name || form.name}`);
      onCreated?.(res?.data);
      onClose();
    } catch (err) {
      console.error('Không tạo được dự án mẫu:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const noWorkspace = !wsLoading && !wsError && workspaces.length === 0;

  return (
    <ModalShell
      title="Tạo mẫu mới"
      size="lg"
      top="8vh"
      onClose={onClose}
      busy={submitting}
      footer={
        <ModalFooter start="Sau khi tạo, mở mẫu để cấu hình quy trình và công việc mẫu">
          <SecondaryButton onClick={onClose} disabled={submitting}>Hủy</SecondaryButton>
          <PrimaryButton type="submit" form="create-template-form" disabled={submitting || wsLoading || noWorkspace}>
            {submitting ? 'Đang tạo…' : 'Tạo mẫu'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <style>{`
        .ct-model{display:flex;flex-direction:column;gap:4px;text-align:left;padding:10px 12px;border:1px solid ${C.border};border-radius:8px;background:#FFFFFF;cursor:pointer;font-family:inherit}
        .ct-model:hover{background:#F4F4F7}
        .ct-model[aria-checked="true"]{border-color:${C.accent};background:#F4F5FB}
        .ct-model:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
      `}</style>
      <form id="create-template-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Không gian làm việc chứa mẫu" required error={errors.workspaceId} hint="Mẫu chỉ hiện trong thư viện mẫu của không gian này.">
          <InlineStatus loading={wsLoading} error={wsError} onRetry={loadWorkspaces} empty={noWorkspace ? 'Bạn chưa thuộc không gian làm việc nào. Hãy tạo hoặc tham gia một không gian trước.' : ''} />
          {!wsLoading && !wsError && workspaces.length > 0 && (
            <CustomSelect
              value={form.workspaceId}
              onChange={(val) => {
                setForm({ ...form, workspaceId: val });
                setErrors((p) => ({ ...p, workspaceId: undefined }));
              }}
              options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
              placeholder="Chọn không gian làm việc"
            />
          )}
        </Field>

        <Field label="Tên mẫu" htmlFor="ct-name" required error={errors.name}>
          <input
            id="ct-name"
            className="ms-in"
            type="text"
            data-autofocus
            placeholder="Ví dụ: Mở quán cà phê, Sprint phần mềm"
            value={form.name}
            onChange={(e) => {
              const name = e.target.value;
              setForm((f) => ({ ...f, name, key: keyEdited ? f.key : sanitizeProjectKey(`T${generateProjectKey(name)}`) }));
              if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
            }}
            aria-invalid={!!errors.name}
          />
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Mã mẫu" htmlFor="ct-key" required error={errors.key} hint="Tiền tố mã công việc, 2 đến 10 ký tự">
            <input
              id="ct-key"
              className="ms-in"
              type="text"
              maxLength={10}
              value={form.key}
              onChange={(e) => {
                setKeyEdited(true);
                setForm({ ...form, key: sanitizeProjectKey(e.target.value) });
                if (errors.key) setErrors((p) => ({ ...p, key: undefined }));
              }}
              aria-invalid={!!errors.key}
            />
          </Field>
          <Field label="Phân loại">
            <CustomSelect
              value={form.templateCategory}
              onChange={(val) => setForm({ ...form, templateCategory: val })}
              options={Object.entries(TEMPLATE_CATEGORIES).map(([k, v]) => ({ value: k, label: v.label }))}
            />
          </Field>
        </div>

        <Field label="Mô hình quản lý công việc">
          <div role="radiogroup" aria-label="Mô hình quản lý công việc" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={form.projectType === m.id}
                className="ct-model"
                onClick={() => setForm({ ...form, projectType: m.id })}
              >
                <span style={{ fontSize: 13, fontWeight: 500, color: C.text }}>{m.title}</span>
                <span style={{ fontSize: 12, color: C.muted, lineHeight: 1.4 }}>{m.hint}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="Mô tả" htmlFor="ct-desc">
          <textarea
            id="ct-desc"
            className="ms-in"
            rows={3}
            placeholder="Mẫu này dùng cho loại dự án nào?"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
      </form>
    </ModalShell>
  );
}
