import { useState, useEffect, useMemo } from 'react';
import { useOutletContext, useNavigate, useParams } from 'react-router-dom';
import { wsPath } from '../utils/workspacePath.js';
import { Search, RefreshCw, MoreHorizontal, Link2, Trash2, Plus, LayoutGrid, List, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectApi, progressApi } from '../api.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getAvatarColor } from '../utils/avatarColor.js';
import CreateProjectModal from '../components/project/CreateProjectModal.jsx';
import DeleteProjectModal from '../components/project/DeleteProjectModal.jsx';
import { C } from '../components/ui/tokens.js';
import { PrimaryButton, SecondaryButton, Spinner } from '../components/ui/kit.jsx';
import ProjectProgressStrip from '../components/progress/ProjectProgressStrip.jsx';
import { healthToken } from '../utils/progress.js';

const TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'SCRUM', label: 'Theo giai đoạn' },
  { id: 'KANBAN', label: 'Bảng công việc liên tục' },
];

const SORTS = [
  { id: 'NEWEST', label: 'Mới nhất' },
  { id: 'NAME', label: 'Tên A–Z' },
  { id: 'DUE', label: 'Hạn gần nhất' },
  { id: 'ATTENTION', label: 'Cần chú ý trước' },
];

// Tiến độ của cả trang lấy bằng MỘT request lô (tối đa MAX_BRIEFS dự án)
const MAX_BRIEFS = 50;
const HEALTH_FILTERS = [
  { id: 'ALL', label: 'Mọi tình trạng' },
  { id: 'OFF_TRACK', label: 'Chậm tiến độ' },
  { id: 'AT_RISK', label: 'Có rủi ro' },
  { id: 'ON_TRACK', label: 'Đúng tiến độ' },
  { id: 'COMPLETED', label: 'Đã hoàn thành' },
];

const ROLE_LABEL = { ADMINISTRATOR: 'Quản trị dự án', MEMBER: 'Thành viên', VIEWER: 'Người xem' };
const typeLabel = (t) => (t === 'SOFTWARE_SCRUM' ? 'Theo giai đoạn' : 'Bảng công việc liên tục');
const typeDot = (t) => (t === 'SOFTWARE_SCRUM' ? C.accent : C.ok);
const DAY = 86400000;
const VIEW_KEY = 'project_list_view';

const fmt = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const toDate = (s) => (s ? new Date(`${String(s).slice(0, 10)}T00:00:00`) : null);

