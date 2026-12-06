import { useState } from 'react';
import { Info } from 'lucide-react';
import { SURFACE } from '../../constants/jiraTokens.js';
import { floorPct, formatDate, unitLabel } from '../../utils/progress.js';
import HealthBadge from './HealthBadge.jsx';
import ProgressBar from './ProgressBar.jsx';

/** Khối đầu tab Tổng quan: tình trạng, % hoàn thành, kỳ vọng theo lịch, lý do (BR-H01) và popover "Cách tính". */
export default function ProgressHeader({ data, canEditDates, onSetEndDate }) {
  const [showHelp, setShowHelp] = useState(false);
  const { metrics, schedule, health, measuredBy } = data;
  const byPoints = measuredBy === 'STORY_POINTS';
  const pct = floorPct(byPoints ? metrics.percentDonePoints : metrics.percentDone);
  const t = health.thresholds || {};

  return (
    <div style={card}>
      <div style={scopeLabel}>TIẾN ĐỘ DỰ ÁN</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <HealthBadge level={health.level} size="md" />
        <div style={{ fontSize: 20, fontWeight: 700, color: SURFACE.text }}>
          {pct == null ? 'Chưa có công việc' : `Hoàn thành ${pct}%`}
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <ProgressBar
            done={metrics.doneItems}
            inProgress={metrics.inProgressItems}
            todo={metrics.todoItems}
            height={10}
            marker={schedule.expectedPercent}
          />
        </div>
        <div style={{ fontSize: 13, color: SURFACE.textMuted, whiteSpace: 'nowrap' }}>
          {byPoints
            ? `${num(metrics.donePoints)}/${num(metrics.totalPoints)} ${unitLabel(measuredBy)}`
            : `${metrics.doneItems}/${metrics.totalItems} ${unitLabel(measuredBy)}`}
        </div>
      </div>

      <div style={{ marginTop: 8, fontSize: 13, color: SURFACE.textMuted }}>
        {schedule.endDate ? (
          <>
            {schedule.expectedPercent != null && <>Kỳ vọng theo lịch {floorPct(schedule.expectedPercent)}% · </>}
            {schedule.daysRemaining >= 0
              ? `Còn ${schedule.daysRemaining} ngày (hạn ${formatDate(schedule.endDate)})`
              : `Đã quá hạn ${-schedule.daysRemaining} ngày (hạn ${formatDate(schedule.endDate)})`}
          </>
        ) : (
          <>
            Chưa đặt ngày kết thúc dự án
            {canEditDates && (
              <button onClick={onSetEndDate} style={linkBtn}>Đặt ngày kết thúc</button>
            )}
          </>
        )}
        {metrics.canceledItems > 0 && <> · {metrics.canceledItems} việc đã hủy (không tính)</>}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginTop: 10 }}>
        <ul style={{ margin: 0, paddingLeft: 18, flex: 1, fontSize: 13, color: SURFACE.text, lineHeight: 1.6 }}>
          {health.reasons.map((r) => <li key={r}>{r}</li>)}
          {health.notes.map((n) => (
            <li key={n} style={{ color: SURFACE.textMuted, fontStyle: 'italic' }}>{n}</li>
          ))}
        </ul>
        <div style={{ position: 'relative' }}>
          <button onClick={() => setShowHelp((v) => !v)} style={helpBtn}>
            <Info size={13} /> Cách tính
          </button>
          {showHelp && (
            <div style={popover} onMouseLeave={() => setShowHelp(false)}>
              <b>% hoàn thành</b> = số công việc đã xong / tổng công việc (không tính Hạng mục lớn, công việc con
              và việc đã hủy){byPoints && ', tính theo điểm ước lượng'}.
              <br /><b>Kỳ vọng</b> = % thời gian dự án đã trôi qua.
              <br /><b>Chậm tiến độ</b> khi thấp hơn kỳ vọng trên {t.offTrackGap} điểm %, quá hạn dự án, hoặc
              từ {t.offTrackOverduePct}% việc chưa xong đã quá hạn.
              <br /><b>Có rủi ro</b> khi thấp hơn kỳ vọng trên {t.atRiskGap} điểm %, có việc quá hạn, hoặc còn
              ≤ {t.finalStretchDays} ngày mà chưa đạt {t.finalStretchMinPct}%.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function num(v) {
  const n = Number(v || 0);
  return Number.isInteger(n) ? n : n.toFixed(1);
}

const card = {
  padding: '16px 18px',
  borderRadius: 10,
  border: `1px solid ${SURFACE.border}`,
  backgroundColor: '#FFFFFF',
};
const scopeLabel = { fontSize: 11, fontWeight: 700, color: SURFACE.textMuted, letterSpacing: 0.4, marginBottom: 10 };
const linkBtn ={ marginLeft: 6, border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer', fontSize: 13, padding: 0 };
const helpBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6,
  border: `1px solid ${SURFACE.border}`, background: '#FFFFFF', color: SURFACE.textMuted, fontSize: 12, cursor: 'pointer',
};
const popover = {
  position: 'absolute', right: 0, top: 30, zIndex: 20, width: 340, padding: '10px 12px',
  borderRadius: 8, border: `1px solid ${SURFACE.border}`, backgroundColor: '#FFFFFF',
  boxShadow: '0 10px 15px -3px rgba(0,0,0,0.12)', fontSize: 12, lineHeight: 1.6, color: SURFACE.text,
};
