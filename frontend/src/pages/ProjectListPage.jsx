import { useState, useEffect, useMemo } from 'react';
import { useOutletContext, useNavigate, useParams } from 'react-router-dom';
import { wsPath } from '../utils/workspacePath.js';
import { Search, RefreshCw, MoreHorizontal, Link2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectApi } from '../api.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import CreateProjectModal from '../components/project/CreateProjectModal.jsx';
import DeleteProjectModal from '../components/project/DeleteProjectModal.jsx';
import { C } from '../components/ui/tokens.js';
import { PrimaryButton, SecondaryButton, Spinner } from '../components/ui/kit.jsx';

const TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'SCRUM', label: 'Theo chu kỳ, giai đoạn' },
  { id: 'KANBAN', label: 'Bảng công việc liên tục' },
];

const typeLabel = (t) => (t === 'SOFTWARE_SCRUM' ? 'Theo chu kỳ, giai đoạn' : 'Bảng công việc liên tục');

export default function ProjectListPage() {
  const { currentUser, canCreateProject = true } = useOutletContext() || {};
  const { currentWorkspace } = useWorkspace();
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, SCRUM, KANBAN
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const [projectToDelete, setProjectToDelete] = useState(null);
  const [activeMenuProjectId, setActiveMenuProjectId] = useState(null);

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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  const filteredProjects = useMemo(() => {
    return projects.filter((proj) => {
      // Màn hình này chỉ hiển thị các dự án đang triển khai, loại trừ dự án mẫu (Template)
      if (proj.isTemplate) return false;
      if (activeTab === 'SCRUM' && proj.projectType !== 'SOFTWARE_SCRUM') return false;
      if (activeTab === 'KANBAN' && proj.projectType !== 'SOFTWARE_KANBAN' && proj.projectType !== 'BUSINESS') return false;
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
  }, [projects, activeTab, searchTerm]);

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 880, margin: '0 auto', padding: '32px 24px 96px', display: 'flex', flexDirection: 'column', gap: 20 }}>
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
          {canCreateProject && <PrimaryButton onClick={() => setIsCreateModalOpen(true)}>Tạo dự án</PrimaryButton>}
        </header>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div role="group" aria-label="Lọc theo loại dự án" style={{ display: 'flex', gap: 4, flex: 1, flexWrap: 'wrap' }}>
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={activeTab === t.id} className="pl-chip" onClick={() => setActiveTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <label style={{ position: 'relative', width: 240, maxWidth: '100%' }}>
            <span className="pl-sr">Tìm dự án</span>
            <Search size={13} color={C.muted} aria-hidden="true" style={{ position: 'absolute', left: 10, top: 10 }} />
            <input
              type="search"
              placeholder="Tìm theo tên hoặc mã…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-search"
            />
          </label>
        </div>

        {loading ? (
          <Line>
            <Spinner /> Đang tải…
          </Line>
        ) : loadError ? (
          <Line danger>
            Không tải được danh sách dự án.
            <button type="button" className="pl-link" onClick={fetchProjects}>
              Thử lại
            </button>
          </Line>
        ) : filteredProjects.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
            <Line>{projects.length === 0 ? 'Chưa có dự án nào.' : 'Không có dự án khớp bộ lọc.'}</Line>
            {projects.length === 0 && canCreateProject && (
              <SecondaryButton onClick={() => setIsCreateModalOpen(true)}>Tạo dự án đầu tiên</SecondaryButton>
            )}
            {projects.length === 0 && !canCreateProject && (
              <span style={{ fontSize: 12, color: C.muted }}>Bạn chưa được thêm vào dự án nào. Nhờ quản trị dự án mời bạn.</span>
            )}
          </div>
        ) : (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 8 }}>
            {filteredProjects.map((project, idx) => {
              const isSysAdmin = currentUser?.roles?.includes('ADMIN') || currentUser?.roles?.includes('ROLE_ADMIN');
              // leadUserId / createdBy là Keycloak sub; currentUser.id là users.id của identity nên phải so với keycloakId
              const mySub = currentUser?.keycloakId;
              const canDeleteProject = isSysAdmin || (mySub && (project.leadUserId === mySub || project.createdBy === mySub));
              const menuOpen = activeMenuProjectId === project.id;
              return (
                <div key={project.id} className="pl-row" style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                  <button type="button" className="pl-main" onClick={() => navigate(wsPath(workspaceId, `/projects/${project.id}`))}>
                    <span title={project.key} style={{ width: 96, flexShrink: 0, fontSize: 12, color: C.muted, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.key}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="pl-ell" style={{ fontWeight: 500 }}>{project.name}</span>
                      <span className="pl-ell" style={{ fontSize: 12, color: C.muted }}>{project.description || 'Chưa có mô tả'}</span>
                    </span>
                    <span className="pl-type">{typeLabel(project.projectType)}</span>
                  </button>
                  {canDeleteProject ? (
                    <div style={{ position: 'relative', flexShrink: 0 }}>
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
                        <div
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                          style={{ position: 'absolute', right: 0, top: 36, zIndex: 20, width: 200, background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4 }}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            className="pl-mi"
                            onClick={() => {
                              setActiveMenuProjectId(null);
                              setProjectToDelete(project);
                            }}
                          >
                            <Trash2 size={13} aria-hidden="true" /> Xóa dự án
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <span style={{ width: 32, flexShrink: 0 }} />
                  )}
                </div>
              );
            })}
          </div>
        )}
        {!loading && filteredProjects.length > 0 && <div style={{ fontSize: 12, color: C.muted }}>{filteredProjects.length} dự án</div>}
      </div>

      <CreateProjectModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onProjectCreated={fetchProjects} />
      <DeleteProjectModal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        project={projectToDelete}
        onDeleted={fetchProjects}
      />
      <style>{`
        .pl-icon{width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
        .pl-icon:hover{background:#F4F4F7}.pl-icon:disabled{opacity:.5;cursor:not-allowed}
        .pl-chip{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .pl-chip:hover{background:#F4F4F7}.pl-chip[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .pl-search{height:32px;width:100%;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text};box-sizing:border-box}
        .pl-row{display:flex;align-items:center;padding-right:8px}
        .pl-main{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .pl-main:hover{background:#F4F4F7}
        .pl-ell{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .pl-type{font-size:12px;color:${C.muted};white-space:nowrap}
        .pl-mi{width:100%;height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.danger};font:13px Inter,system-ui,sans-serif;display:flex;align-items:center;gap:8px;cursor:pointer}
        .pl-mi:hover{background:${C.dangerBg}}
        .pl-link{margin-left:8px;border:0;background:none;padding:0;color:${C.accent};font:inherit;cursor:pointer}
        .pl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
        .pl-icon:focus-visible,.pl-chip:focus-visible,.pl-main:focus-visible,.pl-mi:focus-visible,.pl-search:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        @media (max-width:640px){.pl-type{display:none}}
      `}</style>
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
