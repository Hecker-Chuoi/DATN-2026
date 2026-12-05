import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { typeToken } from '../../constants/jiraTokens.js';
import { C } from '../ui/tokens.js';
import PriorityBadge from '../ui/PriorityBadge.jsx';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import { getStatusDisplayName } from '../../constants/workConstants.js';

const GRID_COLUMNS = 'minmax(320px, 1fr) 130px 100px 160px 150px 80px';

export default function BoardListView({
  cards = [],
  onSelectItem,
  isBusiness = false,
}) {
  const [collapsedIds, setCollapsedIds] = useState(new Set());

  const toggleCollapse = (id, e) => {
    e?.stopPropagation();
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsedIds(new Set());
  const collapseAll = () => {
    const allParentIds = new Set();
    for (const c of cards) {
      if (c.hierarchyLevel === 1 || c.typeCode === 'EPIC') allParentIds.add(c.id);
      if (!c.isSubtask && c.hierarchyLevel !== 1) allParentIds.add(c.id);
    }
    setCollapsedIds(allParentIds);
  };

  // ─── Xây dựng cây phân cấp 3 tầng: Epic -> Task -> Subtask ───
  const { epicTree, orphanTasks, totalItemsCount } = useMemo(() => {
    const epicsMap = new Map();
    const tasksMap = new Map();
    const subtasks = [];

    // 1. Phân loại các cards
    for (const card of cards) {
      const isEpic = card.hierarchyLevel === 1 || card.typeCode === 'EPIC' || card.typeName?.toLowerCase()?.includes('hạng mục') || card.typeName?.toLowerCase()?.includes('giai đoạn');
      const isSub = Boolean(card.isSubtask || card.hierarchyLevel === 3);

      if (isEpic) {
        epicsMap.set(card.id, { ...card, tasks: [] });
      } else if (isSub) {
        subtasks.push(card);
      } else {
        tasksMap.set(card.id, { ...card, subtasks: [] });
      }
    }

    // 2. Tự động nhận diện và tạo Epic placeholder nếu task có epicId hoặc parentId trỏ tới Epic
    for (const task of tasksMap.values()) {
      const epicId = task.epicId || (task.parentId && !tasksMap.has(task.parentId) ? task.parentId : null);
      const epicCode = task.epicCode || task.parentCode;
      const epicSummary = task.epicSummary || task.parentSummary;
      const epicColor = task.epicColor || task.parentColor || '#8B5CF6';

      if (epicId && !epicsMap.has(epicId)) {
        epicsMap.set(epicId, {
          id: epicId,
          code: epicCode || 'EPIC',
          summary: epicSummary || (isBusiness ? 'Giai đoạn' : 'Hạng mục lớn'),
          typeColor: epicColor,
          typeCode: 'EPIC',
          typeName: isBusiness ? 'Giai đoạn' : 'Hạng mục lớn',
          hierarchyLevel: 1,
          isVirtual: true,
          tasks: [],
        });
      }
    }

    // 3. Ghép Subtask vào Task cha
    const orphanSubtasks = [];
    for (const sub of subtasks) {
      if (sub.parentId && tasksMap.has(sub.parentId)) {
        tasksMap.get(sub.parentId).subtasks.push(sub);
      } else {
        orphanSubtasks.push(sub);
      }
    }

    // 4. Ghép Task vào Epic
    const standalone = [];
    for (const task of tasksMap.values()) {
      const epicKey =
        (task.epicId && epicsMap.has(task.epicId) ? task.epicId : null) ||
        (task.parentId && epicsMap.has(task.parentId) ? task.parentId : null);

      if (epicKey && epicsMap.has(epicKey)) {
        epicsMap.get(epicKey).tasks.push(task);
      } else {
        standalone.push(task);
      }
    }

    // Nếu có subtask lẻ loi không tìm thấy task cha, đưa vào standalone
    if (orphanSubtasks.length > 0) {
      standalone.push(...orphanSubtasks);
    }

    return {
      epicTree: Array.from(epicsMap.values()),
      orphanTasks: standalone,
      totalItemsCount: cards.length,
    };
  }, [cards, isBusiness]);

  if (cards.length === 0) {
    return (
      <div role="status" style={{ padding: '16px 0', color: C.muted, fontSize: 13 }}>
        Không có công việc nào phù hợp với bộ lọc hiện tại.
      </div>
    );
  }

  const groupLabel = isBusiness ? 'Giai đoạn' : 'Hạng mục lớn';

  return (
    <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflowX: 'auto' }}>
      <style>{`
        .bl-row{display:grid;grid-template-columns:${GRID_COLUMNS};align-items:center;min-height:40px;padding:4px 16px;border-top:1px solid ${C.divider};cursor:pointer}
        .bl-row:hover{background:#F4F4F7}
        .bl-row:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .bl-row.group{background:#FAFAFB;min-height:44px}
        .bl-row.static{cursor:default}.bl-row.static:hover{background:#FAFAFB}
        .bl-tg{width:24px;height:24px;border:0;border-radius:4px;background:transparent;color:${C.muted};display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
        .bl-tg:hover{background:#ECECEF}
        .bl-tg:focus-visible,.bl-tool:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .bl-tool{border:0;background:none;padding:4px 8px;border-radius:6px;color:${C.accent};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .bl-tool:hover{background:#F4F4F7}
      `}</style>
      <div style={{ minWidth: 920 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', fontSize: 12, color: C.muted }}>
          <span style={{ flex: 1 }}>
            {totalItemsCount} mục · {epicTree.length} {groupLabel.toLowerCase()}
          </span>
          <button type="button" className="bl-tool" onClick={expandAll}>Mở rộng tất cả</button>
          <button type="button" className="bl-tool" onClick={collapseAll}>Thu gọn tất cả</button>
        </div>

        <div className="bl-row static" style={{ minHeight: 32, fontSize: 12, color: C.muted, background: 'transparent' }}>
          <div>{isBusiness ? 'Công việc / Giai đoạn' : 'Công việc / Hạng mục'}</div>
          <div>Trạng thái</div>
          <div>Ưu tiên</div>
          <div>Người thực hiện</div>
          <div>Hạn chót</div>
          <div style={{ textAlign: 'right' }}>Ước lượng</div>
        </div>

        {epicTree.map((epic) => {
          const isCollapsed = collapsedIds.has(epic.id);
          const tasks = epic.tasks || [];
          const totalTasks = tasks.length;
          const doneTasks = tasks.filter((t) => t.statusCategory === 'DONE').length;
          const epicDueDate = epic.dueDate || (tasks.length > 0
            ? tasks.map((t) => t.dueDate).filter(Boolean).sort().reverse()[0]
            : null);
          const open = () => !epic.isVirtual && onSelectItem?.(epic.id);

          return (
            <div key={epic.id}>
              <div
                className={`bl-row group${epic.isVirtual ? ' static' : ''}`}
                role={epic.isVirtual ? undefined : 'button'}
                tabIndex={epic.isVirtual ? undefined : 0}
                onClick={open}
                onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open()}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingRight: 12 }}>
                  <button
                    type="button"
                    className="bl-tg"
                    aria-expanded={!isCollapsed}
                    aria-label={`${isCollapsed ? 'Mở' : 'Thu gọn'} ${epic.code}`}
                    onClick={(e) => toggleCollapse(epic.id, e)}
                  >
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </button>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: epic.typeColor || '#8B5CF6', flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{epic.code}</span>
                  <span title={epic.summary} style={ellipsis(500)}>{epic.summary}</span>
                  {totalTasks > 0 && (
                    <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }} title={`${doneTasks}/${totalTasks} công việc đã xong`}>
                      {doneTasks}/{totalTasks} xong
                    </span>
                  )}
                </div>
                <div>{epic.statusName ? <StatusCell statusName={epic.statusName} category={epic.statusCategory} /> : <Dash />}</div>
                <div>{epic.priority ? <PriorityBadge priority={epic.priority} /> : <Dash />}</div>
                <div><AssigneeCell name={epic.assigneeName} /></div>
                <div><DueDateCell dueDate={epicDueDate} isOverdue={epic.isOverdue} isDone={epic.statusCategory === 'DONE'} /></div>
                <div style={{ textAlign: 'right', fontSize: 12, color: C.muted }}>{epic.storyPoints != null ? `${epic.storyPoints} điểm` : '—'}</div>
              </div>

              {!isCollapsed && (
                <div>
                  {tasks.length === 0 ? (
                    <div style={{ padding: '8px 16px 8px 46px', fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}` }}>
                      Chưa có công việc nào thuộc {groupLabel.toLowerCase()} này.
                    </div>
                  ) : (
                    tasks.map((task) => (
                      <TaskTreeRow key={task.id} task={task} collapsedIds={collapsedIds} toggleCollapse={toggleCollapse} onSelectItem={onSelectItem} />
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}

        {orphanTasks.length > 0 && (
          <div>
            <div className="bl-row group static" style={{ fontSize: 12, color: C.muted }}>
              <div style={{ gridColumn: '1 / -1' }}>Công việc độc lập ({orphanTasks.length})</div>
            </div>
            {orphanTasks.map((task) => (
              <TaskTreeRow key={task.id} task={task} collapsedIds={collapsedIds} toggleCollapse={toggleCollapse} onSelectItem={onSelectItem} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const ellipsis = (weight = 400) => ({
  fontSize: 13, fontWeight: weight, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0,
});

const Dash = () => <span style={{ fontSize: 12, color: C.muted }}>—</span>;

/** Một công việc (cấp 2) kèm các công việc con (cấp 1) thụt vào. */
function TaskTreeRow({ task, collapsedIds, toggleCollapse, onSelectItem }) {
  const subtasks = task.subtasks || [];
  const hasSubtasks = subtasks.length > 0;
  const isCollapsed = collapsedIds.has(task.id);
  const type = typeToken(task.typeCode, task.typeName);
  const isDone = task.statusCategory === 'DONE';

  return (
    <div>
      <div
        className="bl-row"
        role="button"
        tabIndex={0}
        onClick={() => onSelectItem?.(task.id)}
        onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onSelectItem?.(task.id)}
        style={{ paddingLeft: 36 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingRight: 12 }}>
          {hasSubtasks ? (
            <button
              type="button"
              className="bl-tg"
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? 'Mở' : 'Thu gọn'} việc con của ${task.code}`}
              onClick={(e) => toggleCollapse(task.id, e)}
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span style={{ width: 24, flexShrink: 0 }} />
          )}
          <span title={type.label} aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: task.typeColor || type.color, flexShrink: 0 }} />
          <span style={{ fontSize: 12, color: C.muted, flexShrink: 0, minWidth: 64, textDecoration: isDone ? 'line-through' : 'none' }}>{task.code}</span>
          <span title={task.summary} style={{ ...ellipsis(), color: isDone ? C.muted : C.text, textDecoration: isDone ? 'line-through' : 'none' }}>{task.summary}</span>
          {hasSubtasks && (
            <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>
              {subtasks.filter((s) => s.statusCategory === 'DONE').length}/{subtasks.length} việc con
            </span>
          )}
        </div>
        <div><StatusCell statusName={task.statusName} category={task.statusCategory} /></div>
        <div>{task.priority ? <PriorityBadge priority={task.priority} /> : <Dash />}</div>
        <div><AssigneeCell name={task.assigneeName} /></div>
        <div><DueDateCell dueDate={task.dueDate} isOverdue={task.isOverdue} isDone={isDone} /></div>
        <div style={{ textAlign: 'right', fontSize: 12, color: C.muted }}>{task.storyPoints != null ? `${task.storyPoints} điểm` : '—'}</div>
      </div>

      {!isCollapsed &&
        subtasks.map((sub) => {
          const subDone = sub.statusCategory === 'DONE';
          return (
            <div
              key={sub.id}
              className="bl-row"
              role="button"
              tabIndex={0}
              onClick={() => onSelectItem?.(sub.id)}
              onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onSelectItem?.(sub.id)}
              style={{ paddingLeft: 68 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, paddingRight: 12 }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: sub.typeColor || '#0284C7', flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: C.muted, flexShrink: 0, minWidth: 64, textDecoration: subDone ? 'line-through' : 'none' }}>{sub.code}</span>
                <span title={sub.summary} style={{ ...ellipsis(), fontSize: 12, color: subDone ? C.muted : C.textSoft, textDecoration: subDone ? 'line-through' : 'none' }}>{sub.summary}</span>
              </div>
              <div><StatusCell statusName={sub.statusName} category={sub.statusCategory} /></div>
              <div>{sub.priority ? <PriorityBadge priority={sub.priority} /> : <Dash />}</div>
              <div><AssigneeCell name={sub.assigneeName} isSmall /></div>
              <div><DueDateCell dueDate={sub.dueDate} isOverdue={sub.isOverdue} isDone={subDone} /></div>
              <div style={{ textAlign: 'right', fontSize: 12, color: C.muted }}>{sub.storyPoints != null ? `${sub.storyPoints} điểm` : '—'}</div>
            </div>
          );
        })}
    </div>
  );
}

