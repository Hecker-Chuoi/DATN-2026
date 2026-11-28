import { useEffect, useRef, useState } from 'react';
import { C } from '../ui/tokens.js';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import { getTypeDisplayName } from '../../constants/workConstants.js';
import CustomSelect from '../common/CustomSelect.jsx';

/**
 * Tao nhanh cong viec ngay trong danh sach: chon loai, go tieu de, Enter la xong.
 * Esc huy. Theo dung mo ta "+ Create issue" trong UI spec.
 */
export default function InlineCreateIssueRow({ types = [], defaultTypeId, onSubmit, onCancel }) {
  const usable = types.filter((t) => !t.isSubtask);
  const [typeId, setTypeId] = useState(
    defaultTypeId || usable.find((t) => t.code === 'STORY')?.id || usable[0]?.id || ''
  );
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async () => {
    const text = summary.trim();
    if (!text || !typeId || submitting) return;
    try {
      setSubmitting(true);
      await onSubmit?.({ typeId, summary: text });
      setSummary('');
      inputRef.current?.focus();
    } catch (err) {
      console.warn('Không tạo được công việc:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: '#FAFAFB', borderTop: `1px solid ${C.divider}`, flexWrap: 'wrap', borderRadius: '0 0 8px 8px' }}>
      <CustomSelect
        value={typeId}
        onChange={(val) => setTypeId(val)}
        options={usable.map((t) => ({ value: t.id, label: getTypeDisplayName(t.name || t.code) }))}
        width={130}
      />
      <input
        ref={inputRef}
        value={summary}
        aria-label="Tiêu đề công việc"
        onChange={(e) => setSummary(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') { e.preventDefault(); onCancel?.(); }
        }}
        placeholder="Nhập tiêu đề rồi nhấn Enter, Esc để hủy"
        disabled={submitting}
        style={{ flex: '1 1 200px', height: 32, padding: '0 10px', borderRadius: 6, border: '1px solid #DCDCE1', fontSize: 13, color: C.text, fontFamily: 'inherit', boxSizing: 'border-box' }}
      />
      <PrimaryButton onClick={submit} disabled={submitting || !summary.trim()}>Tạo</PrimaryButton>
      <SecondaryButton onClick={onCancel}>Hủy</SecondaryButton>
    </div>
  );
}
