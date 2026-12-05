import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { templateApi } from '../../api.js';
import { generateProjectKey, sanitizeProjectKey, validateProjectForm } from '../../utils/projectValidation.js';
import { TEMPLATE_CATEGORIES, formatIntegrityMessage } from '../../constants/templateConstants.js';
import CustomSelect from '../common/CustomSelect.jsx';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

/**
 * Lưu dự án hiện tại thành một dự án mẫu mới (dự án nguồn giữ nguyên).
 * Mẫu giữ nguyên mốc thời gian của nguồn; sprint về FUTURE, công việc về trạng thái khởi tạo.
 */
export default function SaveAsTemplateModal({ isOpen, onClose, project, onSaved }) {
  const [form, setForm] = useState({ name: '', key: '', description: '', templateCategory: 'SOFTWARE' });
  const [options, setOptions] = useState({ includeSprints: true, includeWorkItems: true, includeVersions: true });
  const [warnings, setWarnings] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !project) return;
    const name = `Mẫu ${project.name}`;
    setForm({
      name,
      key: sanitizeProjectKey(`T${generateProjectKey(project.name)}`),
      description: project.description || '',
      templateCategory: 'SOFTWARE',
    });
    setOptions({ includeSprints: true, includeWorkItems: true, includeVersions: true });
    setErrors({});
    setWarnings([]);
    templateApi
      .checkIntegrity(project.id)
      .then((res) => setWarnings([...(res?.data?.errors || []), ...(res?.data?.warnings || [])]))
      .catch(() => setWarnings([]));
  }, [isOpen, project]);

  if (!isOpen || !project) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateProjectForm({ name: form.name, key: form.key });
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    try {
      setSubmitting(true);
      const res = await templateApi.saveAsTemplate(project.id, {
        name: form.name.trim(),
        key: form.key.trim().toUpperCase(),
        description: form.description?.trim() || undefined,
        templateCategory: form.templateCategory,
        ...options,
      });
      toast.success(`Đã lưu mẫu ${res?.data?.project?.name || form.name}`);
      onClose();
      if (onSaved) onSaved(res?.data?.project);
    } catch (err) {
      console.error('Failed to save as template:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Lưu thành dự án mẫu"
      size="lg"
      onClose={onClose}
      busy={submitting}
      zIndex={9999}
      footer={
        <ModalFooter start={`Từ dự án ${project.name} (${project.key})`}>
          <SecondaryButton onClick={onClose} disabled={submitting}>Hủy</SecondaryButton>
          <PrimaryButton type="submit" form="save-template-form" disabled={submitting}>
            {submitting ? 'Đang lưu…' : 'Lưu thành mẫu'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <form id="save-template-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Tên mẫu" htmlFor="tpl-name" error={errors.name}>
          <input id="tpl-name" className="ms-in" data-autofocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={!!errors.name} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Mã mẫu" htmlFor="tpl-key" error={errors.key}>
            <input
              id="tpl-key"
              className="ms-in"
              value={form.key}
              maxLength={10}
              onChange={(e) => setForm({ ...form, key: sanitizeProjectKey(e.target.value) })}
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
        <Field label="Mô tả" htmlFor="tpl-desc">
          <textarea id="tpl-desc" className="ms-in" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>

        <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
          <legend style={{ fontSize: 12, color: C.muted, padding: 0, marginBottom: 6 }}>Nội dung sao chép kèm theo</legend>
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 8 }}>
            {[
              ['includeSprints', 'Giai đoạn làm việc', 'Đặt lại thành Dự kiến'],
              ['includeWorkItems', 'Công việc', 'Về trạng thái khởi tạo, bỏ người được giao'],
              ['includeVersions', 'Phiên bản', ''],
            ].map(([k, label, hint], i) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '6px 12px', borderTop: i === 0 ? 0 : `1px solid ${C.divider}`, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={options[k]} onChange={(e) => setOptions({ ...options, [k]: e.target.checked })} style={{ accentColor: C.accent, width: 14, height: 14 }} />
                <span style={{ flex: 1 }}>{label}</span>
                {hint && <span style={{ fontSize: 12, color: C.muted }}>{hint}</span>}
              </label>
            ))}
          </div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>
            Cấu hình (trạng thái, quy trình, bảng, loại công việc, phân quyền) luôn được sao chép. Thành viên, bình luận và tệp đính kèm thì không.
          </div>
        </fieldset>

        {warnings.length > 0 && (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: '#FAFAFB', border: `1px solid ${C.border}`, fontSize: 12, color: C.textSoft }}>
            <div style={{ fontWeight: 600 }}>Lưu ý về cấu hình hiện tại</div>
            <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: C.muted }}>
              {warnings.slice(0, 6).map((w, i) => (
                <li key={i}>{formatIntegrityMessage(w)}</li>
              ))}
              {warnings.length > 6 && <li>… và {warnings.length - 6} lưu ý khác</li>}
            </ul>
          </div>
        )}
      </form>
    </ModalShell>
  );
}
