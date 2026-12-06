import { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronRight, Plus, GripVertical } from 'lucide-react';
import { useDndContext, useDraggable, useDroppable } from '@dnd-kit/core';
import SprintStateBadge from '../sprints/SprintStateBadge.jsx';
import BacklogIssueRow, { BACKLOG_COLUMNS } from './BacklogIssueRow.jsx';
import { getStatusDisplayName } from '../../constants/workConstants.js';
import InlineCreateIssueRow from './InlineCreateIssueRow.jsx';
import { C } from '../ui/tokens.js';
import { Menu } from '../ui/kit.jsx';

/**
 * Một khối gập/mở trên màn hình Backlog (Sprint hoặc Backlog chung).
 * Hỗ trợ hiển thị dạng cây phân cấp:
 * Hạng mục lớn (Epic Header) -> Các công việc con thụt lề (Indented child rows).
 *
 * readOnly: khối giai đoạn đã hoàn tất (CLOSED) - chỉ xem lại, không tạo việc mới;
 * hiện ngày hoàn tất, số liệu chốt lúc đóng và nút "Xem báo cáo" (onOpenReport).
 */
export default function SprintAccordion({
  group,
  canManageSprint,
  types = [],
  busy = false,
  startBlockedReason,
  onSelectItem,
  onStart,
  onEdit,
  onDelete,
  onComplete,
  onQuickCreate,
  onOpenReport,
  readOnly = false,
  defaultOpen = true,
  droppableProps = {},
  isOver = false,
  renderRow,
  draggableEpics = false,
  expandSignal = null,
}) {
  const isBacklog = group.sprintId == null;
  const isClosed = group.state === 'CLOSED';
  const [open, setOpen] = useState(defaultOpen);
  const [creating, setCreating] = useState(false);
  const [collapsedEpics, setCollapsedEpics] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  // Nút "Mở tất cả / Thu gọn tất cả" của trang: mỗi lần bấm là một tín hiệu mới { open, n }.
  useEffect(() => {
    if (!expandSignal) return;
    setOpen(expandSignal.open);
    if (expandSignal.open) setCollapsedEpics({});
  }, [expandSignal]);

  // Cây: Hạng mục lớn (Epic) → công việc → công việc con.
  // Epic thuộc khối này luôn hiện, kể cả khi chưa có việc nào bên dưới.
  const groupedSections = useMemo(() => {
    const rawItems = (group.items || []).filter((i) => i.hierarchyLevel !== 1);
    const ownEpics = new Map((group.epicItems || []).map((e) => [e.id, e]));

    const map = new Map();
    for (const epic of ownEpics.values()) {
      map.set(epic.id, {
        key: epic.id,
        epic: { id: epic.id, code: epic.code, summary: epic.summary, color: epic.typeColor || '#7C3AED', item: epic },
        items: [],
      });
    }
    for (const item of rawItems) {
      const eId = item.epicId || item.parentId || '__no_epic__';
      if (!map.has(eId)) {
        map.set(eId, {
          key: eId,
          epic:
            eId === '__no_epic__'
              ? null
              : {
                  id: eId,
                  code: item.epicCode || item.parentCode,
                  summary: item.epicSummary || item.parentSummary,
                  color: item.epicColor || '#7C3AED',
                },
          items: [],
        });
      }
      map.get(eId).items.push(item);
    }
    return Array.from(map.values());
  }, [group.items, group.epicItems]);

  const subsByParent = useMemo(() => {
    const map = new Map();
    for (const sub of group.subItems || []) {
      if (!map.has(sub.parentId)) map.set(sub.parentId, []);
      map.get(sub.parentId).push(sub);
    }
    return map;
  }, [group.subItems]);

  const renderItem = (item, isChild) => (
    <div key={item.id}>
      {renderRow ? renderRow(item, group, isChild) : <BacklogIssueRow item={item} onSelect={onSelectItem} isChild={isChild} />}
      {(subsByParent.get(item.id) || []).map((sub) => (
        <BacklogIssueRow key={sub.id} item={sub} onSelect={onSelectItem} depth={isChild ? 2 : 1} />
      ))}
    </div>
  );

  const toggleEpicCollapse = (epicKey) => {
    setCollapsedEpics((prev) => ({ ...prev, [epicKey]: !prev[epicKey] }));
  };

  const hasEpics = groupedSections.some((s) => s.epic != null);
  const hasLoose = groupedSections.some((s) => s.epic == null);

  const startLabel = 'Bắt đầu giai đoạn';
  const completeLabel = 'Hoàn tất giai đoạn';
  const canEditFuture = !isBacklog && canManageSprint && group.state === 'FUTURE';
  const totalItems = groupedSections.reduce((acc, s) => acc + s.items.length, 0);
  const points = [
    ['Cần làm', group.todoStoryPoints],
    ['Đang làm', group.inProgressStoryPoints],
    ['Xong', group.doneStoryPoints],
  ];

  return (
    <div
      {...droppableProps}
      style={{
        border: `1px solid ${isOver || group.state === 'ACTIVE' ? C.accent : C.border}`,
        borderRadius: 8,
        marginBottom: 14,
        backgroundColor: isOver ? '#F4F5FB' : '#FFFFFF',
        transition: 'border-color .15s ease, background-color .15s ease',
      }}
    >
      <style>{`
        .sa-btn{height:32px;padding:0 12px;border:1px solid #DCDCE1;border-radius:6px;background:#FFFFFF;color:${C.text};font:500 13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
        .sa-btn:hover{background:#F4F4F7}.sa-btn.p{background:${C.accent};border-color:${C.accent};color:#FFFFFF}.sa-btn.p:hover{background:#1D4ED8}
        .sa-btn:disabled{opacity:.55;cursor:not-allowed}
        .sa-tg{width:28px;height:28px;border:0;border-radius:6px;background:transparent;color:${C.muted};display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
        .sa-tg:hover{background:#F1F1F4}
        .sa-eh{display:flex;align-items:center;gap:8px;min-height:36px;padding:4px 14px;background:#FAFAFB;border-top:1px solid ${C.divider}}
        .sa-link{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .sa-link:hover{text-decoration:underline}
        .sa-add{width:100%;display:flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border:0;border-top:1px solid ${C.divider};background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer;text-align:left;border-radius:0 0 8px 8px}
        .sa-add:hover{background:#F4F4F7}
        .sa-btn:focus-visible,.sa-tg:focus-visible,.sa-link:focus-visible,.sa-add:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
      `}</style>

      {/* ─── Đầu khối: tên, trạng thái, số liệu, thao tác ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', minHeight: 48, borderRadius: '8px 8px 0 0', background: group.state === 'ACTIVE' ? '#F4F5FB' : isClosed ? '#F4F4F7' : '#FAFAFB' }}>
        <button type="button" className="sa-tg" aria-expanded={open} aria-label={open ? `Thu gọn ${group.name}` : `Mở ${group.name}`} onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>

        <span title={group.name} style={{ fontWeight: 600, fontSize: 14, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group.name}</span>
        {!isBacklog && <SprintStateBadge state={group.state} />}
        <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>{totalItems} công việc</span>

        {!isBacklog && (group.startDate || group.endDate) && (
          <span style={{ fontSize: 12, color: C.muted }}>{formatRange(group.startDate, group.endDate)}</span>
        )}
        {isClosed && group.completedDate && (
          <span title="Ngày bấm hoàn tất" style={{ fontSize: 12, color: C.muted }}>Hoàn tất {formatDate(group.completedDate)}</span>
        )}
        {isClosed && group.itemsAtClose != null && (
          <span title="Số liệu chốt lúc hoàn tất, trùng với Báo cáo tiến độ" style={{ fontSize: 12, color: C.muted }}>
            Xong {group.completedItemsAtClose ?? 0}/{group.itemsAtClose} việc
            {Number(group.storyPointsAtClose) > 0 && ` · ${num(group.completedStoryPointsAtClose)}/${num(group.storyPointsAtClose)} điểm`}
          </span>
        )}

        <span title="Điểm ước lượng theo trạng thái" style={{ marginLeft: 'auto', fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
          {points.map(([label, v]) => `${label} ${num(v)}`).join(' · ')} điểm
        </span>

        {!isBacklog && canManageSprint && group.state === 'FUTURE' && (
          <button
            type="button"
            className="sa-btn p"
            disabled={busy || !group.canStart}
            title={group.canStart ? startLabel : startBlockedReason}
            onClick={() => onStart?.(group)}
          >
            {startLabel}
          </button>
        )}
        {!isBacklog && canManageSprint && group.state === 'ACTIVE' && (
          <button type="button" className={`sa-btn${group.itemCount > 0 && group.doneCount === group.itemCount ? ' p' : ''}`} disabled={busy} onClick={() => onComplete?.(group)}>
            {completeLabel}
          </button>
        )}
        {isClosed && onOpenReport && (
          <button type="button" className="sa-btn" onClick={() => onOpenReport(group)} title={`Mở báo cáo tiến độ của giai đoạn này`}>
            Xem báo cáo
          </button>
        )}
        {canEditFuture && (
          <Menu
            label={`Tùy chọn ${group.name}`}
            open={menuOpen}
            onToggle={() => setMenuOpen((v) => !v)}
            items={[
              { label: 'Sửa tên, mục tiêu, ngày', onClick: () => { setMenuOpen(false); onEdit?.(group); } },
              { label: 'Xóa (việc bên trong về Kho việc)', danger: true, onClick: () => { setMenuOpen(false); onDelete?.(group); } },
            ]}
          />
        )}
      </div>

      {/* ─── Danh sách công việc dạng cây ─── */}
      {open && (
        <div>
          {/* Bảng cuộn ngang khi màn hẹp; hàng tạo việc nằm ngoài để danh sách xổ xuống không bị cắt */}
          <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: groupedSections.length ? 780 : 0 }}>
          {groupedSections.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: BACKLOG_COLUMNS, alignItems: 'center', minHeight: 32, padding: '0 14px', borderTop: `1px solid ${C.divider}`, fontSize: 12, color: C.muted }}>
              <span>Công việc</span>
              <span>Trạng thái</span>
              <span>Ưu tiên</span>
              <span>Người thực hiện</span>
              <span style={{ textAlign: 'right' }}>Ước lượng</span>
            </div>
          )}
          {groupedSections.length ? (
            groupedSections.map((section) => {
              if (!section.epic) {
                return (
                  <div key={section.key}>
                    {hasEpics &&
                      (draggableEpics ? (
                        <DroppableLooseHeader group={group} count={section.items.length} />
                      ) : (
                        <LooseHeader count={section.items.length} />
                      ))}
                    {section.items.map((item) => renderItem(item, false))}
                  </div>
                );
              }

              // Nhóm có Hạng mục lớn (Epic)
              const sectionProps = {
                section,
                collapsed: Boolean(collapsedEpics[section.key]),
                onToggle: () => toggleEpicCollapse(section.key),
                onSelectItem,
                renderItem,
              };
              return draggableEpics ? (
                <DraggableEpicSection key={section.key} group={group} {...sectionProps} />
              ) : (
                <EpicSection key={section.key} {...sectionProps} />
              );
            })
          ) : null}

          {/* Nhóm toàn việc thuộc Hạng mục: hiện vùng "việc lẻ" khi đang kéo một công việc để có chỗ thả */}
          {draggableEpics && hasEpics && !hasLoose && <LooseDropZoneWhileDragging group={group} />}

          {!groupedSections.length && (
            <div style={{ padding: '14px 14px', fontSize: 13, color: C.muted, borderTop: `1px solid ${C.divider}` }}>
              {isBacklog
                ? 'Kho công việc đang trống. Tạo công việc mới bên dưới.'
                : isClosed
                  ? `Không còn công việc nào trong giai đoạn này (việc chưa xong đã được chuyển đi khi hoàn tất).`
                  : 'Kéo công việc từ Kho công việc vào đây.'}
            </div>
          )}
          </div>
          </div>

          {readOnly ? null : creating ? (
            <InlineCreateIssueRow
              types={types}
              onCancel={() => setCreating(false)}
              onSubmit={async (payload) => {
                await onQuickCreate?.({ ...payload, sprintId: group.sprintId ?? null });
                setCreating(false);
              }}
            />
          ) : (
            <button type="button" className="sa-add" onClick={() => setCreating(true)}>
              <Plus size={14} aria-hidden="true" /> Tạo công việc
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Khối Hạng mục lớn kéo được: kéo phần đầu sẽ mang theo toàn bộ công việc con của nó trong nhóm này.
 * Trang Backlog đọc `data.current` (type 'epic' khi kéo, 'epicHead' khi thả) để biết nhóm và Hạng mục.
 */
function DraggableEpicSection({ group, ...props }) {
  const { section } = props;
  const groupKey = group.sprintId ?? 'backlog';
  const { attributes, listeners, setNodeRef, isDragging, active } = useDraggable({
    id: `epic:${groupKey}:${section.epic.id}`,
    data: { type: 'epic', sprintId: group.sprintId ?? null, epic: section.epic, items: section.items },
  });
  // Phần đầu Hạng mục cũng là vùng thả: thả một công việc vào đây = chuyển nó sang Hạng mục này.
  const { setNodeRef: setHeaderRef, isOver } = useDroppable({
    id: `epichead:${groupKey}:${section.epic.id}`,
    data: { type: 'epicHead', sprintId: group.sprintId ?? null, epic: section.epic },
  });
  const taskOver = isOver && active?.data.current?.type !== 'epic';
  return (
    <EpicSection
      {...props}
      sectionRef={setNodeRef}
      headerRef={setHeaderRef}
      dragHandleProps={{ ...attributes, ...listeners }}
      isDragging={isDragging}
      highlight={taskOver}
    />
  );
}

function EpicSection({
  section, collapsed, onToggle, onSelectItem, renderItem,
  sectionRef, headerRef, dragHandleProps, isDragging = false, highlight = false,
}) {
  const draggable = !!dragHandleProps;
  return (
    <div ref={sectionRef} style={{ opacity: isDragging ? 0.35 : 1 }}>
      <div
        ref={headerRef}
        className="sa-eh"
        {...dragHandleProps}
        title={draggable ? 'Kéo để chuyển cả Hạng mục lớn cùng các công việc bên trong' : undefined}
        style={{
          cursor: draggable ? 'grab' : undefined,
          background: highlight ? '#EEF2FF' : undefined,
          boxShadow: highlight ? `inset 0 0 0 1px ${C.accent}` : undefined,
        }}
      >
        {draggable && <GripVertical size={14} aria-hidden="true" style={{ color: C.muted, flexShrink: 0, marginLeft: -6 }} />}
        <button
          type="button"
          className="sa-tg"
          style={{ width: 24, height: 24 }}
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? 'Mở' : 'Thu gọn'} ${section.epic.code || 'hạng mục lớn'}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onToggle}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
        </button>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: section.epic.color || '#7C3AED', flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{section.epic.code || 'Hạng mục'}</span>
        <button
          type="button"
          className="sa-link"
          style={{ fontWeight: 500, fontSize: 13 }}
          title="Mở chi tiết hạng mục lớn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onSelectItem?.(section.epic.id)}
        >
          {section.epic.summary || 'Hạng mục lớn'}
        </button>
        <span style={{ fontSize: 12, color: C.muted, marginLeft: 'auto', flexShrink: 0 }}>
          {section.epic.item ? `${getStatusDisplayName(section.epic.item.statusName)} · ` : ''}
          {section.items.length} việc
        </span>
      </div>

      {!collapsed && section.items.map((item) => renderItem(item, true))}
    </div>
  );
}

