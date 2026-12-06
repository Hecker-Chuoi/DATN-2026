import { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useProjectContext } from '../context/ProjectContext.jsx';
import { useProjectBacklog } from '../hooks/useProjectBacklog.js';
import { sortByPriority } from '../utils/prioritySort.js';
import { sprintApi, workItemApi } from '../api.js';
import { computeMove, revertMove } from '../utils/optimisticMove.js';
import { C } from '../components/ui/tokens.js';
import { PrimaryButton, Spinner } from '../components/ui/kit.jsx';
import BacklogToolbar from '../components/backlog/BacklogToolbar.jsx';
import SprintAccordion, { EpicChip } from '../components/backlog/SprintAccordion.jsx';
import BacklogIssueRow from '../components/backlog/BacklogIssueRow.jsx';
import SprintFormModal from '../components/sprints/SprintFormModal.jsx';
import CompleteSprintModal from '../components/sprints/CompleteSprintModal.jsx';
import ConfirmModal from '../components/modals/ConfirmModal.jsx';

const EMPTY_FILTERS = { q: '', epicId: null, assigneeIds: [], onlyMine: false, recentlyUpdated: false };

/** Khoa container: "backlog" hoac "sprint:<id>". */
const keyOf = (g) => (g.sprintId == null ? 'backlog' : `sprint:${g.sprintId}`);

/** Vung tha cua khu "da hoan tat": chi de chan tha nham, khong bao gio nhan cong viec. */
const CLOSED_AREA_ID = 'closed-area';

