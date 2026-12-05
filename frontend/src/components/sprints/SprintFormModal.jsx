import { useEffect, useState } from 'react';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

const DURATIONS = [
  { label: '1 tuần', days: 7 },
  { label: '2 tuần', days: 14 },
  { label: '3 tuần', days: 21 },
  { label: '4 tuần', days: 28 },
];

/**
 * Modal dung chung cho "Tao Sprint", "Sua Sprint" va "Bat dau Sprint".
 *
 * Ba man hinh nay chi khac nhau o tieu de, nut bam va viec ngay ket thuc co bat buoc
 * hay khong, nen gop lam mot de khong lap bo cuc form.
 *
 * Ngay bat dau du kien quyet dinh THU TU cac giai đoạn (BR-S15): giai đoạn nao co ngay som hon
 * thi phai bat dau truoc. Vi vay khi tao moi, ngay mac dinh la sau giai đoạn cuoi cung
 * (suggestedStartDate) thay vi hom nay - neu khong giai đoạn moi se chen len truoc ke hoach.
 *
 * Theo quy uoc san co cua du an: khong dung portal, tu render overlay fixed.
 */
export default function SprintFormModal({
  isOpen,
  mode = 'create', // 'create' | 'edit' | 'start'
  sprint,
  suggestedName,
  suggestedStartDate,
  itemCount = 0,
  totalPoints = 0,
  hasActiveSprint = false,
  loading = false,
  onSubmit,
  onClose,
}) {
  const isStart = mode === 'start';
  const isEdit = mode === 'edit';
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setName(sprint?.name || suggestedName || 'Giai đoạn 1');
    setGoal(sprint?.goal || '');
    const start = sprint?.startDate
      ? toInput(sprint.startDate)
      : toInput(suggestedStartDate || new Date());
    setStartDate(start);
    setEndDate(sprint?.endDate ? toInput(sprint.endDate) : isStart ? addDays(start, 14) : '');
  }, [isOpen, sprint, suggestedName, suggestedStartDate, isStart]);

  if (!isOpen) return null;

  const applyDuration = (days) => setEndDate(addDays(startDate, days));

  const submit = async () => {
    setError('');
    if (!name.trim()) { setError('Tên giai đoạn là bắt buộc'); return; }
    if (isStart && !endDate) { setError('Ngày kết thúc là bắt buộc để theo dõi biểu đồ tiến độ'); return; }
    if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
      setError('Ngày kết thúc phải sau ngày bắt đầu');
      return;
    }
    const payload = isStart
      ? { startDate: toIso(startDate), endDate: toIso(endDate), goal: goal.trim() || null }
      : {
          name: name.trim(),
          goal: goal.trim() || null,
          // Khi sua ma khong doi ngay thi giu nguyen gio cu, tranh xao tron thu tu cac giai đoạn trung ngay.
          startDate: keepOrIso(startDate, isEdit ? sprint?.startDate : null),
          endDate: keepOrIso(endDate, isEdit ? sprint?.endDate : null),
        };
    try {
      await onSubmit?.(payload);
    } catch (err) {
      console.warn('Thao tác giai đoạn thất bại:', err);
    }
  };

  const title = isStart ? 'Bắt đầu giai đoạn' : isEdit ? 'Sửa giai đoạn' : 'Tạo giai đoạn mới';

  return (
    <ModalShell
      title={title}
      onClose={onClose}
      busy={loading}
      zIndex={9999}
      footer={
        <ModalFooter>
          <SecondaryButton onClick={onClose} disabled={loading}>Hủy</SecondaryButton>
          <PrimaryButton onClick={submit} disabled={loading}>
            {loading ? 'Đang xử lý…' : isStart ? 'Bắt đầu' : isEdit ? 'Lưu thay đổi' : 'Tạo giai đoạn'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
          {isStart ? (
            <>
              Giai đoạn này gồm <b style={{ fontWeight: 600 }}>{itemCount}</b> công việc, tổng <b style={{ fontWeight: 600 }}>{Number(totalPoints || 0)}</b> điểm ước lượng.
              {hasActiveSprint && <div style={{ marginTop: 4, color: '#B45309' }}>Dự án đang có một giai đoạn đang chạy, cần hoàn tất giai đoạn đó trước.</div>}
            </>
          ) : (
            'Các giai đoạn bắt đầu lần lượt theo ngày bắt đầu dự kiến. Muốn chen một giai đoạn lên trước, hãy đặt ngày bắt đầu sớm hơn.'
          )}
        </div>

        <Field label="Tên giai đoạn" htmlFor="sp-name">
          <input id="sp-name" className="ms-in" value={name} onChange={(e) => setName(e.target.value)} disabled={isStart} data-autofocus={!isStart ? true : undefined} />
        </Field>

        <Field label="Mục tiêu giai đoạn" htmlFor="sp-goal">
          <textarea id="sp-goal" className="ms-in" value={goal} onChange={(e) => setGoal(e.target.value)} rows={2} placeholder="Giai đoạn này hướng tới điều gì?" />
        </Field>

        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field label="Ngày bắt đầu" htmlFor="sp-start">
              <input id="sp-start" className="ms-in" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field label={isStart ? 'Ngày kết thúc *' : 'Ngày kết thúc'} htmlFor="sp-end">
              <input id="sp-end" className="ms-in" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </Field>
          </div>
        </div>

        <div role="group" aria-label="Thời lượng nhanh" style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: C.muted, marginRight: 4 }}>Thời lượng</span>
          {DURATIONS.map((d) => (
            <button key={d.days} type="button" className="sp-dur" onClick={() => applyDuration(d.days)}>{d.label}</button>
          ))}
          <style>{`
            .sp-dur{height:28px;padding:0 10px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
            .sp-dur:hover{background:#F4F4F7;color:${C.text}}
            .sp-dur:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
          `}</style>
        </div>

        {error && <div role="alert" style={{ fontSize: 12, color: C.danger }}>{error}</div>}
      </div>
    </ModalShell>
  );
}

function toInput(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
function addDays(dateStr, days) {
  const base = dateStr ? new Date(dateStr) : new Date();
  base.setDate(base.getDate() + days);
  return toInput(base);
}
function toIso(dateStr) {
  return dateStr ? `${dateStr}T09:00:00` : null;
}
function keepOrIso(dateStr, original) {
  if (!dateStr) return null;
  return original && toInput(original) === dateStr ? original : toIso(dateStr);
}