/** Tiến độ thời gian của dự án: phần trăm đã trôi qua, nhãn trạng thái và mức khẩn. */
function timeline(project) {
  const start = toDate(project.startDate);
  const end = toDate(project.endDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const kanban = project.projectType !== 'SOFTWARE_SCRUM';

  if (!end) return { pct: 0, range: start ? `Từ ${fmt(start)}` : 'Chưa đặt thời gian', label: kanban ? 'Liên tục' : 'Chưa đặt hạn', tone: 'idle', due: null };
  const range = `${start ? fmt(start) : '…'} → ${fmt(end)}/${end.getFullYear()}`;
  const daysLeft = Math.round((end - now) / DAY);
  if (daysLeft < 0) return { pct: 100, range, label: `Quá hạn ${-daysLeft} ngày`, tone: 'late', due: end };
  if (start && start > now) return { pct: 0, range, label: `Bắt đầu sau ${Math.round((start - now) / DAY)} ngày`, tone: 'idle', due: end };
  const total = start ? Math.max(1, end - start) : null;
  const pct = total ? Math.min(100, Math.max(0, Math.round(((now - start) / total) * 100))) : 0;
  return { pct, range, label: daysLeft === 0 ? 'Đến hạn hôm nay' : `Còn ${daysLeft} ngày`, tone: daysLeft <= 14 ? 'soon' : 'ok', due: end };
}

const TONE_BAR = { ok: C.accent, soon: '#B45309', late: C.danger, idle: C.accent };
const TONE_TEXT = { ok: C.muted, soon: '#B45309', late: C.danger, idle: C.muted };

export default function ProjectListPage() {
  const { currentUser, canCreateProject = true, refreshProjects } = useOutletContext() || {};
  const { currentWorkspace } = useWorkspace();
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, SCRUM, KANBAN
  const [sort, setSort] = useState('NEWEST');
  const [view, setView] = useState(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [briefState, setBriefState] = useState({ key: '', map: {} });
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [activeMenuProjectId, setActiveMenuProjectId] = useState(null);

  const changeView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* không lưu được thì bỏ qua */
    }
  };

  // Đóng menu "···" khi bấm ra ngoài hoặc nhấn Esc
  useEffect(() => {
    if (!activeMenuProjectId) return undefined;
    const close = () => setActiveMenuProjectId(null);
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [activeMenuProjectId]);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const res = await projectApi.listAll({
        // Scope theo workspace đang xem. Không truyền thì backend sẽ trả về
        // project của TẤT CẢ workspace mà người dùng thuộc.
        workspaceId,
        search: searchTerm || undefined,
        isTemplate: false,
      });
      if (res && res.data) {
        setProjects(Array.isArray(res.data) ? res.data : res.data.content || []);
      }
    } catch (err) {
      console.warn('Projects not yet created or loading error:', err);
      setProjects([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  // Sau khi tạo / xoá dự án: nạp lại danh sách của trang này và cả sidebar (do WorkspaceLayout giữ)
  const syncProjects = () => {
    fetchProjects();
    refreshProjects?.();
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  const base = useMemo(() => projects.filter((p) => !p.isTemplate), [projects]);

  const stats = useMemo(() => {
    const tl = base.map(timeline);
    return {
      total: base.length,
      running: tl.filter((t) => t.tone === 'ok' || t.tone === 'soon').length,
      soon: tl.filter((t) => t.tone === 'soon').length,
      late: tl.filter((t) => t.tone === 'late').length,
    };
  }, [base]);

  // Tiến độ công việc của các dự án: tải riêng để danh sách hiện ngay
  const briefIdsKey = useMemo(() => base.map((p) => p.id).slice(0, MAX_BRIEFS).join(','), [base]);
  const briefs = briefState.map;
  const briefsLoading = briefIdsKey !== '' && briefState.key !== briefIdsKey;

  useEffect(() => {
    if (!briefIdsKey) return undefined;
    let cancelled = false;
    (async () => {
      const map = {};
      try {
        const res = await progressApi.getBriefs(briefIdsKey.split(','));
        for (const b of res?.data || []) map[b.projectId] = b;
      } catch (err) {
        console.warn('Không tải được tiến độ dự án:', err);
      }
      if (!cancelled) setBriefState({ key: briefIdsKey, map });
    })();
    return () => { cancelled = true; };
  }, [briefIdsKey]);

  const filteredProjects = useMemo(() => {
    const list = base.filter((proj) => {
      if (activeTab === 'SCRUM' && proj.projectType !== 'SOFTWARE_SCRUM') return false;
      if (activeTab === 'KANBAN' && proj.projectType !== 'SOFTWARE_KANBAN' && proj.projectType !== 'BUSINESS') return false;
      // Lọc theo tình trạng tiến độ (chạy phía client trên trang đã tải)
      if (healthFilter !== 'ALL' && briefs[proj.id]?.health !== healthFilter) return false;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        return (
          proj.name?.toLowerCase().includes(term) ||
          proj.key?.toLowerCase().includes(term) ||
          proj.description?.toLowerCase().includes(term)
        );
      }
      return true;
    });
    const sorted = [...list];
    if (sort === 'NAME') sorted.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'));
    else if (sort === 'DUE') sorted.sort((a, b) => (toDate(a.endDate)?.getTime() ?? Infinity) - (toDate(b.endDate)?.getTime() ?? Infinity));
    else if (sort === 'ATTENTION') {
      // Cần chú ý trước: Chậm tiến độ → Có rủi ro → còn lại
      const rank = (p) => (briefs[p.id] ? healthToken(briefs[p.id].health).rank : 9);
      sorted.sort((a, b) => rank(a) - rank(b));
    } else sorted.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return sorted;
  }, [base, activeTab, searchTerm, sort, healthFilter, briefs]);

  const open = (project) => navigate(wsPath(workspaceId, `/projects/${project.id}`));

  const renderMenu = (project, style) => {
    const isSysAdmin = currentUser?.roles?.includes('ADMIN') || currentUser?.roles?.includes('ROLE_ADMIN');
    // leadUserId / createdBy là Keycloak sub; currentUser.id là users.id của identity nên phải so với keycloakId
    const mySub = currentUser?.keycloakId;
    const canDeleteProject = isSysAdmin || (mySub && (project.leadUserId === mySub || project.createdBy === mySub));
    const menuOpen = activeMenuProjectId === project.id;
    return (
      <div style={{ position: 'relative', flexShrink: 0, ...style }}>
        <button
          type="button"
          className="pl-icon"
          aria-label={`Tùy chọn dự án ${project.name}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          style={menuOpen ? { background: '#F1F1F4' } : undefined}
          onClick={(e) => {
            e.stopPropagation();
            setActiveMenuProjectId(menuOpen ? null : project.id);
          }}
        >
          <MoreHorizontal size={16} />
        </button>
        {menuOpen && (
          <div role="menu" onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', right: 0, top: 36, zIndex: 20, width: 200, background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4 }}>
            <button type="button" role="menuitem" className="pl-mi" style={{ color: C.text }} onClick={() => { setActiveMenuProjectId(null); open(project); }}>
              <ExternalLink size={13} aria-hidden="true" /> Mở dự án
            </button>
            {canDeleteProject && (
              <button type="button" role="menuitem" className="pl-mi" onClick={() => { setActiveMenuProjectId(null); setProjectToDelete(project); }}>
                <Trash2 size={13} aria-hidden="true" /> Xóa dự án
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 32px 96px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: C.muted }}>{currentWorkspace?.name}</div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Dự án</h1>
          </div>
          <button
            type="button"
            className="pl-icon"
            aria-label="Sao chép liên kết"
            title="Sao chép liên kết"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success('Đã sao chép liên kết');
            }}
          >
            <Link2 size={16} />
          </button>
          <button type="button" className="pl-icon" aria-label="Làm mới" title="Làm mới" onClick={fetchProjects} disabled={loading}>
            <RefreshCw size={15} />
          </button>
          {canCreateProject && (
            <PrimaryButton onClick={() => setIsCreateModalOpen(true)}>
              <Plus size={14} aria-hidden="true" /> Tạo dự án
            </PrimaryButton>
          )}
        </header>

        {!loading && !loadError && base.length > 0 && (
          <section aria-label="Tổng quan" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Stat label="Tổng dự án" value={stats.total} />
            <Stat label="Đang diễn ra" value={stats.running} />
            <Stat label="Sắp đến hạn (14 ngày)" value={stats.soon} tone={stats.soon ? '#B45309' : undefined} />
            <Stat label="Quá hạn" value={stats.late} tone={stats.late ? C.danger : undefined} />
          </section>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div role="group" aria-label="Lọc theo loại dự án" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={activeTab === t.id} className="pl-chip" onClick={() => setActiveTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <span style={{ flex: 1 }} />
          <label style={{ position: 'relative', width: 240, maxWidth: '100%' }}>
            <span className="pl-sr">Tìm dự án</span>
            <Search size={13} color={C.muted} aria-hidden="true" style={{ position: 'absolute', left: 10, top: 10 }} />
            <input type="search" placeholder="Tìm theo tên hoặc mã…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-search" />
          </label>
          <select className="pl-select" aria-label="Lọc theo tình trạng tiến độ" value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)}>
            {HEALTH_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>{f.label}</option>
            ))}
          </select>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }}>
            Sắp xếp
            <select className="pl-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          <span role="group" aria-label="Kiểu hiển thị" className="pl-seg">
            <button type="button" aria-label="Dạng thẻ" aria-pressed={view === 'grid'} onClick={() => changeView('grid')}><LayoutGrid size={14} /></button>
            <button type="button" aria-label="Dạng danh sách" aria-pressed={view === 'list'} onClick={() => changeView('list')}><List size={14} /></button>
          </span>
        </div>

        {loading ? (
          <Line><Spinner /> Đang tải…</Line>
        ) : loadError ? (
          <Line danger>
            Không tải được danh sách dự án.
            <button type="button" className="pl-link" onClick={fetchProjects}>Thử lại</button>
          </Line>
        ) : filteredProjects.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
            <Line>{base.length === 0 ? 'Chưa có dự án nào.' : 'Không có dự án khớp bộ lọc.'}</Line>
            {base.length === 0 && canCreateProject && <SecondaryButton onClick={() => setIsCreateModalOpen(true)}>Tạo dự án đầu tiên</SecondaryButton>}
            {base.length === 0 && !canCreateProject && (
              <span style={{ fontSize: 12, color: C.muted }}>Bạn chưa được thêm vào dự án nào. Nhờ quản trị dự án mời bạn.</span>
            )}
          </div>
        ) : view === 'grid' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {filteredProjects.map((project) => {
              const tl = timeline(project);
              return (
                <article key={project.id} className="pl-card">
                  <button type="button" className="pl-card-main" onClick={() => open(project)}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', paddingRight: 36 }}>
                      <span className="pl-tile" style={{ background: getAvatarColor(project.key || project.name) }} aria-hidden="true">
                        {(project.key || project.name || '?').slice(0, 2).toUpperCase()}
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span className="pl-ell" style={{ fontSize: 14, fontWeight: 600 }} title={project.name}>{project.name}</span>
                        <span className="pl-ell" style={{ fontSize: 12, color: C.muted }} title={project.key}>{project.key}</span>
                      </span>
                    </span>
                    <span className="pl-desc">{project.description || 'Chưa có mô tả'}</span>
                    <span style={{ display: 'block', width: '100%', marginTop: -12 }}>
                      <ProjectProgressStrip brief={briefs[project.id]} loading={briefsLoading} />
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: C.muted, width: '100%' }}>
                      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: typeDot(project.projectType) }} />
                      <span style={{ flex: 1 }}>{typeLabel(project.projectType)}</span>
                      {project.myRole && <span>{ROLE_LABEL[project.myRole] || project.myRole}</span>}
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', borderTop: `1px solid ${C.divider}`, paddingTop: 12 }}>
                      <span className="pl-bar"><span style={{ width: `${tl.pct}%`, background: TONE_BAR[tl.tone] }} /></span>
                      <span style={{ display: 'flex', fontSize: 12, color: C.muted }}>
                        <span style={{ flex: 1 }} title="Thanh thể hiện thời gian đã trôi qua, không phải tiến độ công việc">Thời gian: {tl.range}</span>
                        <span style={{ color: TONE_TEXT[tl.tone] }}>{tl.label}</span>
                      </span>
                    </span>
                  </button>
                  {renderMenu(project, { position: 'absolute', top: 12, right: 12 })}
                </article>
              );
            })}
            {canCreateProject && (
              <button type="button" className="pl-add" onClick={() => setIsCreateModalOpen(true)}>
                <Plus size={20} aria-hidden="true" /> Tạo dự án mới
              </button>
            )}
          </div>
        ) : (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10 }}>
            {filteredProjects.map((project, idx) => {
              const tl = timeline(project);
              return (
                <div key={project.id} className="pl-row" style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                  <button type="button" className="pl-main" onClick={() => open(project)}>
                    <span className="pl-tile" style={{ background: getAvatarColor(project.key || project.name), width: 32, height: 32, fontSize: 12 }} aria-hidden="true">
                      {(project.key || project.name || '?').slice(0, 2).toUpperCase()}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="pl-ell" style={{ fontWeight: 500 }}>{project.name}</span>
                      <span className="pl-ell" style={{ fontSize: 12, color: C.muted }}>{project.key} · {project.description || 'Chưa có mô tả'}</span>
                    </span>
                    <span className="pl-type" style={{ width: 170 }}>
                      <span aria-hidden="true" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: typeDot(project.projectType), marginRight: 6 }} />
                      {typeLabel(project.projectType)}
                    </span>
                    <span className="pl-bar pl-listbar"><span style={{ width: `${tl.pct}%`, background: TONE_BAR[tl.tone] }} /></span>
                    <span className="pl-status" style={{ color: TONE_TEXT[tl.tone] }}>{tl.label}</span>
                  </button>
                  {renderMenu(project)}
                </div>
              );
            })}
          </div>
        )}
        {!loading && filteredProjects.length > 0 && <div style={{ fontSize: 12, color: C.muted }}>{filteredProjects.length} dự án</div>}
      </div>

      <CreateProjectModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onProjectCreated={syncProjects} />
      <DeleteProjectModal isOpen={!!projectToDelete} onClose={() => setProjectToDelete(null)} project={projectToDelete} onDeleted={syncProjects} />
      <style>{`
        .pl-icon{width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
        .pl-icon:hover{background:#F4F4F7}.pl-icon:disabled{opacity:.5;cursor:not-allowed}
        .pl-chip{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .pl-chip:hover{background:#F4F4F7}.pl-chip[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .pl-search{height:32px;width:100%;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text};box-sizing:border-box}
        .pl-select{height:32px;border:1px solid #DCDCE1;border-radius:6px;background:#FFFFFF;padding:0 8px;font:13px Inter,system-ui,sans-serif;color:${C.text}}
        .pl-seg{display:inline-flex;border:1px solid #DCDCE1;border-radius:6px;overflow:hidden}
        .pl-seg button{width:32px;height:30px;border:0;background:#FFFFFF;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
        .pl-seg button[aria-pressed="true"]{background:#F0F0F3;color:${C.text}}
        .pl-card{position:relative;border:1px solid ${C.border};border-radius:10px;background:#FFFFFF}
        .pl-card:hover{background:#FAFAFB;border-color:#DCDCE1}
        .pl-card-main{display:flex;flex-direction:column;align-items:flex-start;gap:12px;width:100%;padding:16px;border:0;background:transparent;border-radius:10px;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .pl-tile{width:36px;height:36px;border-radius:8px;color:#FFFFFF;font-size:13px;font-weight:600;letter-spacing:.02em;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
        .pl-desc{font-size:13px;color:${C.textSoft};line-height:1.45;min-height:38px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .pl-bar{display:block;height:4px;border-radius:2px;background:#ECECEF;overflow:hidden;width:100%}
        .pl-bar>span{display:block;height:100%;border-radius:2px}
        .pl-listbar{width:140px;flex-shrink:0}
        .pl-status{font-size:12px;width:120px;text-align:right;white-space:nowrap;flex-shrink:0}
        .pl-add{min-height:196px;border:1px dashed #DCDCE1;border-radius:10px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;cursor:pointer}
        .pl-add:hover{background:#FAFAFB;color:${C.text}}
        .pl-row{display:flex;align-items:center;padding-right:8px}
        .pl-main{flex:1;min-width:0;display:flex;align-items:center;gap:14px;min-height:56px;padding:8px 14px;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .pl-main:hover{background:#FAFAFB}
        .pl-ell{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .pl-type{font-size:12px;color:${C.muted};white-space:nowrap;flex-shrink:0}
        .pl-mi{width:100%;height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.danger};font:13px Inter,system-ui,sans-serif;display:flex;align-items:center;gap:8px;cursor:pointer}
        .pl-mi:hover{background:#F4F4F7}
        .pl-link{margin-left:8px;border:0;background:none;padding:0;color:${C.accent};font:inherit;cursor:pointer}
        .pl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
        .pl-icon:focus-visible,.pl-chip:focus-visible,.pl-main:focus-visible,.pl-card-main:focus-visible,.pl-add:focus-visible,.pl-mi:focus-visible,.pl-search:focus-visible,.pl-select:focus-visible,.pl-seg button:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        @media (max-width:760px){.pl-type,.pl-listbar{display:none}}
      `}</style>
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div style={{ flex: '1 1 160px', minWidth: 0, border: `1px solid ${C.border}`, borderRadius: 8, padding: '12px 14px' }}>
      <div style={{ fontSize: 12, color: C.muted }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', color: tone || C.text }}>{value}</div>
    </div>
  );
}

function Line({ danger, children }) {
  return (
    <div role={danger ? 'alert' : 'status'} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: danger ? C.danger : C.muted }}>
      {children}
    </div>
  );
}

