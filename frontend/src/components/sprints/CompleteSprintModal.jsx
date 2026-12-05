import { useEffect, useState } from 'react';
import ModalShell, { ModalFooter, ModalNotice, ToneButton } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

/**
 * Modal hoàn tất giai đoạn.
 * Còn công việc chưa xong → bắt buộc chọn nơi chuyển (Kho việc hoặc giai đoạn chưa bắt đầu).
 * Số liệu giai đoạn được chốt để dựng báo cáo tiến độ và vận tốc.
 */
export default function CompleteSprintModal({
  isOpen,
  sprint,
  futureSprints = [],
  loading = false,
  onConfirm,
  onClose,
}) {
  const [target, setTarget] = useState('BACKLOG');

  useEffect(() => {
    if (isOpen) setTarget('BACKLOG');
  }, [isOpen]);

  if (!isOpen || !sprint) return null;

  const total = sprint.itemCount ?? sprint.totalItems ?? sprint.items?.length ?? 0;
  const done =
    sprint.doneCount ??
    sprint.doneItems ??
    (sprint.items ? sprint.items.filter((i) => i.statusCategory === 'DONE' || i.status === 'DONE').length : 0);
  const incomplete = Math.max(0, total - done);

  const sprintId = sprint.sprintId || sprint.id;
  const targets = [
    { id: 'BACKLOG', label: 'Kho việc chờ phân bổ', hint: 'Lập kế hoạch lại sau' },
    ...futureSprints
      .filter((s) => (s.sprintId || s.id) !== sprintId)
      .map((s) => ({
        id: s.sprintId || s.id,
        label: s.name,
        hint: `Chưa bắt đầu, hiện có ${s.itemCount ?? s.totalItems ?? s.items?.length ?? 0} công việc`,
      })),
  ];

  return (
    <ModalShell
      title={`Hoàn tất ${sprint.name}`}
      tone={incomplete > 0 ? 'warning' : undefined}
      onClose={onClose}
      busy={loading}
      zIndex={9999}
      footer={
        <ModalFooter start="Số liệu giai đoạn được lưu lại để dựng báo cáo">
          <SecondaryButton onClick={onClose} disabled={loading}>Quay lại</SecondaryButton>
          {incomplete > 0 ? (
            <ToneButton tone="warning" onClick={() => onConfirm?.({ targetSprintIdForIncomplete: target })} disabled={loading}>
              {loading ? 'Đang đóng…' : 'Đóng giai đoạn'}
            </ToneButton>
          ) : (
            <PrimaryButton onClick={() => onConfirm?.({ targetSprintIdForIncomplete: target })} disabled={loading}>
              {loading ? 'Đang đóng…' : 'Hoàn tất giai đoạn'}
            </PrimaryButton>
          )}
        </ModalFooter>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <Stat value={done} label="đã hoàn thành" />
          <Stat value={incomplete} label="chưa xong" warn={incomplete > 0} />
        </div>

        {incomplete > 0 ? (
          <>
            <ModalNotice tone="warning">
              <strong style={{ fontWeight: 600 }}>Còn {incomplete} công việc chưa xong.</strong> Đóng giai đoạn sẽ chốt báo cáo tiến độ và vận tốc, không hoàn tác được. Chọn nơi chuyển các công việc dở dang.
            </ModalNotice>
            <div role="radiogroup" aria-label="Nơi chuyển công việc chưa xong" style={{ border: `1px solid ${C.border}`, borderRadius: 8, maxHeight: 240, overflowY: 'auto' }}>
              {targets.map((t, i) => (
                <label
                  key={t.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '6px 12px', borderTop: i === 0 ? 0 : `1px solid ${C.divider}`, cursor: 'pointer', background: target === t.id ? '#F4F5FB' : '#FFFFFF' }}
                >
                  <input
                    type="radio"
                    name="sprint-target"
                    checked={target === t.id}
                    onChange={() => setTarget(t.id)}
                    style={{ accentColor: C.accent, margin: 0 }}
                  />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.label}</span>
                    <span style={{ display: 'block', fontSize: 12, color: C.muted }}>{t.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, color: C.textSoft }}>Toàn bộ {done} công việc đã hoàn thành. Giai đoạn sẵn sàng để đóng.</div>
        )}
      </div>
    </ModalShell>
  );
}

function Stat({ value, label, warn }) {
  return (
    <div style={{ padding: '10px 12px', border: `1px solid ${C.border}`, borderRadius: 8 }}>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', color: warn ? '#B45309' : C.text }}>{value}</div>
      <div style={{ fontSize: 12, color: C.muted }}>{label}</div>
    </div>
  );
}
