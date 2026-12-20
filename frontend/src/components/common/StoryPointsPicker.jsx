import React from 'react';
import CustomSelect from './CustomSelect.jsx';

export const FIBONACCI_STEPS = [
  { value: 1, label: '1 điểm', tag: 'Rất nhỏ', color: '#2563EB', bg: '#F4F4F7' },
  { value: 2, label: '2 điểm', tag: 'Nhỏ', color: '#2563EB', bg: '#F4F4F7' },
  { value: 3, label: '3 điểm', tag: 'Vừa', color: '#2563EB', bg: '#F4F4F7' },
  { value: 5, label: '5 điểm', tag: 'Khá lớn', color: '#7C3AED', bg: '#F4F4F7' },
  { value: 8, label: '8 điểm', tag: 'Lớn', color: '#DB2777', bg: '#F4F4F7' },
  { value: 13, label: '13 điểm', tag: 'Rất lớn', color: '#B45309', bg: '#F4F4F7' },
];

/**
 * StoryPointsPicker - Dropdown chọn điểm ước lượng đơn giản, hiện đại
 * Sử dụng CustomSelect đồng bộ với toàn bộ hệ thống.
 *
 * `max` / `min` (tuỳ chọn): khoá các mức nằm ngoài khoảng cho phép, dùng để chia điểm công việc cha
 * cho công việc con (con <= phần còn lại của cha, cha >= tổng điểm các con).
 */
export default function StoryPointsPicker({
  value,
  onChange,
  disabled = false,
  placeholder = 'Chưa ước lượng điểm',
  width = '100%',
  align = 'left',
  max = null,
  min = null,
}) {
  const strVal = value != null && value !== '' ? String(value) : '';
  const outOfRange = (n) => (max != null && n > max) || (min != null && n < min);

  // Danh sách options dạng dropdown đơn giản
  const options = [
    { value: '', label: 'Chưa ước lượng điểm', disabled: min != null && min > 0 },
    ...FIBONACCI_STEPS.map((step) => ({
      value: String(step.value),
      label: step.label,
      disabled: outOfRange(step.value),
      badge: (
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            padding: '1px 7px',
            borderRadius: 999,
            backgroundColor: step.bg,
            color: step.color,
          }}
        >
          {step.tag}
        </span>
      ),
    })),
  ];

  // Nếu có điểm số tùy chỉnh không nằm trong thang Fibonacci chuẩn (vd: 0, 4, 20...)
  if (strVal && !options.some((opt) => opt.value === strVal)) {
    options.push({
      value: strVal,
      label: `${strVal} điểm`,
      disabled: outOfRange(Number(strVal)),
    });
  }

  return (
    <CustomSelect
      value={strVal}
      onChange={(newVal) => onChange?.(newVal)}
      options={options}
      placeholder={placeholder}
      disabled={disabled}
      searchable={false}
      width={width}
    />
  );
}