export default function ProjectBacklogPage() {
  const { projectId, project, members, canManageSprint, isAdmin, openItemDetail, bumpRefresh, refreshKey } =
    useProjectContext();
  const navigate = useNavigate();

  const backlog = useProjectBacklog(projectId);
  const { data, loading, error, busy, setData, reload } = backlog;

  // Dong bo lai khi cong viec duoc tao/sua o noi khac (modal chi tiet, doi sprint, tao nhanh...).
  useEffect(() => {
    if (refreshKey) reload({ silent: true });
  }, [refreshKey, reload]);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [activeItem, setActiveItem] = useState(null);
  const [activeEpic, setActiveEpic] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [startTarget, setStartTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);
  // Tín hiệu mở / thu gọn tất cả các khối; null = chưa bấm, mỗi khối giữ trạng thái mặc định.
  const [expandSignal, setExpandSignal] = useState(null);
  const allOpen = expandSignal?.open === true;

  const canManage = canManageSprint || isAdmin;
  const currentUserId = members?.find?.((m) => m.isCurrentUser)?.userId || null;

  const sensors = useSensors(
    // distance 6px: hang cong viec co onClick mo modal, khong duoc nuot cu bam.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const groups = useMemo(() => {
    if (!data) return [];
    return [...(data.sprints || []), data.backlog].filter(Boolean);
  }, [data]);

  const visibleGroups = useMemo(
    () => groups.map((g) => filterGroup(g, filters, currentUserId)),
    [groups, filters, currentUserId]
  );

  // Chu ky / giai doan da hoan tat: giu lai de xem (BR-B08), chi doc, khong tham gia keo tha.
  const closedGroups = useMemo(
    () => (data?.closedSprints || []).map((g) => filterGroup(g, filters, currentUserId)),
    [data, filters, currentUserId]
  );

  const types = project?.workItemTypes || [];

  // Chu ky moi mac dinh bat dau SAU moc cuoi cung cua cac giai đoạn dang co, de no xep cuoi
  // ke hoach thay vi chen len truoc (thu tu bat dau = ngay bat dau du kien, BR-S15).
  const suggestedStartDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let latest = null;
    for (const s of data?.sprints || []) {
      const raw = s.endDate || s.startDate;
      const d = raw ? new Date(raw) : null;
      if (d && !Number.isNaN(d.getTime()) && (!latest || d > latest)) latest = d;
    }
    if (!latest || latest < today) return today;
    const next = new Date(latest);
    next.setDate(next.getDate() + 1);
    return next;
  }, [data]);

  // ───────────────────────── Kéo thả ─────────────────────────

  const collisionDetection = (args) => {
    // Khoi accordion rat cao nen closestCorners don thuan hay bat nham Sprint ben canh.
    const pointer = pointerWithin(args);
    return pointer.length > 0 ? pointer : closestCorners(args);
  };

  const findGroupKeyByItem = (itemId) => {
    const g = groups.find((x) => (x.items || []).some((i) => i.id === itemId));
    return g ? keyOf(g) : null;
  };

  const handleDragStart = ({ active }) => {
    if (active.data.current?.type === 'epic') {
      setActiveEpic(active.data.current);
      return;
    }
    const item = groups.flatMap((g) => g.items || []).find((i) => i.id === active.id);
    setActiveItem(item || null);
  };

  /**
   * Xac dinh noi tha. over co the la: dau mot Hang muc lon (epicHead), ca khoi (sprint:<id> | backlog)
   * hoac mot hang cong viec khac.
   * epic: undefined = giu nguyen Hang muc; null = vung viec chua gan Hang muc; object = Hang muc dich.
   */
  const resolveTarget = (over, activeId) => {
    const d = over.data.current;
    if (d?.type === 'epicHead' || d?.type === 'noEpicHead') {
      return { toKey: d.sprintId == null ? 'backlog' : `sprint:${d.sprintId}`, epic: d.epic ?? null, overItemId: null };
    }
    const id = String(over.id);
    if (id === 'backlog' || id.startsWith('sprint:')) return { toKey: id, epic: undefined, overItemId: null };
    const toKey = findGroupKeyByItem(over.id);
    const toGroup = groups.find((g) => keyOf(g) === toKey);
    const overItem = (toGroup?.items || []).find((i) => i.id === over.id);
    // Nhom phang (khong hien Hang muc nao): tha vao day chi doi vi tri, khong tu go Hang muc cua viec dang keo.
    const groupShowsEpics = (toGroup?.items || []).some((i) => i.id !== activeId && epicKeyOf(i));
    const epic = !overItem ? undefined : epicOf(overItem) ?? (groupShowsEpics ? null : undefined);
    return { toKey, epic, overItemId: over.id };
  };

  const handleDragEnd = async ({ active, over }) => {
    setActiveItem(null);
    setActiveEpic(null);
    if (!over) return;
    if (over.id === CLOSED_AREA_ID) {
      toast.error('Giai đoạn đã hoàn tất chỉ để xem lại, không thể thêm công việc.');
      return;
    }

    if (active.data.current?.type === 'epic') {
      await handleEpicDrop(active.data.current, resolveTarget(over, active.id).toKey);
      return;
    }

    const fromKey = findGroupKeyByItem(active.id);
    if (!fromKey) return;
    if (filters.sortPriority) {
      toast.error('Đang sắp theo ưu tiên. Tắt sắp xếp rồi mới kéo thả được.');
      return;
    }

    const { toKey, epic: targetEpic, overItemId } = resolveTarget(over, active.id);
    if (!toKey) return;

    const toGroup = groups.find((g) => keyOf(g) === toKey);
    const toItems = toGroup?.items || [];
    let toIndex = toItems.length;
    if (overItemId) {
      toIndex = toItems.findIndex((i) => i.id === overItemId);
    } else if (targetEpic) {
      // Tha vao dau Hang muc: xep xuong cuoi cac viec cua Hang muc do trong nhom dich.
      const last = toItems.reduce((acc, i, idx) => (epicKeyOf(i) === targetEpic.id ? idx : acc), -1);
      if (last !== -1) toIndex = last + 1;
    }

    const dragged = groups.flatMap((g) => g.items || []).find((i) => i.id === active.id);
    if (!dragged) return;

    const currentEpicId = epicKeyOf(dragged);
    // targetEpic = null: tha vao vung viec le -> go khoi Hang muc (cong viec dung doc lap).
    const changeEpic = targetEpic !== undefined && (targetEpic?.id ?? null) !== currentEpicId;

    if (!changeEpic && fromKey === toKey && toIndex === toItems.findIndex((i) => i.id === active.id)) {
      return; // khong doi gi
    }

    // Sub-task luon di theo Sprint cua cong viec cha - chan ngay tren UI.
    if (dragged.isSubtask || dragged.hierarchyLevel === -1) {
      toast.error('Công việc con đi theo giai đoạn của công việc cha, không thể kéo riêng.');
      return;
    }
    if (!canManage) {
      toast.error('Bạn không có quyền thay đổi giai đoạn.');
      return;
    }

    const targetSprintId = toGroup?.sprintId ?? null;
    const result = computeMove(groups, {
      itemId: active.id,
      fromKey,
      toKey,
      toIndex,
      keyOf,
      patch: {
        sprintId: targetSprintId,
        sprintName: toGroup?.name,
        ...(changeEpic ? epicPatch(targetEpic) : {}),
      },
    });
    if (!result) return;

    // 1. Ve ngay, khong cho server.
    applyGroups(result.containers);

    try {
      // 2. Doi Sprint (neu khac nhom) roi cap nhat thu tu.
      if (fromKey !== toKey) {
        if (targetSprintId) {
          await sprintApi.addItems(targetSprintId, [active.id]);
        } else {
          const fromSprintId = groups.find((g) => keyOf(g) === fromKey)?.sprintId;
          if (fromSprintId) await sprintApi.removeItems(fromSprintId, [active.id]);
        }
      }
      if (changeEpic) {
        if (targetEpic) {
          await workItemApi.update(active.id, { parentId: targetEpic.id });
          toast.success(`Đã chuyển ${dragged.code} sang hạng mục ${targetEpic.code || targetEpic.summary || ''}`);
        } else {
          await workItemApi.update(active.id, { clearParent: true });
          toast.success(`${dragged.code} giờ là công việc độc lập (không thuộc hạng mục)`);
        }
      }
      await workItemApi.updateRank(active.id, result.newRank);

      // 3. Nhan lai su that tu server, neu khong lan keo sau se gui version cu.
      await reload({ silent: true });
      bumpRefresh?.();
    } catch (err) {
      // 4. Truot ve cho cu. Interceptor da hien toast loi roi.
      applyGroups(revertMove(result.containers, result.snapshot, keyOf));
      console.warn('Không di chuyển được công việc:', err);
      // Buoc truoc (doi Sprint/Hang muc) co the da thanh cong: lay lai su that tu server.
      if (fromKey !== toKey || changeEpic) reload({ silent: true });
      if (err?.status === 409) {
        toast.error('Dữ liệu vừa được người khác thay đổi. Đang tải lại kho công việc.');
        reload({ silent: true });
      }
    }
  };

  /**
   * Keo ca Hang muc lon: chuyen moi cong viec cua no trong nhom nguon (ke ca viec dang bi bo loc an)
   * sang nhom dich, them vao cuoi va giu thu tu tuong doi. Sub-task do server keo theo cha.
   */
  const handleEpicDrop = async (payload, toKey) => {
    const fromKey = payload.sprintId == null ? 'backlog' : `sprint:${payload.sprintId}`;
    if (!toKey || toKey === fromKey) return;
    if (!canManage) {
      toast.error('Bạn không có quyền thay đổi giai đoạn.');
      return;
    }

    const fromGroup = groups.find((g) => keyOf(g) === fromKey);
    const toGroup = groups.find((g) => keyOf(g) === toKey);
    if (!fromGroup || !toGroup) return;

    const moving = (fromGroup.items || []).filter((i) => i.hierarchyLevel !== 1 && epicKeyOf(i) === payload.epic.id);
    if (!moving.length) return;
    const ids = new Set(moving.map((i) => i.id));
    const targetSprintId = toGroup.sprintId ?? null;

    applyGroups(
      groups.map((g) => {
        if (g === fromGroup) return { ...g, items: g.items.filter((i) => !ids.has(i.id)) };
        if (g === toGroup) {
          const moved = moving.map((i) => ({ ...i, sprintId: targetSprintId, sprintName: toGroup.name }));
          return { ...g, items: [...(g.items || []), ...moved] };
        }
        return g;
      })
    );

    try {
      if (targetSprintId) await sprintApi.addItems(targetSprintId, [...ids]);
      else await sprintApi.removeItems(fromGroup.sprintId, [...ids]);
      toast.success(`Đã chuyển ${payload.epic.code || 'hạng mục'} (${moving.length} việc) sang ${toGroup.name}`);
    } catch (err) {
      // Interceptor da hien toast loi; reload ben duoi tra giao dien ve dung su that.
      console.warn('Không di chuyển được hạng mục lớn:', err);
    } finally {
      await reload({ silent: true });
      bumpRefresh?.();
    }
  };

  const applyGroups = (containers) => {
    setData((prev) => {
      if (!prev) return prev;
      const backlogGroup = containers.find((c) => c.sprintId == null);
      const sprintGroups = containers.filter((c) => c.sprintId != null);
      return { ...prev, sprints: sprintGroups, backlog: backlogGroup };
    });
  };

  // ───────────────────────── Thao tác Sprint ─────────────────────────

  const handleQuickCreate = async ({ typeId, summary, sprintId }) => {
    await workItemApi.create(projectId, { projectId, typeId, summary, sprintId: sprintId ?? null, inBacklog: !sprintId });
    await reload({ silent: true });
    bumpRefresh?.();
  };

  // Dem ca giai đoạn da hoan tat, neu khong sau khi dong "Giai đoạn 1" se goi y trung ten.
  const suggestedName = `Giai đoạn ${(data?.sprints?.length || 0) + (data?.closedSprints?.length || 0) + 1}`;

  const openSprintReport = (g) =>
    navigate(`../reports?tab=progress&view=burndown&sprint=${g.sprintId}`);

  /**
   * Ly do nut "Bat dau" bi khoa, de hien tooltip. Quyet dinh khoa/mo van do backend (canStart);
   * o day chi giai thich. Backend tra cac Sprint FUTURE theo dung thu tu ke hoach (BR-S15),
   * nen Sprint FUTURE dau tien chinh la Sprint duy nhat duoc bat dau tiep.
   */
  const startBlockedReason = (group) => {
    if (group.state !== 'FUTURE' || group.canStart) return null;
    const sprintGroups = data?.sprints || [];
    const active = sprintGroups.find((s) => s.state === 'ACTIVE');
    if (active) return `Đang có "${active.name}" chạy — hãy hoàn tất nó trước.`;
    const next = sprintGroups.find((s) => s.state === 'FUTURE');
    if (next && next.sprintId !== group.sprintId) {
      // Khoi dung dau dang rong thi khong the bat dau duoc -> chi cach go.
      if (!next.itemCount) {
        return `"${next.name}" đứng trước nhưng chưa có công việc — hãy kéo việc vào, dời ngày bắt đầu của nó ra sau (bút chì) hoặc xóa nó (thùng rác).`;
      }
      return `Cần bắt đầu "${next.name}" trước — các giai đoạn được bắt đầu lần lượt theo ngày bắt đầu dự kiến.`;
    }
    if (!group.itemCount) return 'Chưa có công việc nào — hãy kéo công việc vào trước.';
    return null;
  };

  // ───────────────────────── Render ─────────────────────────

  if (loading) {
    return (
      <div role="status" style={{ ...centered, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Spinner /> Đang tải…
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" style={{ ...centered, color: C.danger }}>
        Không tải được kho việc & kế hoạch.
        <button onClick={() => reload()} style={linkBtn}>Thử lại</button>
      </div>
    );
  }

  const hasAnySprint = (data?.sprints || []).length + (data?.closedSprints || []).length > 0;

  const renderGroup = (group) => (
    <DroppableGroup key={keyOf(group)} group={group}>
      {(isOver, droppableProps) => (
        <SprintAccordion
          group={group}
          canManageSprint={canManage}
          types={types}
          busy={busy}
          startBlockedReason={startBlockedReason(group)}
          isOver={isOver}
          droppableProps={droppableProps}
          // Mac dinh chi mo chu ky dang chay; cac khoi khac nguoi dung tu mo khi can.
          defaultOpen={group.state === 'ACTIVE'}
          draggableEpics={canManage}
          expandSignal={expandSignal}
          onSelectItem={openItemDetail}
          onStart={(g) => setStartTarget(g)}
          onEdit={(g) => setEditTarget({ ...g, id: g.sprintId })}
          onDelete={(g) => setDeleteTarget(g)}
          onComplete={(g) => setCompleteTarget(g)}
          onQuickCreate={handleQuickCreate}
          renderRow={(item, _g, isChild) => (
            <SortableRow key={item.id} item={item} onSelect={openItemDetail} isChild={isChild} />
          )}
        />
      )}
    </DroppableGroup>
  );

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px 40px 24px' }}>
      <style>{`
        .blg-row:hover { background-color: #F4F4F7 !important; }
      `}</style>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <BacklogToolbar
          filters={filters}
          onChange={setFilters}
          epics={data?.epics || []}
          members={members || []}
          currentUserId={currentUserId}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            style={toggleAllBtn}
            onClick={() => setExpandSignal({ open: !allOpen, n: Date.now() })}
            title={allOpen ? 'Thu gọn tất cả giai đoạn' : 'Mở tất cả giai đoạn'}
          >
            {allOpen ? <ChevronsDownUp size={14} aria-hidden="true" /> : <ChevronsUpDown size={14} aria-hidden="true" />}
            {allOpen ? 'Thu gọn tất cả' : 'Mở tất cả'}
          </button>
          {canManage && <PrimaryButton onClick={() => setCreateOpen(true)}>Tạo giai đoạn</PrimaryButton>}
        </div>
      </div>

      {!hasAnySprint && (
        <div style={emptyHint}>
          Dự án chưa có giai đoạn nào. {canManage ? 'Hãy tạo giai đoạn đầu tiên để bắt đầu lập kế hoạch.' : ''}
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveItem(null);
          setActiveEpic(null);
        }}
      >
        {/* Thu tu: dang chay -> du kien -> da hoan tat (luu tru) -> Backlog (BR-B02, BR-B08) */}
        {visibleGroups.filter((g) => g.sprintId != null).map(renderGroup)}

        <ClosedSprintsSection
          groups={closedGroups}
          expandSignal={expandSignal}
          onSelectItem={openItemDetail}
          onOpenReport={openSprintReport}
        />

        {visibleGroups.filter((g) => g.sprintId == null).map(renderGroup)}

        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.18,0.67,0.6,1.22)' }}>
          {activeItem ? (
            <div style={{ boxShadow: '0 0 0 2px rgba(37,99,235,0.35)', borderRadius: 6, backgroundColor: '#FFFFFF' }}>
              <BacklogIssueRow item={activeItem} />
            </div>
          ) : activeEpic ? (
            <div style={epicOverlay}>
              <EpicChip epic={activeEpic.epic} />
              <span style={{ fontWeight: 500, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeEpic.epic.summary || 'Hạng mục lớn'}
              </span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
                {activeEpic.items.length} việc
              </span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* ─── Modals ─── */}
      <SprintFormModal
        isOpen={createOpen}
        mode="create"
        suggestedName={suggestedName}
        suggestedStartDate={suggestedStartDate}
        loading={busy}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (payload) => {
          await backlog.createSprint(payload);
          setCreateOpen(false);
          toast.success('Đã tạo giai đoạn');
        }}
      />

      <SprintFormModal
        isOpen={!!editTarget}
        mode="edit"
        sprint={editTarget}
        loading={busy}
        onClose={() => setEditTarget(null)}
        onSubmit={async (payload) => {
          await backlog.updateSprint(editTarget.sprintId, payload);
          setEditTarget(null);
          toast.success('Đã cập nhật giai đoạn');
        }}
      />

      {/* Chi xoa duoc giai đoạn Du kien (BR-S04); cong viec ben trong tro ve Kho viec (BR-S05). */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        type="danger"
        title={`Xóa giai đoạn`}
        message={
          deleteTarget ? (
            <>
              Xóa <b>{deleteTarget.name}</b>?{' '}
              {deleteTarget.itemCount
                ? <>{deleteTarget.itemCount} công việc bên trong sẽ <b>trở về Kho việc</b>, không bị xóa.</>
                : <>Giai đoạn này chưa có công việc nào.</>}
            </>
          ) : null
        }
        confirmText="Xóa"
        cancelText="Hủy"
        loading={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          try {
            await backlog.deleteSprint(deleteTarget.sprintId);
            toast.success(`Đã xóa giai đoạn`);
            setDeleteTarget(null);
            bumpRefresh?.();
          } catch (err) {
            // Interceptor da hien toast loi; giu hop thoai de nguoi dung tu dong.
            console.warn('Không xóa được giai đoạn:', err);
          }
        }}
      />

      <SprintFormModal
        isOpen={!!startTarget}
        mode="start"
        sprint={startTarget ? { ...startTarget, id: startTarget.sprintId } : null}
        itemCount={startTarget?.itemCount || 0}
        totalPoints={startTarget?.totalStoryPoints || 0}
        hasActiveSprint={(data?.sprints || []).some((s) => s.state === 'ACTIVE')}
        loading={busy}
        onClose={() => setStartTarget(null)}
        onSubmit={async (payload) => {
          await backlog.startSprint(startTarget.sprintId, payload);
          setStartTarget(null);
          toast.success('Giai đoạn đã bắt đầu');
        }}
      />

      <CompleteSprintModal
        isOpen={!!completeTarget}
        sprint={completeTarget}
        futureSprints={(data?.sprints || []).filter((s) => s.state === 'FUTURE')}
        loading={busy}
        onClose={() => setCompleteTarget(null)}
        onConfirm={async (payload) => {
          await backlog.completeSprint(completeTarget.sprintId, payload);
          setCompleteTarget(null);
          bumpRefresh?.();
          toast.success('Đã hoàn tất giai đoạn');
        }}
      />
    </div>
  );
}

