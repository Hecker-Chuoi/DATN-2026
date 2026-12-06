import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';

import { useProjectContext } from '../context/ProjectContext.jsx';
import { useBoardData } from '../hooks/useBoardData.js';
import { boardApi, sprintApi, workItemApi } from '../api.js';
import { C } from '../components/ui/tokens.js';
import { Spinner } from '../components/ui/kit.jsx';
import { getTypeDisplayName } from '../constants/workConstants.js';
import { boardTypeOf, isBusinessProject } from '../utils/projectType.js';
import { isOverdue, isDueSoon } from '../utils/progress.js';
import InteractiveBoard from '../components/boards/InteractiveBoard.jsx';
import BoardListView from '../components/boards/BoardListView.jsx';
import SprintStateBadge from '../components/sprints/SprintStateBadge.jsx';
import CompleteSprintModal from '../components/sprints/CompleteSprintModal.jsx';
import PendingCompletionsButton from '../components/boards/PendingCompletionsButton.jsx';
import ResolveSubtasksModal from '../components/modals/ResolveSubtasksModal.jsx';
import StatusFilterMenu from '../components/boards/StatusFilterMenu.jsx';
import { sortByPriority } from '../utils/prioritySort.js';

/**
 * Route /board. Hỗ trợ 2 chế độ hiển thị:
 * - Bảng (Kanban Board): kéo thả thẻ theo các cột trạng thái
 * - Danh sách (List View): cấu trúc phân cấp cây Hạng mục lớn -> Công việc -> Công việc con
 */
