import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { workItemApi, getUserKeycloakId } from '../../api.js';
import { childBudget, checkChildPoints, childBudgetHint } from '../../utils/storyPointBudget.js';
import { useProjectPermission } from '../../hooks/useProjectPermission.js';
import MemberSelect from '../common/MemberSelect.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import StoryPointsPicker from '../common/StoryPointsPicker.jsx';
import StoryPointsHelpTooltip from '../common/StoryPointsHelpTooltip.jsx';
import { PRIORITY_CONFIG } from '../../utils/priorityConfig.js';
import PriorityBadge from '../ui/PriorityBadge.jsx';
import { getTypeDisplayName } from '../../constants/workConstants.js';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

// Nhãn và màu chấm mặc định cho các loại công việc chuẩn (dự án có thể ghi đè bằng name / colorHex).
const TYPE_LABEL = { EPIC: 'Hạng mục lớn', STORY: 'Yêu cầu', TASK: 'Công việc', BUG: 'Sự cố', SUBTASK: 'Công việc con' };
const TYPE_COLOR = { EPIC: '#9333EA', STORY: '#2E9E5B', TASK: '#2563EB', BUG: '#B42318', SUBTASK: '#06B6D4' };

// Giá trị riêng của ô Giai đoạn: cất vào Kho việc thay vì gán giai đoạn
const BACKLOG = 'BACKLOG';