const STATUS_DOT = { TODO: C.idle, IN_PROGRESS: C.accent, DONE: C.ok };

/** Trạng thái: chấm 6px + chữ 12px (theo nhóm trạng thái). */
function StatusCell({ statusName, category }) {
  if (!statusName) return <Dash />;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.textSoft, whiteSpace: 'nowrap' }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: STATUS_DOT[category] || C.idle }} />
      {getStatusDisplayName(statusName)}
    </span>
  );
}

function AssigneeCell({ name, isSmall = false }) {
  if (!name) return <span style={{ fontSize: 12, color: C.muted }}>Chưa phân công</span>;
  const color = getAvatarColor(name);
  const size = isSmall ? 18 : 22;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span
        aria-hidden="true"
        style={{
          width: size, height: size, borderRadius: '50%', backgroundColor: color.bg, color: color.text,
          fontSize: 10, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}
      >
        {getInitials(name)}
      </span>
      <span title={name} style={{ fontSize: 12, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 }}>
        {name}
      </span>
    </div>
  );
}

function formatDueDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Hạn chót: chữ đỏ khi quá hạn, kèm nhãn chữ "Quá hạn" / "Hôm nay" / "Ngày mai" (không chỉ dựa vào màu). */
function DueDateCell({ dueDate, isOverdue = false, isDone = false }) {
  const formatted = formatDueDate(dueDate);
  if (!formatted) return <Dash />;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dueDate);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  const overdue = !isDone && (isOverdue || diffDays < 0);
  const note = isDone ? null : overdue ? 'Quá hạn' : diffDays === 0 ? 'Hôm nay' : diffDays === 1 ? 'Ngày mai' : null;

  return (
    <span title={`Hạn chót: ${formatted}${overdue ? ' (đã quá hạn)' : ''}`} style={{ fontSize: 12, color: overdue ? C.danger : isDone ? C.muted : C.textSoft, whiteSpace: 'nowrap' }}>
      {formatted}
      {note && <span style={{ marginLeft: 6, color: overdue ? C.danger : C.muted }}>{note}</span>}
    </span>
  );
}