export default function ProjectBoardPage() {
  const { projectId, project, canTransitionIssue, canManageSprint, isAdmin, openItemDetail, refreshKey, bumpRefresh } =
    useProjectContext();

  const isBusiness = isBusinessProject(project);

  const [boardId, setBoardId] = useState(null);
  const [boardsLoading, setBoardsLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [pickedStatusIds, setPickedStatusIds] = useState(() => new Set());
  const [sortPriority, setSortPriority] = useState(false);
  // Liên kết sâu từ tab Tổng quan: ?filter=overdue | dueSoon (chỉ thu hẹp hiển thị).
  const [searchParams, setSearchParams] = useSearchParams();
  const dueFilter = DUE_FILTERS[searchParams.get('filter')] ? searchParams.get('filter') : null;
  const clearDueFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('filter');
    setSearchParams(next, { replace: true });
  };
  const [completeOpen, setCompleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef(null);
  const [futureSprints, setFutureSprints] = useState([]);

  // Lưu chế độ hiển thị (board / list) vào localStorage
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('board_view_mode') || 'board';
    } catch {
      return 'board';
    }
  });

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('board_view_mode', mode);
    } catch {
      // localStorage không khả dụng: bỏ qua
    }
  };

  useEffect(() => {
    if (!typeMenuOpen) return undefined;
    const onDoc = (e) => {
      if (typeMenuRef.current && !typeMenuRef.current.contains(e.target)) setTypeMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setTypeMenuOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [typeMenuOpen]);

  // Dự án hiện chỉ có một bảng (do seed tự động khi tạo dự án).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setBoardsLoading(true);
        const res = await boardApi.listByProject(projectId);
        const boards = res?.data || [];
        if (!cancelled) setBoardId(boards[0]?.id ?? null);
      } catch (err) {
        console.warn('Không tải được danh sách bảng:', err);
      } finally {
        if (!cancelled) setBoardsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  const board = useBoardData(projectId, boardId);
  const { data, columns, loading, error, reload, forbiddenColumnIds, setData } = board;

  // Keo cong viec cha (Epic / Story) vao Hoan thanh khi con viec truc thuoc chua xong:
  // server tu choi -> hoi nguoi dung co dong dong loat khong, roi gui lai kem resolveAllSubtasks.
  const [resolvePrompt, setResolvePrompt] = useState(null); // { item, column, descendants }
  const [resolving, setResolving] = useState(false);

  const openResolveSubtasks = async (item, column) => {
    try {
      const res = await workItemApi.getById(item.id);
      const detail = res?.data || {};
      const list = detail.descendants?.length ? detail.descendants : detail.subtasks || [];
      setResolvePrompt({ item: { ...item, hierarchyLevel: detail.hierarchyLevel ?? item.hierarchyLevel }, column, descendants: list });
    } catch (err) {
      console.warn('Không tải được công việc trực thuộc:', err);
    }
  };

  const confirmResolveSubtasks = async () => {
    if (!resolvePrompt) return;
    const { item, column } = resolvePrompt;
    setResolving(true);
    try {
      const res = await boardApi.moveCard(
        boardId,
        item.id,
        { targetColumnId: column.id, clientVersion: item.version, resolveAllSubtasks: true },
        { skipErrorToast: true }
      );
      toast.success(
        res?.data?.completionPending
          ? 'Đã gửi yêu cầu xác nhận hoàn thành. Việc trực thuộc sẽ được đóng khi Admin xác nhận.'
          : 'Đã hoàn thành công việc cùng các việc trực thuộc.',
        { duration: 5000 }
      );
      setResolvePrompt(null);
    } catch (err) {
      toast.error(err?.message || 'Không thể hoàn thành đồng loạt');
    } finally {
      setResolving(false);
      reload({ silent: true });
      bumpRefresh?.();
    }
  };

  // Đồng bộ lại khi công việc được tạo/sửa ở nơi khác (modal chi tiết, tạo nhanh...).
  useEffect(() => {
    if (boardId && refreshKey) reload({ silent: true });
  }, [refreshKey, boardId, reload]);

  const statuses = useMemo(
    () => [...(data?.columns || []).flatMap((c) => c.statuses || []), ...(data?.unmappedStatuses || [])],
    [data?.columns, data?.unmappedStatuses]
  );

  // Bỏ các id không còn trong bảng (đổi dự án, trạng thái đã bị xoá)
  const statusFilter = useMemo(
    () => new Set(statuses.filter((s) => pickedStatusIds.has(s.id)).map((s) => s.id)),
    [statuses, pickedStatusIds]
  );

  const filteredColumns = useMemo(
    () =>
      columns
        .filter((c) => statusFilter.size === 0 || (c.statuses || []).some((s) => statusFilter.has(s.id)))
        .map((c) => ({
          ...c,
          items: (sortPriority ? sortByPriority : (x) => x)(c.items.filter((i) => matches(i, q, typeFilter, statusFilter, dueFilter))),
        })),
    [columns, q, typeFilter, statusFilter, dueFilter, sortPriority]
  );

  const allFilteredCards = useMemo(
    () => (sortPriority ? sortByPriority : (x) => x)((data?.cards || []).filter((i) => matches(i, q, typeFilter, statusFilter, dueFilter))),
    [data?.cards, q, typeFilter, statusFilter, dueFilter, sortPriority]
  );

  // Nhóm các loại công việc theo Cấp bậc (Hierarchy Level):
  // Cấp 1 (Hạng mục lớn: Epic, CTF...), Cấp 0 (Tiêu chuẩn: Task, Story, Bug...), Cấp -1 (Công việc con: Subtask...)
  const groupedTypes = useMemo(() => {
    const types = project?.workItemTypes || [];
    const level1 = [];
    const level0 = [];
    const levelMinus1 = [];

    for (const t of types) {
      const code = String(t.code || t.name || '').toUpperCase().replace('-', '_');
      const item = {
        key: code,
        label: getTypeDisplayName(t.name || t.code, isBusiness),
        code: t.code,
        name: t.name,
        color: t.colorHex || '#3B82F6',
        hierarchyLevel: t.hierarchyLevel,
      };

      if (t.hierarchyLevel === 1) {
        level1.push(item);
      } else if (t.hierarchyLevel === -1 || t.isSubtask) {
        levelMinus1.push(item);
      } else {
        level0.push(item);
      }
    }

    // Sắp xếp trong nhóm: EPIC lên đầu nhóm 1, TASK lên đầu nhóm 0, SUBTASK lên đầu nhóm -1
    level1.sort((a, b) => (a.code === 'EPIC' ? -1 : b.code === 'EPIC' ? 1 : a.label.localeCompare(b.label)));
    level0.sort((a, b) => (a.code === 'TASK' ? -1 : b.code === 'TASK' ? 1 : a.label.localeCompare(b.label)));
    levelMinus1.sort((a, b) => (a.code === 'SUBTASK' ? -1 : b.code === 'SUBTASK' ? 1 : a.label.localeCompare(b.label)));

    return { level1, level0, levelMinus1 };
  }, [project?.workItemTypes]);


  /** InteractiveBoard trả về mảng cột đã cập nhật; ghi ngược vào `cards` phẳng. */
  const applyColumns = (nextColumns) => {
    setData((prev) => {
      if (!prev) return prev;
      // Giữ lại các thẻ đang bị bộ lọc ẩn
      const shown = nextColumns.flatMap((c) => c.items);
      const shownIds = new Set(shown.map((i) => i.id));
      return { ...prev, cards: [...prev.cards.filter((i) => !shownIds.has(i.id)), ...shown] };
    });
  };

  const openComplete = async () => {
    try {
      const res = await sprintApi.listByProject(projectId, { state: 'FUTURE' });
      setFutureSprints((res?.data || []).map((s) => ({ ...s, sprintId: s.id })));
    } catch {
      setFutureSprints([]);
    }
    setCompleteOpen(true);
  };

  if (boardsLoading || loading) {
    return (
      <div role="status" style={{ ...centered, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Spinner /> Đang tải bảng…
      </div>
    );
  }
  if (!boardId) return <div style={centered}>Dự án chưa có bảng công việc nào.</div>;
  if (error) {
    return (
      <div role="alert" style={{ ...centered, color: C.danger }}>
        Không tải được bảng.
        <button type="button" onClick={() => reload()} style={linkBtn}>Thử lại</button>
      </div>
    );
  }

  const hasFilter = Boolean(q || typeFilter !== 'ALL' || statusFilter.size || dueFilter);

  const isScrum = boardTypeOf(project, data) === 'SCRUM' || data?.boardType === 'SCRUM';
  const sprint = data?.activeSprint;

  const filterGroups = [
    { id: 'LEVEL_1', title: 'Cấp 3', hint: isBusiness ? 'Giai đoạn' : 'Hạng mục lớn', types: groupedTypes.level1 },
    { id: 'LEVEL_0', title: 'Cấp 2', hint: 'Tiêu chuẩn', types: groupedTypes.level0 },
    { id: 'LEVEL_-1', title: 'Cấp 1', hint: 'Công việc con', types: groupedTypes.levelMinus1 },
  ].filter((g) => g.types.length > 0);

  const activeFilterLabel = (() => {
    if (typeFilter === 'ALL') return 'Tất cả';
    const group = filterGroups.find((g) => g.id === typeFilter);
    if (group) return `${group.title} · ${group.hint}`;
    for (const g of filterGroups) {
      const t = g.types.find((x) => x.key === typeFilter);
      if (t) return t.label;
    }
    return 'Tất cả';
  })();

  const pickFilter = (value) => {
    setTypeFilter(value);
    setTypeMenuOpen(false);
  };

  const sprintLabel = 'giai đoạn';

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '8px 24px 32px 24px', color: C.text }}>
      <style>{`
        .bd-in{height:32px;width:100%;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text};box-sizing:border-box}
        .bd-btn{height:32px;padding:0 12px;border:1px solid #DCDCE1;border-radius:6px;background:#FFFFFF;color:${C.text};font:500 13px Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap}
        .bd-btn:hover{background:#F4F4F7}
        .bd-btn.p{background:${C.accent};border-color:${C.accent};color:#FFFFFF}.bd-btn.p:hover{background:#1D4ED8}
        .bd-btn:disabled{opacity:.55;cursor:not-allowed}
        .bd-seg{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .bd-seg[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .bd-mi{width:100%;height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;font:13px Inter,system-ui,sans-serif;color:${C.text};text-align:left;cursor:pointer;display:flex;align-items:center;gap:8px}
        .bd-mi:hover{background:#F4F4F7}.bd-mi[aria-checked="true"]{background:#F4F5FB;font-weight:500}
        .bd-gh{padding:8px 10px 2px;font-size:12px;color:${C.muted}}
        .bd-in:focus-visible,.bd-btn:focus-visible,.bd-seg:focus-visible,.bd-mi:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .bd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
      `}</style>

      {/* ─── Thanh giai đoạn (chỉ với bảng Scrum) ─── */}
      {isScrum && (
        sprint ? (
          <div style={sprintBar}>
            <span title={sprint.name} style={{ fontSize: 14, fontWeight: 600, minWidth: 0, maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sprint.name}</span>
            <SprintStateBadge state={sprint.state} />
            {sprint.goal && (
              <span style={{ fontSize: 12, color: C.muted, minWidth: 0, flex: '0 1 380px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={sprint.goal}>
                {sprint.goal}
              </span>
            )}
            {sprint.daysRemaining != null && (
              <span style={{ fontSize: 12, whiteSpace: 'nowrap', color: sprint.isOverdue ? C.danger : C.muted }}>
                {sprint.daysRemaining >= 0 ? `Còn ${sprint.daysRemaining} ngày` : `Quá hạn ${-sprint.daysRemaining} ngày`}
              </span>
            )}
            {(canManageSprint || isAdmin) && (
              <button
                type="button"
                className={`bd-btn${data?.cards?.length && data.cards.every((c) => c.statusCategory === 'DONE') ? ' p' : ''}`}
                onClick={openComplete}
                disabled={busy}
                style={{ marginLeft: 'auto', flexShrink: 0 }}
              >
                Hoàn tất {sprintLabel}
              </button>
            )}
          </div>
        ) : (
          <div style={emptyHint}>
            Chưa có giai đoạn nào đang chạy. Sang tab <b style={{ fontWeight: 500 }}>Kho việc & Kế hoạch</b> để bắt đầu một giai đoạn.
          </div>
        )
      )}

      {/* ─── Bộ lọc và chế độ hiển thị ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <label style={{ position: 'relative', width: 220, maxWidth: '100%' }}>
          <span className="bd-sr">Tìm trên bảng</span>
          <Search size={13} aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9, color: C.muted }} />
          <input type="search" className="bd-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã hoặc tên…" />
        </label>

        {filterGroups.length > 0 && (
          <div ref={typeMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="bd-btn"
              aria-haspopup="menu"
              aria-expanded={typeMenuOpen}
              onClick={() => setTypeMenuOpen((v) => !v)}
              style={typeFilter !== 'ALL' ? { background: '#F4F5FB', borderColor: C.accent } : undefined}
            >
              <span style={{ color: C.muted, fontWeight: 400 }}>Loại:</span> {activeFilterLabel}
              <ChevronDown size={12} color={C.muted} aria-hidden="true" />
            </button>
            {typeMenuOpen && (
              <div
                role="menu"
                aria-label="Lọc theo loại công việc"
                style={{ position: 'absolute', left: 0, top: 36, zIndex: 30, width: 240, maxHeight: 360, overflowY: 'auto', background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4 }}
              >
                <button type="button" role="menuitemradio" aria-checked={typeFilter === 'ALL'} className="bd-mi" onClick={() => pickFilter('ALL')}>
                  Tất cả
                </button>
                {filterGroups.map((g) => (
                  <div key={g.id}>
                    <div className="bd-gh">{g.title} · {g.hint}</div>
                    <button type="button" role="menuitemradio" aria-checked={typeFilter === g.id} className="bd-mi" onClick={() => pickFilter(typeFilter === g.id ? 'ALL' : g.id)}>
                      Mọi loại {g.title}
                    </button>
                    {g.types.map((t) => (
                      <button key={t.key} type="button" role="menuitemradio" aria-checked={typeFilter === t.key} className="bd-mi" style={{ paddingLeft: 20 }} onClick={() => pickFilter(typeFilter === t.key ? 'ALL' : t.key)}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <StatusFilterMenu statuses={statuses} selected={statusFilter} onChange={setPickedStatusIds} />

        {dueFilter && (
          <button type="button" className="bd-btn" onClick={clearDueFilter} title="Bỏ bộ lọc">
            Đang lọc: {DUE_FILTERS[dueFilter]} <X size={12} aria-hidden="true" style={{ verticalAlign: -1 }} />
          </button>
        )}

        <button
          type="button"
          className="bd-btn"
          aria-pressed={sortPriority}
          onClick={() => setSortPriority((v) => !v)}
          style={sortPriority ? { background: '#F4F5FB', borderColor: C.accent } : undefined}
        >
          Sắp theo ưu tiên
        </button>

        {hasFilter && (
          <button
            type="button"
            className="bd-btn"
            style={{ border: 0, color: C.muted, fontWeight: 400 }}
            onClick={() => {
              setQ('');
              setTypeFilter('ALL');
              setPickedStatusIds(new Set());
            }}
          >
            <X size={12} aria-hidden="true" /> Xoá lọc
          </button>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <PendingCompletionsButton
            projectId={projectId}
            refreshKey={`${refreshKey || 0}-${data?.generatedAt || ''}`}
            isAdmin={isAdmin}
            onOpenItem={openItemDetail}
          />
          {data?.swimlaneStrategy && viewMode === 'board' && (
            <span style={{ fontSize: 12, color: C.muted }}>
              Phân làn: {swimlaneLabel(data.swimlaneStrategy, isBusiness)}
            </span>
          )}
          <div role="group" aria-label="Chế độ hiển thị" style={{ display: 'flex', gap: 2 }}>
            <button type="button" className="bd-seg" aria-pressed={viewMode === 'board'} onClick={() => handleViewModeChange('board')} title="Xem dạng bảng cột">
              Bảng
            </button>
            <button
              type="button"
              className="bd-seg"
              aria-pressed={viewMode === 'list'}
              onClick={() => handleViewModeChange('list')}
              title={isBusiness ? 'Danh sách phân cấp: Giai đoạn → Công việc → Việc con' : 'Danh sách phân cấp: Hạng mục lớn → Công việc → Việc con'}
            >
              Danh sách
            </button>
          </div>
        </div>
      </div>

      {/* ─── Nội Dung: Render theo Chế độ Bảng hoặc Danh sách ─── */}
      {viewMode === 'board' ? (
        <InteractiveBoard
          boardId={boardId}
          columns={filteredColumns}
          swimlanes={data?.swimlanes || []}
          unmappedStatuses={data?.unmappedStatuses || []}
          canTransition={canTransitionIssue || isAdmin}
          isAdmin={isAdmin}
          forbiddenColumnIds={forbiddenColumnIds}
          onSelectItem={openItemDetail}
          onApplyColumns={applyColumns}
          onReload={reload}
          onResolveSubtasks={openResolveSubtasks}
        />
      ) : (
        <BoardListView
          cards={allFilteredCards}
          columns={columns}
          canTransition={canTransitionIssue || isAdmin}
          onSelectItem={openItemDetail}
          onReload={reload}
          projectId={projectId}
          isBusiness={isBusiness}
        />
      )}

      <ResolveSubtasksModal
        isOpen={Boolean(resolvePrompt)}
        parentCode={resolvePrompt?.item?.code}
        parentHierarchyLevel={resolvePrompt?.item?.hierarchyLevel}
        subtasks={resolvePrompt?.descendants || []}
        loading={resolving}
        onConfirm={confirmResolveSubtasks}
        onCancel={() => setResolvePrompt(null)}
      />

      <CompleteSprintModal
        isOpen={completeOpen}
        sprint={sprint ? { ...sprint, sprintId: sprint.id, itemCount: sprint.totalItems, doneCount: sprint.doneItems } : null}
        futureSprints={futureSprints}
        loading={busy}
        onClose={() => setCompleteOpen(false)}
        onConfirm={async (payload) => {
          try {
            setBusy(true);
            await sprintApi.close(sprint.id, payload);
            setCompleteOpen(false);
            toast.success('Đã hoàn tất giai đoạn');
            await reload({ silent: true });
            bumpRefresh?.();
          } catch (err) {
            console.warn('Không đóng được giai đoạn:', err);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function matches(item, q, typeFilter, statusIds, dueFilter) {
  if (statusIds.size && !statusIds.has(item.statusId)) return false;
  if (dueFilter === 'overdue' && !isOverdue(item)) return false;
  if (dueFilter === 'dueSoon' && !isDueSoon(item)) return false;
  if (typeFilter !== 'ALL') {
    if (typeFilter === 'LEVEL_1') {
      const isLevel1 = item.hierarchyLevel === 1 || item.typeCode === 'EPIC' || item.typeCode === 'CTF' || item.typeName?.toLowerCase()?.includes('hạng mục');
      if (!isLevel1) return false;
    } else if (typeFilter === 'LEVEL_0') {
      const isLevel0 = item.hierarchyLevel === 0 || (!item.isSubtask && item.hierarchyLevel !== 1 && item.hierarchyLevel !== -1);
      if (!isLevel0) return false;
    } else if (typeFilter === 'LEVEL_-1') {
      const isLevelSub = Boolean(item.isSubtask || item.hierarchyLevel === -1 || item.hierarchyLevel === 3);
      if (!isLevelSub) return false;
    } else {
      const code = String(item.typeCode || item.typeName || '').toUpperCase().replace('-', '_');
      if (code !== typeFilter && code.replace('_', '') !== typeFilter) return false;
    }
  }
  if (q) {
    const n = q.trim().toLowerCase();
    if (!(item.code || '').toLowerCase().includes(n) && !(item.summary || '').toLowerCase().includes(n)) {
      return false;
    }
  }
  return true;
}

const DUE_FILTERS = { overdue: 'Quá hạn', dueSoon: 'Sắp đến hạn' };
const centered = { padding: '32px 24px', color: C.muted, fontSize: 13 };
const linkBtn = { marginLeft: 8, border: 0, background: 'transparent', color: C.accent, cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' };
const sprintBar = {
  display: 'flex', alignItems: 'center', gap: 12, background: '#F4F5FB',
  padding: '8px 14px', minHeight: 44, borderRadius: 8, border: `1px solid ${C.border}`, marginBottom: 12,
};
const emptyHint = {
  padding: '10px 14px', borderRadius: 8, border: `1px solid ${C.border}`, color: C.muted, fontSize: 13, marginBottom: 12,
};

function swimlaneLabel(strategy, isBusiness) {
  switch (strategy) {
    case 'BY_EPIC': return isBusiness ? 'Theo Giai đoạn' : 'Theo Hạng mục lớn';
    case 'BY_ASSIGNEE': return 'Theo Người thực hiện';
    case 'BY_PRIORITY': return 'Theo Mức độ ưu tiên';
    case 'NONE': return 'Không phân làn';
    default: return strategy;
  }
}
