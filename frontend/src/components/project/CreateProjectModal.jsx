import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { projectApi, templateApi } from '../../api.js';
import TemplateGallery from '../template/TemplateGallery.jsx';
import TemplatePreviewModal from '../template/TemplatePreviewModal.jsx';
import { addDays, categoryToken, PROJECT_TYPE_LABELS } from '../../constants/templateConstants.js';
import {
  generateProjectKey,
  sanitizeProjectKey,
  validateProjectForm,
} from '../../utils/projectValidation.js';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { wsPath } from '../../utils/workspacePath.js';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import SegmentedTabs from '../common/SegmentedTabs.jsx';
import { C } from '../ui/tokens.js';

export default function CreateProjectModal({ isOpen, onClose, onProjectCreated }) {
  const navigate = useNavigate();
  const { currentWorkspaceId, currentWorkspace } = useWorkspace();

  // workspaceId KHÔNG nằm trong formData: form không bao giờ cho sửa nó, nên nó
  // không phải state của form. Trước đây nó là hằng số hardcode
  // 'a0000000-0000-0000-0000-000000000001' ở cả hai chỗ (khởi tạo và re-init).
  const [formData, setFormData] = useState({
    name: '',
    key: '',
    description: '',
    projectType: 'SOFTWARE_SCRUM',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [isKeyManuallyEdited, setIsKeyManuallyEdited] = useState(false);

  // ─── Tạo từ mẫu ───
  // mode: 'BLANK' = dự án trống (seed mặc định), 'TEMPLATE' = sao chép toàn bộ bản thiết kế của một dự án mẫu
  const [mode, setMode] = useState('BLANK');
  const [previewTemplateId, setPreviewTemplateId] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null); // TemplatePreviewResponse
  const [templateCustomizations, setTemplateCustomizations] = useState(null);
  const [isEndDateManuallyEdited, setIsEndDateManuallyEdited] = useState(false);
  const [cloneOptions, setCloneOptions] = useState({ includeSprints: true, includeWorkItems: true, includeVersions: true });

  const prevIsOpenRef = useRef(false);

  useEffect(() => {
    // Chỉ khởi tạo/reset lại toàn bộ form khi modal chuyển từ trạng thái ĐÓNG sang MỞ.
    // Tránh việc các component cha re-render (do network/polling) làm mất dữ liệu người dùng đang nhập.
    if (isOpen && !prevIsOpenRef.current) {
      setMode('BLANK');
      setPreviewTemplateId(null);
      setSelectedTemplate(null);
      setTemplateCustomizations(null);
      setIsEndDateManuallyEdited(false);
      setCloneOptions({ includeSprints: true, includeWorkItems: true, includeVersions: true });
      setFormData({
        name: '',
        key: '',
        description: '',
        projectType: 'SOFTWARE_SCRUM',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
      });
      setErrors({});
      setIsKeyManuallyEdited(false);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);


  if (!isOpen) return null;

  const isTemplateMode = mode === 'TEMPLATE';
  const showGallery = isTemplateMode && !selectedTemplate;

  // Hạn chót gợi ý = ngày bắt đầu + độ dài timeline của mẫu (giữ nguyên khoảng cách các sprint)
  const suggestedEndDate = (startDate, template = selectedTemplate) => {
    const span = template?.timeline?.spanDays;
    return span != null && startDate ? addDays(startDate, span) : '';
  };

  const handleUseTemplate = (preview, customizations = null) => {
    setSelectedTemplate(preview);
    setTemplateCustomizations(customizations);
    setPreviewTemplateId(null);
    setIsEndDateManuallyEdited(false);
    setErrors({});
    setFormData((prev) => ({
      ...prev,
      name: prev.name || preview.name || '',
      key: prev.key || (preview.name ? generateProjectKey(preview.name) : ''),
      projectType: preview.projectType,
      description: prev.description || preview.description || '',
      endDate: suggestedEndDate(prev.startDate, preview) || prev.endDate,
    }));
  };

  const handleStartDateChange = (e) => {
    const startDate = e.target.value;
    setFormData((prev) => ({
      ...prev,
      startDate,
      endDate: isTemplateMode && !isEndDateManuallyEdited ? suggestedEndDate(startDate) || prev.endDate : prev.endDate,
    }));
  };

  const handleNameChange = (e) => {
    const newName = e.target.value;
    setFormData((prev) => {
      const updated = { ...prev, name: newName };
      if (!isKeyManuallyEdited) {
        updated.key = generateProjectKey(newName);
      }
      return updated;
    });

    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const handleKeyChange = (e) => {
    const rawKey = e.target.value;
    const sanitized = sanitizeProjectKey(rawKey);
    setIsKeyManuallyEdited(true);
    setFormData((prev) => ({ ...prev, key: sanitized }));

    if (errors.key) {
      setErrors((prev) => ({ ...prev, key: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validateProjectForm(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    // validateProjectForm chỉ kiểm name/key/endDate nên sẽ để lọt trường hợp
    // workspace chưa tải xong; không guard ở đây thì POST đi với
    // workspaceId: undefined và backend trả 400 khó hiểu.
    if (!currentWorkspaceId) {
      setErrors({ name: 'Chưa xác định được không gian làm việc. Vui lòng tải lại trang.' });
      return;
    }

    if (isTemplateMode && !selectedTemplate) {
      toast.error('Hãy chọn một dự án mẫu');
      return;
    }

    if (isTemplateMode) {
      try {
        setSubmitting(true);
        const res = await templateApi.createProject(selectedTemplate.id, {
          workspaceId: currentWorkspaceId,
          name: formData.name.trim(),
          key: formData.key.trim().toUpperCase(),
          description: formData.description?.trim() || undefined,
          startDate: formData.startDate || undefined,
          endDate: formData.endDate || undefined,
          ...cloneOptions,
          customizations: templateCustomizations || undefined,
        });
        const result = res.data;
        const createdProject = result?.project;
        const stats = result?.stats || {};
        toast.success(
          `Đã tạo ${createdProject?.name || formData.name} từ mẫu: ${stats.statuses || 0} trạng thái, ` +
            `${stats.sprints || 0} chu kỳ làm việc, ${stats.workItems || 0} công việc`
        );
        if (onProjectCreated) onProjectCreated(createdProject);
        onClose();
        if (createdProject?.id) {
          navigate(wsPath(currentWorkspaceId, `/projects/${createdProject.id}`));
        }
      } catch (err) {
        console.error('Failed to create project from template:', err);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        workspaceId: currentWorkspaceId,
        name: formData.name.trim(),
        key: formData.key.trim().toUpperCase(),
        description: formData.description?.trim() || undefined,
        projectType: formData.projectType,
        isTemplate: false,
        startDate: formData.startDate || undefined,
        endDate: formData.endDate || undefined,
      };

      const res = await projectApi.create(payload);
      const createdProject = res.data;

      toast.success(`Dự án ${createdProject?.name || formData.name} đã được tạo thành công!`);

      if (onProjectCreated) {
        onProjectCreated(createdProject);
      }
      onClose();

      // Navigate to the newly created project board
      if (createdProject?.id) {
        navigate(wsPath(currentWorkspaceId, `/projects/${createdProject.id}`));
      }
    } catch (err) {
      console.error('Failed to create project:', err);
      // Toast already shown by axios interceptor if backend returned message
    } finally {
      setSubmitting(false);
    }
  };

  const onSelectedTemplate = isTemplateMode && selectedTemplate;
  const submitLabel = submitting
    ? (isTemplateMode ? 'Đang sao chép từ mẫu…' : 'Đang tạo…')
    : (isTemplateMode ? 'Tạo dự án từ mẫu' : 'Tạo dự án');

  const MODELS = [
    { id: 'SOFTWARE_SCRUM', title: 'Theo chu kỳ, giai đoạn', hint: 'Chia dự án thành các giai đoạn hoặc chu kỳ thực thi; lập kế hoạch và theo dõi từng chặng.' },
    { id: 'SOFTWARE_KANBAN', title: 'Bảng công việc liên tục', hint: 'Công việc phát sinh liên tục, không chia giai đoạn; quản lý theo cột trạng thái.' },
  ];

  return (
    <>
      <ModalShell
        title="Tạo dự án mới"
        width={isTemplateMode ? 820 : 480}
        top="8vh"
        onClose={onClose}
        busy={submitting}
        zIndex={9999}
        footer={
          showGallery ? (
            <ModalFooter>
              <SecondaryButton onClick={onClose}>Hủy</SecondaryButton>
            </ModalFooter>
          ) : (
            <ModalFooter start={currentWorkspace?.name ? `Trong ${currentWorkspace.name}` : undefined}>
              {onSelectedTemplate ? (
                <SecondaryButton onClick={() => setPreviewTemplateId(selectedTemplate.id)} disabled={submitting}>← Xem lại mẫu</SecondaryButton>
              ) : (
                <SecondaryButton onClick={onClose} disabled={submitting}>Hủy</SecondaryButton>
              )}
              <PrimaryButton type="submit" form="create-project-form" disabled={submitting}>{submitLabel}</PrimaryButton>
            </ModalFooter>
          )
        }
      >
        <div style={{ margin: '-4px 0 14px' }}>
          <SegmentedTabs
            items={[
              { id: 'BLANK', label: 'Dự án trống' },
              { id: 'TEMPLATE', label: 'Từ mẫu có sẵn' },
            ]}
            value={mode}
            onChange={(id) => {
              setMode(id);
              setErrors({});
            }}
          />
        </div>

        {showGallery ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
              Chọn một mẫu để xem trước. Dự án mới kế thừa trạng thái, quy trình, bảng và phân quyền của mẫu; mốc thời gian được dời theo ngày bắt đầu bạn chọn.
            </div>
            <TemplateGallery
              workspaceId={currentWorkspaceId}
              selectedId={selectedTemplate?.id}
              onPreview={(t) => setPreviewTemplateId(t.id)}
            />
          </div>
        ) : (
          <form id="create-project-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {onSelectedTemplate && (
              <SelectedTemplateBanner
                template={selectedTemplate}
                customizations={templateCustomizations}
                onPreview={() => setPreviewTemplateId(selectedTemplate.id)}
                onChange={() => {
                  setSelectedTemplate(null);
                  setTemplateCustomizations(null);
                }}
              />
            )}

            <Field label="Tên dự án" htmlFor="cp-name" required error={errors.name}>
              <input
                id="cp-name"
                className="ms-in"
                type="text"
                data-autofocus
                placeholder="Ví dụ: Chiến dịch Marketing 2026"
                value={formData.name}
                onChange={handleNameChange}
                aria-invalid={!!errors.name}
              />
            </Field>

            <Field
              label="Mã dự án"
              htmlFor="cp-key"
              required
              error={errors.key}
              hint={`Tiền tố cho mã công việc, ví dụ ${formData.key || 'PRJ'}-101`}
            >
              <input
                id="cp-key"
                className="ms-in"
                type="text"
                placeholder="MKT"
                value={formData.key}
                onChange={handleKeyChange}
                maxLength={10}
                aria-invalid={!!errors.key}
                style={{ fontWeight: 500, letterSpacing: '0.04em' }}
              />
            </Field>

            {!isTemplateMode && (
              <Field label="Mô hình quản lý công việc">
                <div role="radiogroup" aria-label="Mô hình quản lý công việc" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {MODELS.map((m) => {
                    const on = formData.projectType === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        className="cp-model"
                        onClick={() => setFormData({ ...formData, projectType: m.id })}
                      >
                        <span style={{ fontSize: 13, fontWeight: 500, color: C.text }}>{m.title}</span>
                        <span style={{ fontSize: 12, color: C.muted, lineHeight: 1.4 }}>{m.hint}</span>
                      </button>
                    );
                  })}
                </div>
                <style>{`
                  .cp-model{display:flex;flex-direction:column;gap:4px;text-align:left;padding:10px 12px;border:1px solid ${C.border};border-radius:8px;background:#FFFFFF;cursor:pointer;font-family:inherit}
                  .cp-model:hover{background:#F4F4F7}
                  .cp-model[aria-checked="true"]{border-color:${C.accent};background:#F4F5FB}
                  .cp-model:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
                `}</style>
              </Field>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Ngày bắt đầu" htmlFor="cp-start">
                <input id="cp-start" className="ms-in" type="date" value={formData.startDate} onChange={handleStartDateChange} />
              </Field>
              <Field label="Hạn chót dự kiến" htmlFor="cp-end" error={errors.endDate}>
                <input
                  id="cp-end"
                  className="ms-in"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => {
                    setIsEndDateManuallyEdited(true);
                    setFormData({ ...formData, endDate: e.target.value });
                  }}
                  aria-invalid={!!errors.endDate}
                />
              </Field>
            </div>

            <Field label="Mô tả" htmlFor="cp-desc">
              <textarea
                id="cp-desc"
                className="ms-in"
                rows={3}
                placeholder="Mục tiêu và phạm vi của dự án"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Field>

            {onSelectedTemplate && (
              <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
                <legend style={{ fontSize: 12, color: C.muted, padding: 0, marginBottom: 6 }}>Sao chép từ mẫu</legend>
                <div style={{ border: `1px solid ${C.border}`, borderRadius: 8 }}>
                  {[
                    ['includeSprints', 'Chu kỳ làm việc', selectedTemplate.stats?.sprintCount || 0, 'Bỏ chọn: công việc nằm trong Kho việc'],
                    ['includeWorkItems', 'Công việc', selectedTemplate.stats?.workItemCount || 0, 'Kèm liên kết và nhãn'],
                    ['includeVersions', 'Phiên bản', selectedTemplate.versions?.length || 0, 'Ngày phát hành dời theo lịch mới'],
                  ].map(([key, label, count, hint], idx) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '6px 12px', borderTop: idx === 0 ? 0 : `1px solid ${C.divider}`, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={cloneOptions[key]}
                        onChange={(e) => setCloneOptions((prev) => ({ ...prev, [key]: e.target.checked }))}
                        style={{ width: 14, height: 14, accentColor: C.accent }}
                      />
                      <span style={{ flex: 1 }}>{label} ({count})</span>
                      <span style={{ fontSize: 12, color: C.muted }}>{hint}</span>
                    </label>
                  ))}
                </div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>
                  Trạng thái, quy trình, bảng, loại công việc, phân quyền, nhãn và hợp phần luôn được sao chép.
                </div>
              </fieldset>
            )}
          </form>
        )}
      </ModalShell>

      {/* Anh em với ModalShell (không lồng bên trong) để thao tác trong modal xem mẫu không đóng form */}
      <TemplatePreviewModal
        isOpen={!!previewTemplateId}
        templateId={previewTemplateId}
        onClose={() => setPreviewTemplateId(null)}
        onUse={handleUseTemplate}
        initialCustomizations={templateCustomizations}
      />
    </>
  );
}

/** Mẫu đang được chọn, hiển thị phía trên form khi tạo dự án từ mẫu. */
function SelectedTemplateBanner({ template, customizations, onPreview, onChange }) {
  const cat = categoryToken(template.templateCategory);
  const s = template.stats || {};

  const customCount = customizations
    ? Object.keys(customizations.renamedStatuses || {}).length +
      Object.keys(customizations.renamedTypes || {}).length +
      (customizations.excludedSprintIds || []).length +
      Object.keys(customizations.renamedSprints || {}).length +
      (customizations.excludedWorkItemIds || []).length +
      Object.keys(customizations.renamedWorkItems || {}).length
    : 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, border: `1px solid ${C.border}`, background: '#FAFAFB' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Mẫu · {cat.label} · {PROJECT_TYPE_LABELS[template.projectType] || template.projectType}
          {customCount > 0 && ` · Đã tùy chỉnh (${customCount})`}
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{template.name}</div>
        <div style={{ fontSize: 12, color: C.muted }}>
          {s.statusCount || 0} trạng thái · {s.workflowCount || 0} quy trình · {s.sprintCount || 0} chu kỳ · {s.workItemCount || 0} công việc
          {template.timeline?.spanDays != null && <> · {template.timeline.spanDays} ngày</>}
        </div>
      </div>
      <SecondaryButton onClick={onPreview} title="Xem trước và tùy chỉnh chi tiết">{customCount > 0 ? 'Tùy chỉnh' : 'Xem trước'}</SecondaryButton>
      <SecondaryButton onClick={onChange} title="Chọn mẫu khác">Đổi mẫu</SecondaryButton>
    </div>
  );
}