export default function CreateWorkItemModal({
  isOpen,
  onClose,
  projectId,
  projectKey,
  projectTypes = [],
  members = [],
  defaultParentId = null,
  defaultTypeId = null,
  defaultSprintId = null,
  sprints = [],
  allowBacklog = false,
  defaultInBacklog = false,
  onItemCreated
}) {
  const { can } = useProjectPermission(projectId);
  const [types, setTypes] = useState([]);
  const [sprintId, setSprintId] = useState(defaultSprintId);
  const [selectedType, setSelectedType] = useState(null);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [storyPoints, setStoryPoints] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [parentId, setParentId] = useState(defaultParentId || '');
  const [assigneeId, setAssigneeId] = useState('');
  const [existingItems, setExistingItems] = useState([]);
  const [parentDetail, setParentDetail] = useState(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Khởi tạo danh sách Loại công việc
  useEffect(() => {
    if (projectTypes && projectTypes.length > 0) {
      setTypes(projectTypes);
      const defaultType = defaultTypeId
        ? projectTypes.find((t) => t.id === defaultTypeId)
        : projectTypes.find((t) => t.code === 'STORY' || t.hierarchyLevel === 0) || projectTypes[0];
      setSelectedType(defaultType || projectTypes[0]);
    }
  }, [projectTypes, defaultTypeId]);

  // Load danh sách items hiện có trong project để chọn Parent
  useEffect(() => {
    if (isOpen && projectId) {
      setSummary('');
      setDescription('');
      setPriority('MEDIUM');
      setStoryPoints('');
      setDueDate('');
      setParentId(defaultParentId || '');
      setSprintId(defaultSprintId || (defaultInBacklog ? BACKLOG : ''));
      setAssigneeId('');
      setErrors({});

      const fetchExistingItems = async () => {
        try {
          setLoadingItems(true);
          const res = await workItemApi.listAll({ projectId, size: 100 });
          if (res && res.data) {
            const list = res.data.content || res.data || [];
            setExistingItems(list);
          }
        } catch (err) {
          console.warn('Could not load existing items for parent selection:', err);
        } finally {
          setLoadingItems(false);
        }
      };
      fetchExistingItems();
    }
  }, [isOpen, projectId, defaultParentId]);

  const currentLevel = selectedType?.hierarchyLevel ?? 0;
  const isEpic = currentLevel === 1;
  const isSubtask = currentLevel === -1 || Boolean(selectedType?.isSubtask);

  // Công việc con: tải công việc cha để biết điểm của cha và phần các công việc con khác đã dùng
  useEffect(() => {
    if (!isOpen || !isSubtask || !parentId) return undefined;
    let cancelled = false;
    workItemApi.getById(parentId, { skipErrorToast: true })
      .then((res) => { if (!cancelled) setParentDetail(res?.data || null); })
      .catch(() => { /* không tải được thì để BE chặn khi gửi */ });
    return () => { cancelled = true; setParentDetail(null); };
  }, [isOpen, isSubtask, parentId]);

  if (!isOpen) return null;

  // Ngân sách điểm còn lại của công việc cha (null khi chưa tải được hoặc không phải công việc con)
  const budget = isSubtask && parentId && parentDetail?.id === parentId ? childBudget(parentDetail) : null;
  const budgetError = checkChildPoints(budget, storyPoints);

  // Phân loại types theo 3 cấp bậc
  const epicTypes = types.filter((t) => t.hierarchyLevel === 1 || t.code === 'EPIC');
  const subtaskTypes = types.filter((t) => t.hierarchyLevel === -1 || t.code === 'SUBTASK' || Boolean(t.isSubtask));
  const standardTypes = types.filter(
    (t) => !epicTypes.some((ep) => ep.id === t.id) && !subtaskTypes.some((sub) => sub.id === t.id)
  );

  const renderTypeButton = (t) => {
    const isSelected = selectedType?.id === t.id;
    const color = t.colorHex || TYPE_COLOR[t.code] || C.accent;
    const isEp = t.hierarchyLevel === 1 || t.code === 'EPIC';
    const isSub = t.hierarchyLevel === -1 || t.code === 'SUBTASK' || Boolean(t.isSubtask);

    return (
      <button
        key={t.id}
        type="button"
        role="radio"
        aria-checked={isSelected}
        className="cw-chip"
        onClick={() => {
          setSelectedType(t);
          if (isEp) {
            setParentId('');
          } else if (isSub) {
            const currParent = existingItems.find((it) => it.id === parentId);
            if (currParent && currParent.hierarchyLevel === 1) setParentId('');
          }
          if (errors.typeId) setErrors((prev) => ({ ...prev, typeId: undefined }));
        }}
      >
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color, flexShrink: 0 }} />
        <span>{getTypeDisplayName(t.name || TYPE_LABEL[t.code] || t.code)}</span>
      </button>
    );
  };

  // Lọc danh sách cha hợp lệ theo 3-level hierarchy
  const availableParents = existingItems.filter((it) => {
    if (isSubtask) {
      // Subtask cần cha là Standard Issue (Level 0)
      return it.hierarchyLevel === 0;
    }
    if (!isEpic) {
      // Standard Issue (Level 0) có thể gắn vào Epic (Level 1)
      return it.hierarchyLevel === 1;
    }
    return false;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    const errs = {};
    if (!summary.trim()) {
      errs.summary = 'Tiêu đề công việc không được để trống';
    } else if (summary.trim().length > 500) {
      errs.summary = 'Tiêu đề công việc tối đa 500 ký tự';
    }
    if (!selectedType?.id) {
      errs.typeId = 'Vui lòng chọn loại công việc';
    }
    if (isSubtask && !parentId) {
      errs.parentId = 'Công việc con bắt buộc phải có công việc cha';
    }
    if (isEpic && parentId) {
      errs.parentId = 'Hạng mục lớn không thể có công việc cha';
    }
    if (storyPoints && !isEpic) {
      const spNum = parseFloat(storyPoints);
      if (isNaN(spNum) || spNum < 0) {
        errs.storyPoints = 'Điểm ước lượng không thể âm';
      } else if (spNum > 999.99) {
        errs.storyPoints = 'Điểm ước lượng tối đa 999.99';
      } else if (budgetError) {
        errs.storyPoints = budgetError;
      }
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        projectId,
        typeId: selectedType.id,
        summary: summary.trim(),
        description: description.trim() || undefined,
        priority,
        parentId: isEpic ? null : (parentId || null),
        assigneeId: assigneeId || null,
        storyPoints: isEpic ? null : (storyPoints ? parseFloat(storyPoints) : null),
        dueDate: dueDate || null,
        // Sub-task di theo Sprint cua cong viec cha, khong gan rieng.
        sprintId: isSubtask || sprintId === BACKLOG ? null : (sprintId || null),
        inBacklog: !isSubtask && sprintId === BACKLOG,
      };

      const res = await workItemApi.create(projectId, payload);
      const createdItem = res.data;

      toast.success(`Công việc ${createdItem?.code || ''} đã được tạo thành công!`);

      if (onItemCreated) {
        onItemCreated(createdItem);
      }
      onClose();
    } catch (err) {
      console.error('Failed to create work item:', err);
      // Error toast already triggered by axios interceptor if backend returned error
    } finally {
      setSubmitting(false);
    }
  };

  const typeGroups = [
    { key: 'epic', title: 'Cấp 3 · Hạng mục lớn', list: epicTypes },
    { key: 'std', title: 'Cấp 2 · Tiêu chuẩn', list: standardTypes },
    { key: 'sub', title: 'Cấp 1 · Công việc con', list: subtaskTypes },
  ].filter((g) => g.list.length > 0);

  return (
    <ModalShell
      title="Tạo công việc"
      size="lg"
      top="8vh"
      onClose={onClose}
      busy={submitting}
      zIndex={9999}
      footer={
        <ModalFooter start={`Dự án ${projectKey || ''}`}>
          <SecondaryButton onClick={onClose} disabled={submitting}>Hủy</SecondaryButton>
          <PrimaryButton type="submit" form="create-item-form" disabled={submitting}>
            {submitting ? 'Đang tạo…' : 'Tạo'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <style>{`
        .cw-chip{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 10px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.textSoft};font:13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
        .cw-chip:hover{background:#F4F4F7}
        .cw-chip[aria-checked="true"]{border-color:${C.accent};background:#F4F5FB;color:${C.text};font-weight:500}
        .cw-chip:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
      `}</style>
      <form id="create-item-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Loại công việc" required error={errors.typeId}>
          <div role="radiogroup" aria-label="Loại công việc" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {typeGroups.map((g) => (
              <div key={g.key} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ width: 130, fontSize: 12, color: C.muted, flexShrink: 0 }}>{g.title}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{g.list.map(renderTypeButton)}</div>
              </div>
            ))}
          </div>
          {selectedType && (
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
              {isEpic ? 'Không có công việc cha.' : isSubtask ? 'Bắt buộc chọn công việc cha (Cấp 2).' : 'Có thể gắn vào Hạng mục lớn.'}
            </div>
          )}
        </Field>

        <Field label="Tiêu đề" htmlFor="ci-summary" required error={errors.summary}>
          <input
            id="ci-summary"
            className="ms-in"
            type="text"
            data-autofocus
            placeholder="Ví dụ: Chuẩn bị báo cáo tiến độ"
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              if (errors.summary) setErrors((prev) => ({ ...prev, summary: undefined }));
            }}
            aria-invalid={!!errors.summary}
          />
        </Field>

        <Field label="Công việc cha" required={isSubtask} error={errors.parentId}>
          {isEpic ? (
            <div style={{ fontSize: 12, color: C.muted, padding: '6px 0' }}>Hạng mục lớn là cấp cao nhất, không trực thuộc công việc khác.</div>
          ) : (
            <CustomSelect
              value={parentId}
              onChange={(val) => {
                setParentId(val);
                if (errors.parentId) setErrors((prev) => ({ ...prev, parentId: undefined }));
              }}
              options={[
                { value: '', label: isSubtask ? 'Chọn công việc cha' : 'Không có (độc lập)' },
                ...availableParents.map((p) => ({
                  value: p.id,
                  label: `[${p.code}] ${p.summary} (${getTypeDisplayName(p.typeName || p.typeCode)})`,
                })),
              ]}
              placeholder={isSubtask ? 'Chọn công việc cha' : 'Không có (độc lập)'}
            />
          )}
        </Field>

        <Field label="Mức độ ưu tiên">
          <div role="radiogroup" aria-label="Mức độ ưu tiên" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {Object.keys(PRIORITY_CONFIG).map((pKey) => {
              const pConf = PRIORITY_CONFIG[pKey];
              return (
                <button
                  key={pKey}
                  type="button"
                  role="radio"
                  aria-checked={priority === pKey}
                  className="cw-chip"
                  title={pConf.subLabel}
                  onClick={() => setPriority(pKey)}
                >
                  <PriorityBadge priority={pKey} />
                </button>
              );
            })}
          </div>
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          <Field label="Hạn chót" htmlFor="ci-due">
            <input id="ci-due" className="ms-in" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>

          <Field
            label={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Điểm ước lượng <StoryPointsHelpTooltip align="center" /></span>}
            error={errors.storyPoints || budgetError}
            hint={childBudgetHint(budget)}
          >
            {isEpic ? (
              <input className="ms-in" disabled value="Không áp dụng" title="Hạng mục lớn tự tính điểm từ các công việc con" />
            ) : (
              <StoryPointsPicker
                value={storyPoints}
                onChange={(val) => {
                  setStoryPoints(val);
                  if (errors.storyPoints) setErrors((prev) => ({ ...prev, storyPoints: undefined }));
                }}
                max={budget ? budget.remaining : null}
                align="left"
              />
            )}
          </Field>

          <Field label="Người thực hiện">
            <MemberSelect
              members={can('ISSUE_ASSIGN') ? members : members.filter((m) => (m.userId || m.id) === getUserKeycloakId())}
              value={assigneeId} onChange={(newId) => setAssigneeId(newId)} placeholder="Chưa phân công" />
          </Field>

          {(allowBacklog || sprints.length > 0) && (
            <Field label="Giai đoạn">
              {isSubtask ? (
                <div title="Công việc con đi theo giai đoạn của công việc cha" style={{ height: 32, display: 'flex', alignItems: 'center', fontSize: 13, color: C.muted }}>
                  Theo công việc cha
                </div>
              ) : (
                <CustomSelect
                  value={sprintId || ''}
                  onChange={(val) => setSprintId(val)}
                  options={[
                    { value: '', label: 'Không thuộc giai đoạn (hiện trên bảng)' },
                    ...(allowBacklog ? [{ value: BACKLOG, label: 'Cho vào Kho việc' }] : []),
                    ...sprints
                      .filter((sp) => sp.state !== 'CLOSED')
                      .map((sp) => ({
                        value: sp.id,
                        label: sp.name,
                        badge: <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>{sp.state === 'ACTIVE' ? 'Đang chạy' : 'Kế hoạch'}</span>,
                      })),
                  ]}
                  placeholder="Không thuộc giai đoạn (hiện trên bảng)"
                />
              )}
            </Field>
          )}
        </div>

        <Field label="Mô tả" htmlFor="ci-desc">
          <textarea
            id="ci-desc"
            className="ms-in"
            rows={3}
            placeholder="Tiêu chí nghiệm thu, các bước thực hiện…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </form>
    </ModalShell>
  );
}
