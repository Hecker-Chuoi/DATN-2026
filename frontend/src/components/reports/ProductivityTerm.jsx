import { PRODUCTIVITY_LABEL, PRODUCTIVITY_NOTE } from '../../utils/workloadRisk.js';

/**
 * Chữ "Năng suất" (chỉ số DPR) có gạch chân chấm; di chuột vào hiện ghi chú giải thích cách tính.
 * children mặc định là nhãn "Năng suất", truyền vào để bọc cả cụm (vd. "Năng suất lớn nhất").
 */
export default function ProductivityTerm({ children = PRODUCTIVITY_LABEL, style }) {
  return (
    <span
      title={PRODUCTIVITY_NOTE}
      style={{ borderBottom: '1px dotted currentColor', cursor: 'help', ...style }}
    >
      {children}
    </span>
  );
}