/**
 * Khu luu tru cac giai đoạn / giai doan da hoan tat (BR-B08), nam ngay tren khoi Backlog.
 * Khong xoa di sau khi hoan tat: cong viec DONE van giu sprintId cua chung va la nguon cua
 * Bao cao (tien do, nang suat, dong gop). Moi khoi mac dinh thu gon de trang gon.
 */
function ClosedSprintsSection({ groups, onSelectItem, onOpenReport, expandSignal }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (expandSignal) setOpen(expandSignal.open);
  }, [expandSignal]);
  // Dang ky vung tha de tha nham vao day thi bi chan (xem handleDragEnd), khong roi sang khoi ben canh.
  const { setNodeRef } = useDroppable({ id: CLOSED_AREA_ID });
  if (!groups.length) return null;

  const title = 'Giai đoạn đã hoàn tất';

  return (
    <section ref={setNodeRef} style={{ marginBottom: 14 }}>
      <button type="button" onClick={() => setOpen((o) => !o)} style={closedHeaderBtn} aria-expanded={open}>
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span style={{ fontWeight: 600, fontSize: 14, color: C.text }}>{title}</span>
        <span style={{ fontSize: 12, color: C.muted }}>{groups.length}</span>
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 400 }}>Chỉ để xem lại, số liệu được giữ cho Báo cáo</span>
      </button>
      {open && (
        <div style={{ marginLeft: 7, paddingLeft: 12, borderLeft: `1px solid ${C.border}` }}>
          {groups.map((g) => (
            <SprintAccordion
              key={g.sprintId}
              group={g}
              readOnly
              defaultOpen={false}
              expandSignal={expandSignal}
              canManageSprint={false}
              onSelectItem={onSelectItem}
              onOpenReport={onOpenReport}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Vung tha cho ca khoi (tha vao cho trong = them vao cuoi danh sach). */
function DroppableGroup({ group, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: keyOf(group) });
  const items = (group.items || []).map((i) => i.id);
  return (
    <SortableContext items={items} strategy={verticalListSortingStrategy}>
      {children(isOver, { ref: setNodeRef })}
    </SortableContext>
  );
}

/** Boc useSortable quanh hang trinh bay, giu logic keo tha tach khoi phan hien thi. */
function SortableRow({ item, onSelect, isChild }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    // Giu nguyen o trong de khoang cach khong giat khi keo.
    opacity: isDragging ? 0 : 1,
  };
  return (
    <div ref={setNodeRef} style={style}>
      <BacklogIssueRow
        item={item}
        onSelect={onSelect}
        isChild={isChild}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  );
}

/** Bo hang Epic va ap bo loc (BR-B05: chi thu hep hien thi). */
function filterGroup(g, f, currentUserId) {
  return {
    ...g,
    items: sorted((g.items || []).filter((i) => i.hierarchyLevel !== 1).filter((i) => matches(i, f, currentUserId)), f),
    epicItems: (g.epicItems || []).filter((i) => matches(i, { ...f, epicId: null }, currentUserId) && (!f.epicId || i.id === f.epicId)),
  };
}

const sorted = (items, f) => (f.sortPriority ? sortByPriority(items) : items);
/** Cung quy tac gom nhom voi SprintAccordion: viec co epicId/parentId nam trong khoi Hang muc lon do. */
function epicKeyOf(item) {
  return item.epicId || item.parentId || null;
}

/** Hang muc cua mot cong viec (cung hinh dang `section.epic` cua SprintAccordion), null neu dung le. */
function epicOf(item) {
  const id = epicKeyOf(item);
  if (!id) return null;
  return { id, code: item.epicCode || item.parentCode, summary: item.epicSummary || item.parentSummary, color: item.epicColor };
}

/** Truong can ghi de len the khi doi Hang muc, de giao dien gom nhom dung ngay ca truoc khi server tra ve. */
function epicPatch(epic) {
  return {
    epicId: epic?.id ?? null,
    parentId: epic?.id ?? null,
    epicCode: epic?.code ?? null,
    parentCode: epic?.code ?? null,
    epicSummary: epic?.summary ?? null,
    parentSummary: epic?.summary ?? null,
    epicColor: epic?.color ?? null,
  };
}

function matches(item, f, currentUserId) {
  if (f.q) {
    const n = f.q.trim().toLowerCase();
    const code = (item.code || '').toLowerCase();
    const sum = (item.summary || '').toLowerCase();
    if (!code.includes(n) && !sum.includes(n)) return false;
  }
  if (f.epicId && item.epicId !== f.epicId) return false;
  if (f.assigneeIds?.length && !f.assigneeIds.includes(item.assigneeId)) return false;
  if (f.onlyMine && currentUserId && item.assigneeId !== currentUserId) return false;
  if (f.recentlyUpdated) {
    const d = item.updatedAt ? new Date(item.updatedAt) : null;
    if (!d || Date.now() - d.getTime() > 7 * 24 * 3600 * 1000) return false;
  }
  return true;
}

const centered = { padding: '32px 24px', color: C.muted, fontSize: 13 };
const linkBtn = { marginLeft: 8, border: 0, background: 'transparent', color: C.accent, cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' };
const toggleAllBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px',
  border: `1px solid ${C.border}`, borderRadius: 6, background: '#FFFFFF', color: C.text,
  font: '500 13px Inter, system-ui, sans-serif', cursor: 'pointer', whiteSpace: 'nowrap',
};
const closedHeaderBtn = {
  display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%',
  padding: '6px 2px', marginBottom: 8, border: 'none', background: 'transparent',
  color: C.muted, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
};
const epicOverlay = {
  display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', minWidth: 320, maxWidth: 560,
  borderRadius: 6, backgroundColor: '#FFFFFF', border: `1px solid ${C.border}`, cursor: 'grabbing',
  boxShadow: '0 10px 20px rgba(0,0,0,0.15)',
};
const emptyHint = {
  padding: '10px 14px', borderRadius: 8, border: `1px solid ${C.border}`, color: C.muted, fontSize: 13, marginBottom: 14,
};
