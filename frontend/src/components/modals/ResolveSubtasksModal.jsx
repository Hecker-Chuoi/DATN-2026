import { getStatusDisplayName, getTypeDisplayName } from '../../constants/workConstants.js';
import ModalShell, { ModalFooter, ModalNotice, ToneButton } from '../ui/modal.jsx';
import { C } from '../ui/tokens.js';
import { SecondaryButton } from '../ui/kit.jsx';

/** Hỏi người dùng có muốn đóng đồng loạt các công việc con / trực thuộc chưa xong trước khi hoàn thành công việc cha. */
export default function ResolveSubtasksModal({
  isOpen,
  parentCode,
  parentHierarchyLevel,
  subtasks = [],
  onConfirm,
  onCancel,
  loading = false,
}) {
  if (!isOpen) return null;

  const incomplete = subtasks.filter((st) => st.statusCategory !== 'DONE');
  const isEpic = parentHierarchyLevel === 1;
  const noun = isEpic ? 'công việc trực thuộc' : 'công việc con';

  return (
    <ModalShell
      title={isEpic ? 'Công việc trực thuộc chưa hoàn thành' : 'Công việc con chưa hoàn thành'}
      size="lg"
      tone="warning"
      onClose={onCancel}
      busy={loading}
      zIndex={10001}
      footer={
        <ModalFooter start={`${parentCode} còn ${incomplete.length} ${noun} chưa xong`}>
          <SecondaryButton onClick={onCancel} disabled={loading}>Hủy bỏ</SecondaryButton>
          <ToneButton tone="warning" onClick={onConfirm} disabled={loading}>
            {loading ? 'Đang cập nhật…' : `Hoàn thành tất cả ${noun}`}
          </ToneButton>
        </ModalFooter>
      }
    >
      <div style={{ marginBottom: 12 }}>
        <ModalNotice tone="warning">
          {isEpic
            ? <>Hạng mục lớn chỉ hoàn thành được khi mọi công việc trực thuộc đã xong. Nếu tiếp tục, <strong style={{ fontWeight: 600 }}>tất cả {incomplete.length} công việc bên dưới sẽ bị đóng đồng loạt</strong>. Điểm đóng góp được ghi cho người thực hiện từng việc; muốn hoàn tác phải mở lại từng việc.</>
            : <>Công việc cha chỉ hoàn thành được khi mọi công việc con đã xong. Nếu tiếp tục, <strong style={{ fontWeight: 600 }}>tất cả {incomplete.length} công việc bên dưới sẽ bị đóng đồng loạt</strong>. Điểm đóng góp được ghi cho người thực hiện từng việc; muốn hoàn tác phải mở lại từng việc.</>}
        </ModalNotice>
      </div>

      <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, maxHeight: 280, overflowY: 'auto' }}>
        {incomplete.map((st, i) => {
          const isSub = st.isSubtask || st.hierarchyLevel === -1;
          const typeLabel = getTypeDisplayName(st.typeName || (isSub ? 'SUBTASK' : 'STORY'));
          return (
            <div
              key={st.id}
              style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '6px 12px', borderTop: i === 0 ? 0 : `1px solid ${C.divider}`, fontSize: 13 }}
            >
              <span
                title={typeLabel}
                style={{ width: 10, height: 10, borderRadius: 3, flexShrink: 0, backgroundColor: st.typeColor || (isSub ? C.accent : C.ok) }}
              />
              <span style={{ fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>{st.code}</span>
              {st.parentCode && st.parentCode !== parentCode && (
                <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>thuộc {st.parentCode}</span>
              )}
              <span title={st.summary} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.textSoft }}>
                {st.summary}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 92, flexShrink: 0, fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: st.statusColorHex || C.idle, flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{getStatusDisplayName(st.statusName || 'Đang làm')}</span>
              </span>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}
