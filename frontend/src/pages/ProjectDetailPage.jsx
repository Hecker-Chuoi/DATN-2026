import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation, useOutletContext, useSearchParams, NavLink, Outlet } from 'react-router-dom';
import { MoreHorizontal, Link2, Trash2, ArrowLeft, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectApi, projectChatApi, sprintApi, getUserKeycloakId } from '../api.js';
import { subscribeProjectChat } from '../realtime/workItemSocket.js';
import { useProjectPermission } from '../hooks/useProjectPermission.js';
import { ProjectProvider } from '../context/ProjectContext.jsx';
import { useAiPanel } from '../context/AiChatContext.jsx';
import { isScrumProject } from '../utils/projectType.js';
import { wsPath } from '../utils/workspacePath.js';
import CreateWorkItemModal from '../components/items/CreateWorkItemModal.jsx';
import WorkItemDetailModal from '../components/items/WorkItemDetailModal.jsx';
import DeleteProjectModal from '../components/project/DeleteProjectModal.jsx';
import AccessDenied from '../components/common/AccessDenied.jsx';
import ProjectMuteButton from '../notifications/ProjectMuteButton.jsx';
import { C } from '../components/ui/tokens.js';
import { PrimaryButton, Spinner } from '../components/ui/kit.jsx';

/**
 * @param {{ adminTemplate?: boolean }} props adminTemplate: màn soạn mẫu trong cổng quản trị (/admin/templates/:projectId),
 *   chỉ giữ tab Kho việc và Cấu hình, có nút quay lại danh sách mẫu, không có tắt tiếng / xóa dự án.
 */
