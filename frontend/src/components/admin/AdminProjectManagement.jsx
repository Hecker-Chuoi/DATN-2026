import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, Plus, RefreshCw } from 'lucide-react';
import { projectApi } from '../../api.js';
import { wsPath } from '../../utils/workspacePath.js';
import { categoryToken } from '../../constants/templateConstants.js';
import ConfirmModal from '../modals/ConfirmModal.jsx';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton, Menu, Spinner } from '../ui/kit.jsx';
import SegmentedTabs from '../common/SegmentedTabs.jsx';
import CreateTemplateModal from './CreateTemplateModal.jsx';
import { C } from '../ui/tokens.js';

const PAGE_SIZE = 20;
const COLS = 'minmax(220px, 2fr) 110px minmax(120px, 1fr) 110px 110px 40px';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—');

/**
 * Quản trị dự án và mẫu: một màn hình, danh sách cuộn bên trong (không cuộn cả trang).
 * Dự án thường chỉ tạo trong từng không gian làm việc; ở đây quản trị viên chỉ tạo MẪU mới.
 */
export default function AdminProjectManagement() {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);

  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('ALL'); // ALL | TEMPLATE_ONLY | STANDARD_ONLY
  const [templateCount, setTemplateCount] = useState(null);

  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);

  useEffect(() => {
    if (!openMenuId) return undefined;
    const close = (e) => {
      if (!e.target.closest?.('[data-gh-menu]')) setOpenMenuId(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openMenuId]);

  const fetchProjects = useCallback(
    async (targetPage = 0) => {
      setLoading(true);
      try {
        const params = { page: targetPage, size: PAGE_SIZE, search: search.trim() || undefined };
        if (kind === 'TEMPLATE_ONLY') params.isTemplate = true;
        else if (kind === 'STANDARD_ONLY') params.isTemplate = false;
        const res = await projectApi.listAll(params);
        const data = res?.data;
        if (data?.content) {
          setProjects(data.content);
          setTotalElements(data.totalElements || 0);
          setTotalPages(data.totalPages || 1);
          setPage(data.pageNumber || 0);
        } else if (Array.isArray(data)) {
          setProjects(data);
          setTotalElements(data.length);
          setTotalPages(1);
          setPage(0);
        }
      } catch (err) {
        console.error('Error fetching admin projects:', err);
        toast.error('Không thể tải danh sách dự án: ' + (err.message || 'Lỗi kết nối'));
      } finally {
        setLoading(false);
      }
    },
    [search, kind]
  );

  const fetchTemplateCount = async () => {
    try {
      const res = await projectApi.listTemplates();
      setTemplateCount((res?.data || []).length);
    } catch {
      setTemplateCount(null);
    }
  };

  useEffect(() => {
    fetchProjects(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    fetchTemplateCount();
  }, []);

  const refreshAll = () => {
    fetchProjects(page);
    fetchTemplateCount();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingProject) return;
    setIsSubmitting(true);
    try {
      await projectApi.delete(deletingProject.id);
      toast.success(`Đã xóa "${deletingProject.name}"`);
      setDeletingProject(null);
      refreshAll();
    } catch (err) {
      toast.error('Xóa thất bại: ' + (err.message || 'Lỗi hệ thống'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateProject = async (e) => {
    e.preventDefault();
    if (!editingProject) return;
    setIsSubmitting(true);
    try {
      await projectApi.update(editingProject.id, {
        name: editingProject.name.trim(),
        description: editingProject.description,
        isTemplate: editingProject.isTemplate,
        templateCategory: editingProject.templateCategory || undefined,
        startDate: editingProject.startDate || null,
        endDate: editingProject.endDate || null,
      });
      toast.success(`Đã cập nhật "${editingProject.name}"`);
      setEditingProject(null);
      refreshAll();
    } catch (err) {
      toast.error('Cập nhật thất bại: ' + (err.message || 'Lỗi hệ thống'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openProject = (p) => navigate(p.isTemplate ? `/admin/templates/${p.id}` : wsPath(p.workspaceId, `/projects/${p.id}`));

  return (
    <div style={{ position: 'absolute', inset: '16px 24px 0', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <style>{`
        .ap-in{height:32px;width:100%;box-sizing:border-box;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text}}
        .ap-in:focus-visible{outline:2px solid ${C.accent};outline-offset:-1px}
        .ap-row{display:grid;grid-template-columns:${COLS};align-items:center;gap:12px;padding:0 12px;min-height:48px;border-top:1px solid #ECECEF}
        .ap-row:hover{background:#FAFAFB}
        .ap-open{border:0;background:none;padding:0;text-align:left;font-family:inherit;cursor:pointer;min-width:0}
        .ap-open:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
      `}</style>

      {/* Hàng đầu: tiêu đề gọn + thống kê một dòng + thao tác */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ fontSize: 12, color: C.muted }}>
            {totalElements} kết quả{templateCount !== null ? ` · ${templateCount} mẫu trong hệ thống` : ''}
          </div>
        </div>
        <SecondaryButton onClick={refreshAll} disabled={loading}>
          {loading ? <Spinner /> : <RefreshCw size={13} color={C.muted} aria-hidden="true" />} Làm mới
        </SecondaryButton>
        <PrimaryButton onClick={() => setCreatingTemplate(true)}>
          <Plus size={14} aria-hidden="true" /> Tạo mẫu mới
        </PrimaryButton>
      </div>

      {/* Thanh lọc */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', flexShrink: 0 }}>
        <SegmentedTabs
          items={[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'TEMPLATE_ONLY', label: 'Mẫu' },
            { id: 'STANDARD_ONLY', label: 'Dự án' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchProjects(0);
          }}
          style={{ position: 'relative', flex: '1 1 240px', maxWidth: 380 }}
        >
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Tìm dự án</span>
          <Search size={13} color={C.muted} aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9 }} />
          <input className="ap-in" type="search" placeholder="Tìm theo tên hoặc mã (Enter)" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
      </div>

      {/* Danh sách: khung cố định, chỉ phần dòng cuộn */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden', background: '#FFFFFF' }}>
        <div className="ap-row" style={{ minHeight: 36, borderTop: 0, background: '#FAFAFB', fontSize: 12, color: C.muted }}>
          <span>Tên</span>
          <span>Loại</span>
          <span>Phân loại</span>
          <span>Bắt đầu</span>
          <span>Hạn chót</span>
          <span />
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {loading && projects.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 16, fontSize: 12, color: C.muted }}><Spinner /> Đang tải…</div>
          ) : projects.length === 0 ? (
            <div style={{ padding: 16, fontSize: 12, color: C.muted }}>Không có dự án nào khớp bộ lọc.</div>
          ) : (
            projects.map((p) => {
              const menuOpen = openMenuId === p.id;
              return (
                <div key={p.id} className="ap-row" style={{ borderTop: '1px solid #ECECEF' }}>
                  <button type="button" className="ap-open" onClick={() => openProject(p)} title={p.isTemplate ? 'Soạn mẫu' : 'Mở dự án'}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span style={{ display: 'block', fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.key}</span>
                  </button>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }}>
                    <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: p.isTemplate ? '#B45309' : C.ok }} />
                    {p.isTemplate ? 'Mẫu' : 'Dự án'}
                  </span>
                  <span style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.isTemplate ? categoryToken(p.templateCategory).label : '—'}
                  </span>
                  <span style={{ fontSize: 12, color: C.muted }}>{fmtDate(p.startDate)}</span>
                  <span style={{ fontSize: 12, color: C.muted }}>{fmtDate(p.endDate)}</span>
                  <Menu
                    label={`Thao tác với ${p.name}`}
                    open={menuOpen}
                    onToggle={() => setOpenMenuId(menuOpen ? null : p.id)}
                    items={[
                      { label: p.isTemplate ? 'Soạn mẫu' : 'Mở', onClick: () => { setOpenMenuId(null); openProject(p); } },
                      { label: 'Sửa', onClick: () => { setOpenMenuId(null); setEditingProject({ ...p }); } },
                      { label: 'Xóa', danger: true, onClick: () => { setOpenMenuId(null); setDeletingProject(p); } },
                    ]}
                  />
                </div>
              );
            })
          )}
        </div>
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderTop: `1px solid ${C.divider}`, fontSize: 12, color: C.muted, flexShrink: 0 }}>
            <span style={{ flex: 1 }}>Trang {page + 1} / {totalPages}</span>
            <SecondaryButton onClick={() => fetchProjects(page - 1)} disabled={page === 0 || loading}>Trước</SecondaryButton>
            <SecondaryButton onClick={() => fetchProjects(page + 1)} disabled={page + 1 >= totalPages || loading}>Sau</SecondaryButton>
          </div>
        )}
      </div>

      {creatingTemplate && (
        <CreateTemplateModal
          onClose={() => setCreatingTemplate(false)}
          onCreated={(created) => {
            if (created?.id) {
              navigate(`/admin/templates/${created.id}`);
              return;
            }
            setKind('TEMPLATE_ONLY');
            fetchTemplateCount();
            fetchProjects(0);
          }}
        />
      )}

      {editingProject && (
        <ModalShell
          title="Sửa dự án"
          onClose={() => setEditingProject(null)}
          busy={isSubmitting}
          footer={
            <ModalFooter>
              <SecondaryButton onClick={() => setEditingProject(null)} disabled={isSubmitting}>Hủy</SecondaryButton>
              <PrimaryButton type="submit" form="admin-edit-project" disabled={isSubmitting}>
                {isSubmitting ? 'Đang lưu…' : 'Lưu thay đổi'}
              </PrimaryButton>
            </ModalFooter>
          }
        >
          <form id="admin-edit-project" onSubmit={handleUpdateProject} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="Mã (cố định)" htmlFor="ap-key">
              <input id="ap-key" className="ms-in" type="text" value={editingProject.key || ''} disabled />
            </Field>
            <Field label="Tên" htmlFor="ap-name" required>
              <input id="ap-name" className="ms-in" type="text" required data-autofocus value={editingProject.name || ''} onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })} />
            </Field>
            <Field label="Mô tả" htmlFor="ap-desc">
              <textarea id="ap-desc" className="ms-in" rows={3} value={editingProject.description || ''} onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })} />
            </Field>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '6px 12px', border: `1px solid ${C.border}`, borderRadius: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!editingProject.isTemplate} onChange={(e) => setEditingProject({ ...editingProject, isTemplate: e.target.checked })} style={{ accentColor: C.accent, width: 14, height: 14 }} />
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontSize: 13 }}>Là dự án mẫu</span>
                <span style={{ display: 'block', fontSize: 12, color: C.muted }}>Hiện trong thư viện mẫu để nhân bản thành dự án mới.</span>
              </span>
            </label>
          </form>
        </ModalShell>
      )}

      <ConfirmModal
        isOpen={!!deletingProject}
        title="Xóa dự án"
        message={deletingProject && <>Xóa <strong style={{ fontWeight: 600 }}>{deletingProject.name}</strong> ({deletingProject.key})? Toàn bộ cột mốc, nhãn và công việc bên trong sẽ bị xóa khỏi hệ thống.</>}
        confirmText="Xóa"
        loading={isSubmitting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingProject(null)}
      />
    </div>
  );
}
