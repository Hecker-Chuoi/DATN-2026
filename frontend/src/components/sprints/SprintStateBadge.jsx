import { SPRINT_STATE_CONFIG } from '../../constants/workConstants.js';
import { C } from '../ui/tokens.js';

const DOT = { ACTIVE: C.ok, FUTURE: C.idle, CLOSED: C.idle };

/**
 * Trạng thái giai đoạn: chấm 6px + chữ 12px màu muted (theo DESIGN.md), không dùng huy hiệu nền màu.
 */
export default function SprintStateBadge({ state }) {
  const cfg = SPRINT_STATE_CONFIG[state] || SPRINT_STATE_CONFIG.FUTURE;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: DOT[state] || C.idle, flexShrink: 0 }} />
      {cfg.label}
    </span>
  );
}
