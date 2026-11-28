import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import SprintStateBadge from '../sprints/SprintStateBadge.jsx';
import BacklogIssueRow from './BacklogIssueRow.jsx';
import InlineCreateIssueRow from './InlineCreateIssueRow.jsx';
import { C } from '../ui/tokens.js';
import { Menu } from '../ui/kit.jsx';

/**
 * Một khối gập/mở trên màn hình Backlog (Sprint hoặc Backlog chung).
 * Hỗ trợ hiển thị dạng cây phân cấp:
 * Hạng mục lớn (Epic Header) -> Các công việc con thụt lề (Indented child rows).
 *
 * readOnly: khối chu kỳ / giai đoạn đã hoàn tất (CLOSED) - chỉ xem lại, không tạo việc mới;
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
}) {
  const isBacklog = group.sprintId == null;
  const isClosed = group.state === 'CLOSED';
  const term = group.name?.toLowerCase()?.includes('giai đoạn') ? 'giai đoạn' : 'chu kỳ';
  const [open, setOpen] = useState(defaultOpen);
  const [creating, setCreating] = useState(false);
  const [collapsedEpics, setCollapsedEpics] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);

  // Gom nhóm các công việc theo Hạng mục cha (Epic)
  const groupedSections = useMemo(() => {
    const rawItems = (group.items || []).filter((i) => i.hierarchyLevel !== 1);
    if (!rawItems.length) return [];

    const hasAnyEpic = rawItems.some((i) => i.epicId || i.parentId || i.epicCode || i.parentCode);
    if (!hasAnyEpic) {
      return [{ key: '__flat__', epic: null, items: rawItems }];
    }

    const map = new Map();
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
  }, [group.items]);

  const toggleEpicCollapse = (epicKey) => {
    setCollapsedEpics((prev) => ({ ...prev, [epicKey]: !prev[epicKey] }));
  };

  const hasEpics = groupedSections.some((s) => s.epic != null);

  const startLabel = term === 'giai đoạn' ? 'Bắt đầu giai đoạn' : 'Bắt đầu chu kỳ';
  const completeLabel = term === 'giai đoạn' ? 'Hoàn tất giai đoạn' : 'Hoàn tất chu kỳ';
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
        border: `1px solid ${isOver ? C.accent : C.border}`,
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', minHeight: 48, flexWrap: 'wrap' }}>
        <button type="button" className="sa-tg" aria-expanded={open} aria-label={open ? `Thu gọn ${group.name}` : `Mở ${group.name}`} onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>

        <span style={{ fontWeight: 600, fontSize: 14 }}>{group.name}</span>
        {!isBacklog && <SprintStateBadge state={group.state} />}
        <span style={{ fontSize: 12, color: C.muted }}>{totalItems} công việc</span>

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
          <button type="button" className="sa-btn" disabled={busy} onClick={() => onComplete?.(group)}>
            {completeLabel}
          </button>
        )}
        {isClosed && onOpenReport && (
          <button type="button" className="sa-btn" onClick={() => onOpenReport(group)} title={`Mở báo cáo tiến độ của ${term} này`}>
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
          {groupedSections.length ? (
            groupedSections.map((section) => {
              if (!section.epic) {
                return (
                  <div key={section.key}>
                    {hasEpics && (
                      <div className="sa-eh" style={{ fontSize: 12, color: C.muted }}>
                        <span>Chưa thuộc hạng mục lớn nào</span>
                        <span style={{ marginLeft: 'auto' }}>{section.items.length} việc</span>
                      </div>
                    )}
                    {section.items.map((item) =>
                      renderRow ? renderRow(item, group, false) : <BacklogIssueRow key={item.id} item={item} onSelect={onSelectItem} isChild={false} />
                    )}
                  </div>
                );
              }

              const isCollapsed = Boolean(collapsedEpics[section.key]);
              return (
                <div key={section.key}>
                  <div className="sa-eh">
                    <button
                      type="button"
                      className="sa-tg"
                      style={{ width: 24, height: 24 }}
                      aria-expanded={!isCollapsed}
                      aria-label={`${isCollapsed ? 'Mở' : 'Thu gọn'} ${section.epic.code || 'hạng mục lớn'}`}
                      onClick={() => toggleEpicCollapse(section.key)}
                    >
                      {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: section.epic.color || '#7C3AED', flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{section.epic.code || 'Hạng mục'}</span>
                    <button type="button" className="sa-link" style={{ fontWeight: 500, fontSize: 13 }} title="Mở chi tiết hạng mục lớn" onClick={() => onSelectItem?.(section.epic.id)}>
                      {section.epic.summary || 'Hạng mục lớn'}
                    </button>
                    <span style={{ fontSize: 12, color: C.muted, marginLeft: 'auto', flexShrink: 0 }}>{section.items.length} việc</span>
                  </div>

                  {!isCollapsed &&
                    section.items.map((item) =>
                      renderRow ? renderRow(item, group, true) : <BacklogIssueRow key={item.id} item={item} onSelect={onSelectItem} isChild />
                    )}
                </div>
              );
            })
          ) : (
            <div style={{ padding: '14px 14px', fontSize: 13, color: C.muted, borderTop: `1px solid ${C.divider}` }}>
              {isBacklog
                ? 'Kho việc đang trống. Tạo công việc mới bên dưới.'
                : isClosed
                  ? `Không còn công việc nào trong ${term} này (việc chưa xong đã được chuyển đi khi hoàn tất).`
                  : 'Kéo công việc từ Kho việc vào đây.'}
            </div>
          )}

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
