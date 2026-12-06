import { SURFACE } from '../../constants/jiraTokens.js';
import { STAGE_TOKENS, floorPct } from '../../utils/progress.js';
import HealthBadge from './HealthBadge.jsx';
import ProgressBar from './ProgressBar.jsx';

/** Khối tiến độ trên thẻ dự án (dữ liệu từ GET /progress/projects). */
export default function ProjectProgressStrip({ brief, loading }) {
  if (loading && !brief) {
    return <div style={{ height: 38, borderRadius: 6, backgroundColor: SURFACE.track, marginTop: 12 }} />;
  }
  if (!brief) return null;

  const pct = floorPct(brief.percentDone);
  const todo = brief.totalItems - brief.doneItems - brief.inProgressItems;
  const stage = brief.currentStage;
  const stageTok = stage ? STAGE_TOKENS[stage.displayState] : null;

  return (
    <div style={{ marginTop: 12 }} title={brief.healthReason || undefined}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <ProgressBar done={brief.doneItems} inProgress={brief.inProgressItems} todo={Math.max(todo, 0)} height={6} />
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: SURFACE.text, whiteSpace: 'nowrap' }}>
          {pct == null ? 'Chưa có việc' : `${pct}% · ${brief.doneItems}/${brief.totalItems}`}
        </span>
        <HealthBadge level={brief.health} />
      </div>
      {stage && (
        <div style={{ fontSize: 11, color: SURFACE.textMuted, marginTop: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          ▶ {stage.name}
          {stage.daysRemaining != null && (
            <span style={{ color: stageTok?.color }}>
              {stage.daysRemaining >= 0 ? ` · còn ${stage.daysRemaining} ngày` : ` · quá hạn ${-stage.daysRemaining} ngày`}
            </span>
          )}
          {stage.percentDone != null && ` (${floorPct(stage.percentDone)}%)`}
        </div>
      )}
    </div>
  );
}

