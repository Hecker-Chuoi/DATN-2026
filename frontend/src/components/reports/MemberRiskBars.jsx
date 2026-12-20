import { SURFACE } from '../../constants/jiraTokens.js';
import { formatShortDate } from '../../utils/progress.js';
import { BAR_SEGMENTS, RISK_TOKENS, fmtNum, memberName, riskToken } from '../../utils/workloadRisk.js';
import { EmptyChart } from './BurndownChart.jsx';
import ProductivityTerm from './ProductivityTerm.jsx';

/**
 * Biểu đồ thanh ngang xếp chồng: mỗi thanh là một thành viên, chiều dài = Story Points còn lại,
 * chia theo mức nguy cơ. Thông tin tóm tắt nằm cạnh thanh; bấm vào một dòng để xem chi tiết.
 */
export default function MemberRiskBars({ members, selectedId, onSelect, highRatio }) {
  if (!members?.length) {
    return <EmptyChart message="Chưa có công việc nào được giao cho thành viên." />;
  }
  const maxPoints = Math.max(1, ...members.map((m) => Number(m.remainingPoints) || 0));

  return (
    <div>
      <Legend />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {members.map((m) => {
          const selected = m.userId === selectedId;
          const level = riskToken(m.level);
          const total = Number(m.remainingPoints) || 0;
          return (
            <button
              key={m.userId}
              type="button"
              onClick={() => onSelect(selected ? null : m.userId)}
              style={{
                ...row,
                borderColor: selected ? '#93C5FD' : 'transparent',
                backgroundColor: selected ? '#EFF6FF' : 'transparent',
              }}
            >
              <div style={{ width: 190, minWidth: 0, flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: level.color, flexShrink: 0 }} />
                  <span style={nameStyle} title={memberName(m)}>{memberName(m)}</span>
                </div>
                <div style={{ fontSize: 11, color: SURFACE.textMuted, marginTop: 2, paddingLeft: 14 }}>
                  {m.openItems} việc đang mở · {fmtNum(total)} điểm
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 120 }}>
                <div style={{ display: 'flex', height: 18, borderRadius: 4, overflow: 'hidden', backgroundColor: SURFACE.track }}>
                  {total > 0 && (
                    <div style={{ display: 'flex', width: `${(total / maxPoints) * 100}%` }}>
                      {BAR_SEGMENTS.map((k) => {
                        const v = Number(m.pointsByRisk?.[k]) || 0;
                        if (v <= 0) return null;
                        return (
                          <div
                            key={k}
                            title={`${RISK_TOKENS[k].label}: ${fmtNum(v)} điểm`}
                            style={{ width: `${(v / total) * 100}%`, backgroundColor: RISK_TOKENS[k].color }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
                {m.unestimatedItems > 0 && (
                  <div style={{ fontSize: 11, color: SURFACE.textMuted, marginTop: 3 }}>
                    + {m.unestimatedItems} việc chưa ước lượng (không có trên thanh)
                  </div>
                )}
              </div>

              <div style={statsCol}>
                <Stat label="Quá hạn" value={m.overdueItems} danger={m.overdueItems > 0} />
                <Stat label="Nguy cơ cao" value={m.highRiskItems} danger={m.highRiskItems > 0} />
                <div style={{ minWidth: 92, textAlign: 'right' }}>
                  <div style={{
                    fontSize: 13, fontWeight: 700,
                    color: m.maxDpr != null && Number(m.maxDpr) > highRatio ? '#BF2600' : SURFACE.text,
                  }}
                  >
                    <ProductivityTerm>Áp lực {m.maxDpr != null ? fmtNum(m.maxDpr, 2) : '—'}</ProductivityTerm>
                  </div>
                  <div style={{ fontSize: 11, color: SURFACE.textMuted }}>
                    {m.maxDprDate ? `mốc ${formatShortDate(m.maxDprDate)}` : 'chưa có mốc'}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value, danger }) {
  return (
    <div style={{ minWidth: 64, textAlign: 'right' }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: danger ? '#BF2600' : SURFACE.text }}>{value}</div>
      <div style={{ fontSize: 11, color: SURFACE.textMuted }}>{label}</div>
    </div>
  );
}

function Legend() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 10, fontSize: 12, color: SURFACE.text, fontWeight: 500 }}>
      {BAR_SEGMENTS.map((k) => (
        <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: RISK_TOKENS[k].color }} />
          {RISK_TOKENS[k].label}
        </span>
      ))}
      <span style={{ marginLeft: 'auto' }}>Đơn vị: Story Points còn lại</span>
    </div>
  );
}

const row = {
  display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', width: '100%',
  padding: '8px 10px', borderRadius: 8, border: '1px solid transparent',
  cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit',
};
const nameStyle = {
  fontSize: 13, fontWeight: 600, color: SURFACE.text,
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
};
const statsCol = { display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 };
