import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useOutletContext, useNavigate, useParams } from 'react-router-dom';
import { wsPath } from '../utils/workspacePath.js';
import {
  FolderKanban,
  Plus,
  Search,
  RefreshCw,
  Star,
  MoreHorizontal,
  Link2,
  SlidersHorizontal,
  Kanban,
  Zap,
  Layers,
  Sparkles,
  Bookmark,
  Users,
  Calendar,
  ChevronRight,
  Folder,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { projectApi, progressApi } from '../api.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import CreateProjectModal from '../components/project/CreateProjectModal.jsx';
import DeleteProjectModal from '../components/project/DeleteProjectModal.jsx';
import ProjectProgressStrip from '../components/progress/ProjectProgressStrip.jsx';
import { briefFooter, healthToken } from '../utils/progress.js';

const MAX_BRIEFS = 50;
const HEALTH_FILTERS = [
  { id: 'ALL', label: 'Mọi tình trạng' },
  { id: 'OFF_TRACK', label: 'Chậm tiến độ' },
  { id: 'AT_RISK', label: 'Có rủi ro' },
  { id: 'ON_TRACK', label: 'Đúng tiến độ' },
  { id: 'COMPLETED', label: 'Đã hoàn thành' },
];

export default function ProjectListPage() {
  const { currentUser, canCreateProject = true, isSystemAdmin = false } = useOutletContext() || {};
  const { currentWorkspace } = useWorkspace();
  const { workspaceId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, SCRUM, KANBAN, TEMPLATES
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isStarred, setIsStarred] = useState(false);
  // Tiến độ của cả trang lấy bằng MỘT request lô; tải riêng để danh sách hiện ngay
  const [briefState, setBriefState] = useState({ key: '', map: {} });
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [sortMode, setSortMode] = useState('DEFAULT'); // DEFAULT | ATTENTION

  // Delete project state
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [activeMenuProjectId, setActiveMenuProjectId] = useState(null);

  useEffect(() => {
    const handleDocumentClick = () => {
      setActiveMenuProjectId(null);
    };
    if (activeMenuProjectId) {
      document.addEventListener('click', handleDocumentClick);
    }
    return () => {
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [activeMenuProjectId]);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await projectApi.listAll({
        // Scope theo workspace đang xem. Không truyền thì backend sẽ trả về
        // project của TẤT CẢ workspace mà người dùng thuộc.
        workspaceId,
        search: searchTerm || undefined,
        isTemplate: false,
      });

      if (res && res.data) {
        setProjects(Array.isArray(res.data) ? res.data : (res.data.content || []));
      }
    } catch (err) {
      console.warn('Projects not yet created or loading error:', err);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [workspaceId]);

  const briefIdsKey = useMemo(
    () => projects.filter((p) => !p.isTemplate).map((p) => p.id).slice(0, MAX_BRIEFS).join(','),
    [projects]
  );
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

  const handleProjectCreated = (newProject) => {
    fetchProjects();
  };

  const filteredProjects = useMemo(() => {
    const list = projects.filter((proj) => {
      // Màn hình này chỉ hiển thị các dự án thực tế đang triển khai, loại trừ toàn bộ dự án mẫu (Template)
      if (proj.isTemplate) return false;

      // Type Tab Filter
      if (activeTab === 'SCRUM' && proj.projectType !== 'SOFTWARE_SCRUM') return false;
      if (activeTab === 'KANBAN' && proj.projectType !== 'SOFTWARE_KANBAN' && proj.projectType !== 'BUSINESS') return false;

      // Lọc theo tình trạng tiến độ (chạy phía client trên trang đã tải)
      if (healthFilter !== 'ALL' && briefs[proj.id]?.health !== healthFilter) return false;

      // Keyword Search Filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchName = proj.name?.toLowerCase().includes(term);
        const matchKey = proj.key?.toLowerCase().includes(term);
        const matchDesc = proj.description?.toLowerCase().includes(term);
        return matchName || matchKey || matchDesc;
      }
      return true;
    });
    if (sortMode === 'ATTENTION') {
      // Cần chú ý trước: Chậm tiến độ → Có rủi ro → còn lại
      const rank = (p) => (briefs[p.id] ? healthToken(briefs[p.id].health).rank : 9);
      return [...list].sort((a, b) => rank(a) - rank(b));
    }
    return list;
  }, [projects, activeTab, searchTerm, healthFilter, sortMode, briefs]);

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        overflow: 'hidden',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* ─── Top Header Breadcrumbs Bar ─── */}
      <div
        style={{
          height: 48,
          minHeight: 48,
          padding: '0 24px',
          borderBottom: '1px solid #F1F5F9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              backgroundColor: '#EFF6FF',
              color: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FolderKanban size={14} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
            {currentWorkspace ? (
              <>
                <span style={{ color: '#64748B', fontWeight: 500 }}>{currentWorkspace.name}</span>
                <span style={{ color: '#CBD5E1' }}>/</span>
                <span>Dự án</span>
              </>
            ) : (
              <span>Dự án</span>
            )}
          </div>
          <button
            onClick={() => setIsStarred(!isStarred)}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: isStarred ? '#EAB308' : '#94A3B8',
              padding: 2,
              display: 'flex',
              alignItems: 'center',
            }}
            title={isStarred ? 'Bỏ yêu thích' : 'Yêu thích'}
          >
            <Star size={15} fill={isStarred ? '#EAB308' : 'none'} />
          </button>
          <button
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94A3B8',
              padding: 2,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <MoreHorizontal size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success('Đã sao chép liên kết');
            }}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#64748B',
              padding: 6,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
            }}
            title="Sao chép liên kết"
          >
            <Link2 size={16} />
          </button>
        </div>
      </div>

      {/* ─── Subheader / Navigation Tabs & Actions Bar ─── */}
      <div
        style={{
          padding: '12px 24px 8px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        {/* Navigation Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {[
            { id: 'ALL', label: 'Tất cả dự án' },
            { id: 'SCRUM', label: 'Theo chu kỳ, giai đoạn' },
            { id: 'KANBAN', label: 'Bảng công việc liên tục' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: 13,
                  fontWeight: active ? 600 : 500,
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: active ? '#F1F5F9' : 'transparent',
                  color: active ? '#0F172A' : '#64748B',
                  transition: 'all 0.15s ease',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <select value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)} style={selectStyle} title="Lọc theo tình trạng">
            {HEALTH_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
          <select value={sortMode} onChange={(e) => setSortMode(e.target.value)} style={selectStyle} title="Sắp xếp">
            <option value="DEFAULT">Sắp xếp mặc định</option>
            <option value="ATTENTION">Cần chú ý trước</option>
          </select>
          {/* Search Box */}
          <div style={{ position: 'relative', width: 220 }}>
            <Search
              size={13}
              color="#94A3B8"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Tìm kiếm dự án..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '6px 10px 6px 28px',
                borderRadius: 6,
                border: '1px solid #E2E8F0',
                fontSize: 12,
                color: '#0F172A',
                outline: 'none',
                backgroundColor: '#FFFFFF',
              }}
            />
          </div>

          {canCreateProject && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              border: '1px solid #E2E8F0',
              padding: '6px 12px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
            }}
          >
            <Plus size={14} />
            <span>Tạo dự án mới</span>
          </button>
          )}

          <button
            onClick={fetchProjects}
            title="Làm mới"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              padding: '6px 8px',
              borderRadius: 6,
              color: '#64748B',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* ─── Projects Content List ─── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 24px 32px 24px' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
            Đang tải danh sách dự án...
          </div>
        ) : filteredProjects.length === 0 ? (
          <div
            style={{
              padding: '60px 24px',
              textAlign: 'center',
              backgroundColor: '#FAFAFA',
              borderRadius: 12,
              border: '1px dashed #CBD5E1',
              marginTop: 12,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: '#EFF6FF',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              <FolderKanban size={24} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0F172A', marginBottom: 6 }}>
              Chưa có dự án nào
            </h3>
            <p style={{ fontSize: 13, color: '#64748B', maxWidth: 420, margin: '0 auto 20px auto', lineHeight: 1.5 }}>
              Bắt đầu tạo dự án đầu tiên (Theo chu kỳ / Theo giai đoạn hoặc Bảng công việc liên tục) để tự động khởi tạo Quy trình làm việc, Bảng tiến độ và quản lý công việc.
            </p>
            {canCreateProject ? (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              style={{
                backgroundColor: '#2563EB',
                color: '#FFFFFF',
                border: 'none',
                padding: '8px 18px',
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)',
              }}
            >
              <Plus size={15} />
              <span>Tạo dự án mới ngay</span>
            </button>
            ) : (
              <p style={{ fontSize: 12, color: '#94A3B8' }}>Chỉ trưởng nhóm mới có thể tạo dự án. Hãy nhờ trưởng nhóm thêm bạn vào dự án.</p>
            )}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: 16,
              marginTop: 8,
            }}
          >
            {filteredProjects.map((project) => {
              const isScrum = project.projectType === 'SOFTWARE_SCRUM';
              const isSystemAdmin = currentUser?.roles?.includes('ADMIN') || currentUser?.roles?.includes('ROLE_ADMIN');
              // leadUserId / createdBy là Keycloak sub; currentUser.id là users.id của identity nên phải so với keycloakId
              const mySub = currentUser?.keycloakId;
              const canDeleteProject = isSystemAdmin || (mySub && (project.leadUserId === mySub || project.createdBy === mySub));

              return (
                <div
                  key={project.id}
                  onClick={() => navigate(wsPath(workspaceId, `/projects/${project.id}`))}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: 18,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: 150,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#93C5FD';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#E2E8F0';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div>
                    {/* Top Row: Key & Type Badge & Action Menu */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#2563EB',
                          backgroundColor: '#EFF6FF',
                          padding: '2px 8px',
                          borderRadius: 4,
                        }}
                      >
                        {project.key}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: isScrum ? '#7C3AED' : '#059669',
                            backgroundColor: isScrum ? '#F5F3FF' : '#ECFDF5',
                            padding: '2px 8px',
                            borderRadius: 12,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          {isScrum ? <Zap size={11} /> : <Kanban size={11} />}
                          <span>{isScrum ? 'Theo chu kỳ, giai đoạn' : 'Bảng công việc liên tục'}</span>
                        </span>

                        {canDeleteProject && (
                          <div style={{ position: 'relative' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuProjectId(activeMenuProjectId === project.id ? null : project.id);
                              }}
                              style={{
                                border: 'none',
                                background: activeMenuProjectId === project.id ? '#F1F5F9' : 'transparent',
                                cursor: 'pointer',
                                padding: 3,
                                borderRadius: 4,
                                color: activeMenuProjectId === project.id ? '#0F172A' : '#94A3B8',
                                display: 'flex',
                                alignItems: 'center',
                                transition: 'all 0.15s ease',
                              }}
                              title="Tùy chọn dự án"
                              onMouseEnter={(e) => {
                                e.currentTarget.style.color = '#0F172A';
                                e.currentTarget.style.backgroundColor = '#F1F5F9';
                              }}
                              onMouseLeave={(e) => {
                                if (activeMenuProjectId !== project.id) {
                                  e.currentTarget.style.color = '#94A3B8';
                                  e.currentTarget.style.backgroundColor = 'transparent';
                                }
                              }}
                            >
                              <MoreHorizontal size={14} />
                            </button>

                            {activeMenuProjectId === project.id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  position: 'absolute',
                                  top: '100%',
                                  right: 0,
                                  marginTop: 4,
                                  backgroundColor: '#FFFFFF',
                                  borderRadius: 8,
                                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)',
                                  border: '1px solid #E2E8F0',
                                  minWidth: 180,
                                  zIndex: 30,
                                  overflow: 'hidden',
                                  padding: '4px',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuProjectId(null);
                                    setProjectToDelete(project);
                                  }}
                                  style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    borderRadius: 6,
                                    border: 'none',
                                    backgroundColor: 'transparent',
                                    color: '#EF4444',
                                    fontSize: 12,
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    textAlign: 'left',
                                    transition: 'all 0.15s ease',
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#FEF2F2';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = 'transparent';
                                  }}
                                >
                                  <Trash2 size={13} color="#EF4444" />
                                  <span>Xóa dự án (Thùng rác)</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Project Name */}
                    <h4 style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', margin: '0 0 6px 0', lineHeight: 1.3 }}>
                      {project.name}
                    </h4>

                    {/* Description */}
                    <p
                      style={{
                        fontSize: 12,
                        color: '#64748B',
                        margin: 0,
                        lineHeight: 1.4,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {project.description || 'Không có mô tả cho dự án này.'}
                    </p>

                    <ProjectProgressStrip brief={briefs[project.id]} loading={briefsLoading} />
                  </div>

                  {/* Bottom Row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderTop: '1px solid #F1F5F9',
                      paddingTop: 12,
                      marginTop: 12,
                      fontSize: 11,
                      color: '#94A3B8',
                    }}
                  >
                    <span style={{ color: briefs[project.id]?.overdue > 0 ? '#DC2626' : '#94A3B8' }}>
                      {briefFooter(briefs[project.id]) || `Mã: ${project.id?.substring(0, 8)}...`}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#2563EB', fontWeight: 600 }}>
                      <span>Mở dự án</span>
                      <ChevronRight size={12} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      <CreateProjectModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onProjectCreated={handleProjectCreated} />

      {/* Delete Project Modal */}
      <DeleteProjectModal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        project={projectToDelete}
        onDeleted={() => {
          fetchProjects();
        }}
      />
    </div>
  );
}

const selectStyle = {
  padding: '6px 8px',
  borderRadius: 6,
  border: '1px solid #E2E8F0',
  fontSize: 12,
  color: '#0F172A',
  backgroundColor: '#FFFFFF',
  outline: 'none',
};