const looseDropData = (group) => ({ type: 'noEpicHead', sprintId: group.sprintId ?? null });

function LooseHeader({ count, highlight = false, headerRef }) {
  return (
    <div
      ref={headerRef}
      className="sa-eh"
      style={{
        fontSize: 12,
        color: C.muted,
        background: highlight ? '#EEF2FF' : undefined,
        boxShadow: highlight ? `inset 0 0 0 1px ${C.accent}` : undefined,
      }}
    >
      <span>Chưa thuộc hạng mục lớn nào</span>
      <span style={{ marginLeft: 'auto' }}>{count} việc</span>
    </div>
  );
}

/** Thả công việc vào đầu nhóm "chưa thuộc hạng mục" = gỡ nó khỏi Hạng mục (đứng lẻ). */
function DroppableLooseHeader({ group, count }) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: `noepic:${group.sprintId ?? 'backlog'}`,
    data: looseDropData(group),
  });
  return <LooseHeader count={count} headerRef={setNodeRef} highlight={isOver && active?.data.current?.type !== 'epic'} />;
}

function LooseDropZoneWhileDragging({ group }) {
  const { active } = useDndContext();
  const { setNodeRef, isOver } = useDroppable({
    id: `noepic:${group.sprintId ?? 'backlog'}`,
    data: looseDropData(group),
    disabled: !active || active.data.current?.type === 'epic',
  });
  if (!active || active.data.current?.type === 'epic') return null;
  return (
    <div
      ref={setNodeRef}
      style={{
        margin: '8px 14px',
        padding: '10px 12px',
        borderRadius: 6,
        border: `1px dashed ${isOver ? C.accent : C.border}`,
        background: isOver ? '#EEF2FF' : '#FAFAFB',
        color: C.muted,
        fontSize: 12,
        textAlign: 'center',
      }}
    >
      Thả vào đây để công việc đứng lẻ (không thuộc hạng mục lớn)
    </div>
  );
}

/** Nhãn mã Hạng mục lớn (dùng cho lớp kéo của trang Kho việc). */
export function EpicChip({ epic, onClick }) {
  return (
    <span
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      title={onClick ? 'Bấm để mở chi tiết hạng mục lớn' : undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        color: C.muted,
        cursor: onClick ? 'pointer' : 'inherit',
        flexShrink: 0,
      }}
    >
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: epic.color || '#7C3AED' }} />
      {epic.code || 'Hạng mục'}
    </span>
  );
}

function num(v) {
  const n = Number(v || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function formatDate(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

function formatRange(start, end) {
  const f = (d) => {
    if (!d) return '';
    const dt = new Date(d);
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  };
  if (start && end) return `${f(start)} → ${f(end)}`;
  return f(start) || f(end);
}