export default function ProjectDetailPage({ adminTemplate = false }) {
  const { projectId, workspaceId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null); // 403 / 404 từ GET /projects/{id}
  const [members, setMembers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [chatUnread, setChatUnread] = useState(0); // số tin chưa đọc của phòng trao đổi (hiện ở tab "Trao đổi")
  const location = useLocation();
  const onChatTabRef = useRef(false);
  useEffect(() => {
    onChatTabRef.current = /\/chat\/?$/.test(location.pathname);
  }, [location.pathname]);

  // Work Item Modals State
  const [isCreateItemModalOpen, setIsCreateItemModalOpen] = useState(false);
  const [createPrefill, setCreatePrefill] = useState(null);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [reloadTick, setReloadTick] = useState(0); // đổi key để nạp lại đúng tab đang xem

  // Link từ thông báo: ?item={id}[&comment={id}] mở sẵn chi tiết công việc (và cuộn tới bình luận)
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedItemId = searchParams.get('item');
  const linkedCommentId = searchParams.get('comment');
  const modalItemId = linkedItemId || selectedItemId;
  const modalOpen = Boolean(linkedItemId) || isDetailModalOpen;

  const outletContext = useOutletContext() || {};
  const currentUser = outletContext.currentUser;

  // Project Action Menu & Delete Modal State
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const actionMenuRef = useRef(null);

  const { isAdmin, canCreateIssue, canTransitionIssue, canManageSprint, permissions, forbidden, notFound } = useProjectPermission(projectId);

  const isSystemAdmin = currentUser?.roles?.includes('ADMIN') || currentUser?.roles?.includes('ROLE_ADMIN');
  // leadUserId / createdBy là Keycloak sub; currentUser (từ /users/me) mang users.id riêng kèm keycloakId
  const isProjectLead = !!(currentUser?.keycloakId && project?.leadUserId === currentUser.keycloakId);
  const isProjectCreator = !!(currentUser?.keycloakId && project?.createdBy === currentUser.keycloakId);
  const canDelete = isAdmin || isSystemAdmin || isProjectLead || isProjectCreator;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target)) {
        setIsActionMenuOpen(false);
      }
    };
    if (isActionMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isActionMenuOpen]);

  const fetchProject = async (isBackground = false) => {
    try {
      if (!isBackground) setLoading(true);
      const [projRes, membersRes, sprintRes] = await Promise.all([
        projectApi.getById(projectId, { skipErrorToast: true }),
        projectApi.getMembers(projectId, { skipErrorToast: true }).catch(() => null),
        sprintApi.listByProject(projectId, undefined, { skipErrorToast: true }).catch(() => null),
      ]);
      if (projRes && projRes.data) {
        setProject(projRes.data);
      }
      if (membersRes && membersRes.data) {
        setMembers(membersRes.data);
      }
      if (sprintRes && sprintRes.data) {
        setSprints(sprintRes.data);
      }
    } catch (err) {
      if (err?.status === 403 || err?.status === 404) {
        setErrorStatus(err.status);
      } else {
        toast.error(err?.message || 'Không tải được thông tin dự án');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchProject();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // Tin chưa đọc của phòng trao đổi: nạp khi vào dự án, cập nhật khi có người khác nhắn (trừ lúc đang mở phòng đó)
  const chatEnabled = Boolean(project) && !adminTemplate && !project.isTemplate;
  useEffect(() => {
    if (!chatEnabled) return undefined;
    let cancelled = false;
    let timer = null;
    const refresh = async () => {
      try {
        const res = await projectChatApi.unread(projectId);
        if (!cancelled) setChatUnread(Number(res?.data?.unread) || 0);
      } catch {
        // không có quyền hoặc mất mạng: bỏ qua, không làm phiền
      }
    };
    refresh();
    const myId = getUserKeycloakId();
    const off = subscribeProjectChat(projectId, {
      onSignal: (sig) => {
        if (sig?.kind !== 'CHAT' || onChatTabRef.current) return;
        if (sig.actorId && myId && String(sig.actorId).toLowerCase() === String(myId).toLowerCase()) return;
        clearTimeout(timer);
        timer = setTimeout(refresh, 300);
      },
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      off();
    };
  }, [chatEnabled, projectId]);

  // Danh sách thành viên chỉ nạp một lần khi vào dự án nên dễ cũ (có người vừa chấp nhận lời mời / đổi vai trò):
  // nạp lại mỗi khi mở chi tiết hoặc tạo công việc để ô "Người thực hiện" luôn đủ người.
  const refreshMembers = async () => {
    try {
      const res = await projectApi.getMembers(projectId, { skipErrorToast: true });
      if (Array.isArray(res?.data)) setMembers(res.data);
    } catch {
      // giữ danh sách cũ
    }
  };

  const handleOpenDetailModal = (itemId) => {
    refreshMembers();
    setSelectedItemId(itemId);
    setIsDetailModalOpen(true);
  };

  // Trợ lý AI: cho phép mở modal từ mã (AUTH-12) và biết công việc đang mở để hiểu "việc này"
  const aiPanel = useAiPanel();
  useEffect(() => {
    if (!aiPanel) return undefined;
    return aiPanel.registerItemOpener(handleOpenDetailModal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiPanel]);
  useEffect(() => {
    if (!aiPanel) return undefined;
    aiPanel.setWorkItemId(isDetailModalOpen ? selectedItemId : null);
    return () => aiPanel.setWorkItemId(null);
  }, [aiPanel, isDetailModalOpen, selectedItemId]);

  // Trợ lý AI vừa ghi dữ liệu (tạo kế hoạch, đổi trạng thái…) → tải lại dự án, giai đoạn và bảng
  const aiDataVersion = aiPanel?.dataVersion ?? 0;
  const seenAiDataVersion = useRef(aiDataVersion);
  useEffect(() => {
    if (aiDataVersion === seenAiDataVersion.current) return;
    seenAiDataVersion.current = aiDataVersion;
    fetchProject(true);
    setBoardRefreshKey((prev) => prev + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiDataVersion]);

  const handleOpenCreateItem = (prefill) => {
    refreshMembers();
    setCreatePrefill(prefill || null);
    setIsCreateItemModalOpen(true);
  };

  const handleItemCreated = () => {
    setBoardRefreshKey((prev) => prev + 1);
  };

  const handleItemUpdated = () => {
    setBoardRefreshKey((prev) => prev + 1);
  };

  // State dung chung cap cho moi tab con qua ProjectContext.
  const projectContextValue = {
    projectId,
    project,
    members,
    sprints,
    reloadProject: fetchProject,
    refreshSidebarProjects: outletContext.refreshProjects,
    canDeleteProject: canDelete,
    requestDeleteProject: () => setIsDeleteModalOpen(true),
    permissions,
    isAdmin,
    canCreateIssue,
    canTransitionIssue,
    canManageSprint,
    refreshKey: boardRefreshKey,
    bumpRefresh: () => setBoardRefreshKey((prev) => prev + 1),
    openItemDetail: handleOpenDetailModal,
    openCreateItem: handleOpenCreateItem,
    chatUnread,
    setChatUnread,
  };

  // Người ngoài dự án / dự án không tồn tại: thay toàn bộ nội dung bằng trang lỗi (không render khung trang + toast)
  if (errorStatus === 404 || notFound) return <AccessDenied status={404} title="Không tìm thấy dự án" message="Dự án không tồn tại hoặc đã bị xóa." />;
  if (errorStatus === 403 || forbidden) return <AccessDenied status={403} />;

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        color: C.text,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        overflow: 'hidden',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <style>{`
        .pd-icon{width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
        .pd-icon:hover,.pd-icon[aria-expanded="true"]{background:#F1F1F4}
        .pd-tab{height:30px;padding:0 10px;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.muted};text-decoration:none;display:inline-flex;align-items:center;white-space:nowrap}
        .pd-tab:hover{background:#F4F4F7}
        .pd-tab.active{background:#F0F0F3;color:${C.text};font-weight:500}
        .pd-tab:focus-visible,.pd-icon:focus-visible,.pd-mi:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .pd-mi{width:100%;height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;font:13px Inter,system-ui,sans-serif;color:${C.text};display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer}
        .pd-mi:hover{background:#F4F4F7}.pd-mi.danger{color:${C.danger}}.pd-mi.danger:hover{background:${C.dangerBg}}
      `}</style>

      {/* ─── Tiêu đề dự án ─── */}
      <div style={{ minHeight: 48, padding: '8px 24px', borderBottom: `1px solid ${C.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 240px' }}>
          {adminTemplate && (
            <button type="button" className="pd-icon" aria-label="Quay lại danh sách mẫu" title="Quay lại danh sách mẫu" onClick={() => navigate('/admin')}>
              <ArrowLeft size={16} />
            </button>
          )}
          <h1 style={{ margin: 0, fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {project?.name || 'Chi tiết dự án'}
          </h1>
          {project?.key && <span style={{ fontSize: 12, color: C.muted }}>{project.key}</span>}
          {project?.isTemplate && (
            <span title="Dự án mẫu: dùng làm bản thiết kế, không thể kích hoạt giai đoạn" style={{ fontSize: 12, color: C.muted, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#D97706' }} /> Dự án mẫu
            </span>
          )}
          {project && !adminTemplate && <ProjectMuteButton projectId={projectId} projectName={project.name} />}
          {canDelete && !adminTemplate && (
            <div style={{ position: 'relative' }} ref={actionMenuRef}>
              <button
                type="button"
                className="pd-icon"
                aria-label="Tùy chọn dự án"
                aria-haspopup="menu"
                aria-expanded={isActionMenuOpen}
                onClick={() => setIsActionMenuOpen(!isActionMenuOpen)}
                onKeyDown={(e) => e.key === 'Escape' && setIsActionMenuOpen(false)}
              >
                <MoreHorizontal size={16} />
              </button>
              {isActionMenuOpen && (
                <div role="menu" style={{ position: 'absolute', top: 36, left: 0, zIndex: 50, width: 220, background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4 }}>
                  <button
                    type="button"
                    role="menuitem"
                    className="pd-mi danger"
                    onClick={() => {
                      setIsActionMenuOpen(false);
                      setIsDeleteModalOpen(true);
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Xóa dự án
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="pd-icon"
            aria-label="Tải lại"
            title="Tải lại dữ liệu"
            onClick={() => {
              fetchProject(true);
              setReloadTick((v) => v + 1);
            }}
          >
            <RefreshCw size={16} />
          </button>
          <button
            type="button"
            className="pd-icon"
            aria-label="Sao chép liên kết"
            title="Sao chép liên kết"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success('Đã sao chép liên kết');
            }}
          >
            <Link2 size={16} />
          </button>
          {(canCreateIssue || isAdmin) && (
            <PrimaryButton onClick={() => handleOpenCreateItem()}>Tạo công việc</PrimaryButton>
          )}
        </div>
      </div>

      {/* ─── Điều hướng tab: nested route để deep-link và nút Back hoạt động ─── */}
      <nav aria-label="Các mục của dự án" style={{ padding: '8px 24px', display: 'flex', alignItems: 'center', gap: 2, overflowX: 'auto' }}>
        {(adminTemplate ? [
          { to: 'backlog', label: 'Kho việc', visible: true },
          { to: 'workflow', label: 'Cấu hình', visible: true },
        ] : [
          { to: 'overview', label: 'Tổng quan', visible: true },
          { to: 'board', label: 'Bảng tiến độ', visible: true },
          { to: 'backlog', label: 'Kho việc & Kế hoạch', visible: isScrumProject(project) },
          // Phòng trao đổi realtime của dự án; dự án mẫu không có người dùng nên không cần
          { to: 'chat', label: 'Trao đổi', visible: !project?.isTemplate, badge: chatUnread },
          // "Báo cáo" gộp cả Đóng góp lẫn Tiến độ (2 tab bên trong ProjectReportsPage).
          { to: 'reports', label: 'Báo cáo', visible: true },
          { to: 'members', label: 'Thành viên & Vai trò', visible: true },
          { to: 'workflow', label: 'Cấu hình Dự án', visible: true },
          // Cài đặt chung của dự án (hiện có Tích hợp GitHub). Chỉ quản trị dự án: khớp PROJECT_ADMIN ở backend
          { to: 'settings', label: 'Cài đặt', visible: isAdmin },
        ])
          .filter((tab) => tab.visible)
          .map((tab) => (
            <NavLink key={tab.to} to={tab.to} className={({ isActive }) => `pd-tab${isActive ? ' active' : ''}`}>
              {tab.label}
              {tab.badge > 0 && (
                <span
                  title={`${tab.badge} tin chưa đọc`}
                  aria-label={`${tab.badge} tin chưa đọc`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 6, fontSize: 12, fontWeight: 600, color: C.accent }}
                >
                  <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.accent }} />
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </NavLink>
          ))}
      </nav>

      {/* ─── Body Content: cac tab con render qua <Outlet/> ─── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {(loading && !project) ? (
          <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '32px 24px', color: C.muted, fontSize: 13 }}>
            <Spinner /> Đang tải dự án…
          </div>
        ) : (
          <ProjectProvider value={projectContextValue}>
            <Outlet key={reloadTick} />
          </ProjectProvider>
        )}
      </div>


      {/* ─── Create Work Item Modal ─── */}
      <CreateWorkItemModal
        isOpen={isCreateItemModalOpen}
        onClose={() => {
          setIsCreateItemModalOpen(false);
          setCreatePrefill(null);
        }}
        defaultSprintId={createPrefill?.sprintId ?? null}
        defaultTypeId={createPrefill?.typeId ?? null}
        defaultParentId={createPrefill?.parentId ?? null}
        projectId={projectId}
        projectKey={project?.key}
        projectTypes={project?.workItemTypes || []}
        members={members}
        sprints={sprints}
        allowBacklog={isScrumProject(project)}
        defaultInBacklog={Boolean(project?.isTemplate)}
        onItemCreated={handleItemCreated}
      />

      {/* ─── Work Item Detail Modal (2 Columns Jira Spec) ─── */}
      <WorkItemDetailModal
        itemId={modalItemId}
        isOpen={modalOpen}
        focusCommentId={linkedItemId ? linkedCommentId : null}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedItemId(null);
          if (linkedItemId || linkedCommentId) {
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev);
              next.delete('item');
              next.delete('comment');
              return next;
            }, { replace: true });
          }
        }}
        onItemUpdated={handleItemUpdated}
        members={members}
        sprints={sprints}
        canManageSprint={canManageSprint || isAdmin}
      />

      {/* ─── Delete Project Modal ─── */}
      <DeleteProjectModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        project={project}
        onDeleted={() => {
          outletContext.refreshProjects?.();
          navigate(wsPath(workspaceId, '/projects'));
        }}
      />
    </div>
  );
}

