import { useState } from 'react';
import { contributionApi } from '../../api.js';
import CustomSelect from '../common/CustomSelect.jsx';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';

const POINT_STEPS = [1, 2, 3, 5, 8];

/** Điều chỉnh điểm đóng góp thủ công: cộng / trừ tối đa ±8 điểm, bắt buộc có lý do. */
export default function ManualAdjustmentModal({ projectId, sprintId, members, onClose, onSuccess }) {
  const [userId, setUserId] = useState(members[0]?.userId || '');
  const [type, setType] = useState('add'); // 'add' | 'subtract'
  const [points, setPoints] = useState(3);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) {
      setError('Vui lòng chọn thành viên.');
      return;
    }
    if (!reason || reason.trim().length < 15) {
      setError('Lý do điều chỉnh phải có ít nhất 15 ký tự.');
      return;
    }
    const finalPoints = type === 'add' ? Math.abs(points) : -Math.abs(points);
    if (finalPoints < -8 || finalPoints > 8) {
      setError('Biên độ điều chỉnh điểm tối đa là ±8 điểm.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await contributionApi.adjustPoints(projectId, {
        userId,
        sprintId: sprintId || null,
        points: finalPoints,
        reason: reason.trim(),
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Không thể điều chỉnh điểm.');
    } finally {
      setLoading(false);
    }
  };

  const memberOptions = members.map((m) => ({
    value: m.userId,
    label: m.name,
    sublabel: m.email || '',
    icon: (
      <div
        style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: C.accent, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, flexShrink: 0 }}
      >
        {(m.name || 'U').charAt(0).toUpperCase()}
      </div>
    ),
  }));

  const sign = type === 'add' ? '+' : '−';

  return (
    <ModalShell
      title="Điều chỉnh điểm đóng góp"
      onClose={onClose}
      busy={loading}
      zIndex={1050}
      footer={
        <ModalFooter start="Mỗi lần điều chỉnh được ghi vào sổ cái">
          <SecondaryButton onClick={onClose} disabled={loading}>Hủy bỏ</SecondaryButton>
          <PrimaryButton type="submit" form="manual-adjust-form" disabled={loading}>
            {loading ? 'Đang lưu…' : 'Ghi vào sổ'}
          </PrimaryButton>
        </ModalFooter>
      }
    >
      <style>{`
        .ma-chip{flex:1;height:30px;padding:0 6px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.textSoft};font:13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
        .ma-chip:hover{background:#F4F4F7}
        .ma-chip[aria-checked="true"]{border-color:${C.accent};background:#F4F5FB;color:${C.text};font-weight:500}
        .ma-chip:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
      `}</style>
      <form id="manual-adjust-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Thành viên" required>
          <CustomSelect value={userId} onChange={(val) => setUserId(val)} options={memberOptions} placeholder="Chọn thành viên" />
        </Field>

        <Field label="Loại điều chỉnh" required>
          <div role="radiogroup" aria-label="Loại điều chỉnh" style={{ display: 'flex', gap: 6 }}>
            <button type="button" role="radio" aria-checked={type === 'add'} className="ma-chip" onClick={() => setType('add')}>Cộng điểm</button>
            <button type="button" role="radio" aria-checked={type === 'subtract'} className="ma-chip" onClick={() => setType('subtract')}>Trừ điểm</button>
          </div>
        </Field>

        <Field label="Số điểm thay đổi (tối đa ±8)" required>
          <div role="radiogroup" aria-label="Số điểm" style={{ display: 'flex', gap: 6 }}>
            {POINT_STEPS.map((val) => (
              <button key={val} type="button" role="radio" aria-checked={points === val} className="ma-chip" onClick={() => setPoints(val)}>
                {sign}{val}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Lý do điều chỉnh" htmlFor="ma-reason" required hint="Tối thiểu 15 ký tự" error={error}>
          <textarea id="ma-reason" className="ms-in" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!error} />
        </Field>
      </form>
    </ModalShell>
  );
}
