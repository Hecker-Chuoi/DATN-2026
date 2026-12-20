import { useState } from 'react';
import { ShieldCheck, ChevronRight, ChevronDown, FolderPlus } from 'lucide-react';

// mode 'project' = create_project_plan (dự án mới); mode 'work' = create_work_plan (thêm vào dự án đang mở)
const TEXT = {
  project: {
    title: 'Cần bạn duyệt: tạo dự án mới',
    sprints: 'Giai đoạn',
    approve: 'Duyệt và tạo dự án',
    approved: 'Đã duyệt và tạo dự án',
  },
  work: {
    title: 'Cần bạn duyệt: thêm kế hoạch vào dự án',
    sprints: 'Giai đoạn mới',
    approve: 'Duyệt và thêm vào dự án',
    approved: 'Đã duyệt và thêm vào dự án',
  },
};

const TYPE_LABEL = {
  SOFTWARE_SCRUM: 'Scrum',
  SOFTWARE_KANBAN: 'Kanban',
  BUSINESS: 'Kinh doanh',
};

const muted = '#6B6F76';
const text = '#1B1B1F';
const border = '#E6E6EA';

const btn = (bg, color, b) => ({
  background: bg,
  color,
  border: b || `1px solid ${bg}`,
  borderRadius: 6,
  height: 28,
  padding: '0 12px',
  fontSize: 13,
  fontWeight: 500,
  fontFamily: 'inherit',
  cursor: 'pointer',
});

const list = (v) => (Array.isArray(v) ? v : []);

/** "2027-01-01" → "01/01/2027" */
const fmt = (d) => {
  if (!d || typeof d !== 'string') return null;
  const [y, m, day] = d.split('-');
  return y && m && day ? `${day}/${m}/${y}` : d;
};

const range = (a, b) => {
  const s = fmt(a);
  const e = fmt(b);
  if (s && e) return `${s} – ${e}`;
  return s || e || null;
};

function EpicRow({ epic, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const tasks = list(epic.tasks);
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <div style={{ borderTop: `1px solid ${border}` }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          display: 'flex', alignItems: 'center', gap: 4, width: '100%', padding: '6px 0',
          background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
          fontSize: 13, color: text, textAlign: 'left',
        }}
      >
        <Icon size={14} color={muted} aria-hidden="true" />
        <span style={{ fontWeight: 500, flex: 1 }}>{epic.summary}</span>
        <span style={{ fontSize: 12, color: muted }}>{tasks.length} task</span>
      </button>
      {open && tasks.length > 0 && (
        <div style={{ padding: '0 0 6px 18px' }}>
          {tasks.map((t, i) => {
            const subs = list(t.subtasks);
            return (
              <div key={i} style={{ fontSize: 12, padding: '2px 0' }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                  <span style={{ color: text, flex: 1 }}>{t.summary}</span>
                  {t.sprintName && <span style={{ color: muted, whiteSpace: 'nowrap' }}>{t.sprintName}</span>}
                </div>
                {subs.length > 0 && (
                  <div style={{ paddingLeft: 12, color: muted }}>
                    {subs.map((s, j) => (
                      <div key={j}>· {s.summary}</div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Thẻ duyệt kế hoạch nhiều tầng (giai đoạn, Epic → Task → Subtask): xem trước rồi Duyệt / Bỏ qua một lần.
 * mode 'project': create_project_plan (tạo dự án mới); mode 'work': create_work_plan (thêm vào dự án đang mở).
 */
export default function AiProjectPlanCard({ interaction, disabled, onDecide, mode = 'project' }) {
  const txt = TEXT[mode] || TEXT.project;
  const isProject = mode !== 'work';
  const statusLabel = {
    APPROVED: txt.approved,
    REJECTED: 'Đã bỏ qua',
    EXPIRED: 'Đã bỏ qua (bạn gửi tin khác)',
  };
  const args = interaction.payload?.args || {};
  const pending = interaction.status === 'PENDING';
  const sprints = list(args.sprints);
  const epics = list(args.epics);
  const taskCount = epics.reduce((n, e) => n + list(e.tasks).length, 0);
  const subtaskCount = epics.reduce(
    (n, e) => n + list(e.tasks).reduce((m, t) => m + list(t.subtasks).length, 0),
    0
  );
  const meta = [args.key, TYPE_LABEL[args.projectType] || null, range(args.startDate, args.endDate)].filter(Boolean);

  return (
    <div style={{ marginTop: 8, background: '#FFFFFF', border: `1px solid ${border}`, borderRadius: 8, padding: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontSize: 13, color: text }}>
        <ShieldCheck size={14} color={muted} aria-hidden="true" /> {txt.title}
      </div>

      {isProject && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <FolderPlus size={16} color={muted} aria-hidden="true" />
            <span style={{ fontSize: 14, fontWeight: 600, color: text }}>{args.name}</span>
          </div>
          {meta.length > 0 && <div style={{ fontSize: 12, color: muted, marginTop: 2 }}>{meta.join(' · ')}</div>}
          {args.description && (
            <div style={{ fontSize: 12, color: text, marginTop: 6, whiteSpace: 'pre-wrap' }}>{args.description}</div>
          )}
        </>
      )}

      <div style={{ fontSize: 12, color: muted, marginTop: 8 }}>
        {sprints.length > 0 && `${sprints.length} giai đoạn · `}
        {epics.length} Epic · {taskCount} task{subtaskCount > 0 && ` · ${subtaskCount} subtask`}
      </div>

      {sprints.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: text, marginBottom: 2 }}>{txt.sprints}</div>
          {sprints.map((s, i) => (
            <div key={i} style={{ fontSize: 12, display: 'flex', gap: 6 }}>
              <span style={{ color: text, flex: 1 }}>{s.name}</span>
              {range(s.startDate, s.endDate) && <span style={{ color: muted }}>{range(s.startDate, s.endDate)}</span>}
            </div>
          ))}
        </div>
      )}

      {epics.length > 0 && (
        <div style={{ marginTop: 8, maxHeight: 320, overflowY: 'auto' }}>
          {epics.map((e, i) => (
            <EpicRow key={i} epic={e} defaultOpen={pending && i === 0} />
          ))}
        </div>
      )}

      {pending ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button type="button" onClick={() => onDecide(true)} disabled={disabled} style={btn('#2563EB', '#FFFFFF')}>
            {txt.approve}
          </button>
          <button type="button" onClick={() => onDecide(false)} disabled={disabled} style={btn('#FFFFFF', text, '1px solid #DCDCE1')}>
            Bỏ qua
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: interaction.status === 'APPROVED' ? '#2E9E5B' : muted }}>
          {statusLabel[interaction.status] || interaction.status}
        </div>
      )}
    </div>
  );
}
