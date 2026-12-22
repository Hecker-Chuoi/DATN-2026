import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { GitBranch, ChevronRight, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { githubIntegrationApi, projectApi } from '../api.js';
import { useProjectPermission } from '../hooks/useProjectPermission.js';
import { useProjectContext } from '../context/ProjectContext.jsx';
import { C } from '../components/ui/tokens.js';
import { Section, Card, StatusDot, PrimaryButton, SecondaryButton, Spinner } from '../components/ui/kit.jsx';

const dateOnly = (v) => (v ? String(v).slice(0, 10) : '');
const typeLabel = (t) => (t === 'SOFTWARE_SCRUM' ? 'Theo giai đoạn' : 'Bảng công việc liên tục');

/**
 * Cài đặt dự án (chỉ quản trị dự án, khớp PROJECT_ADMIN ở backend cho cả sửa và xóa):
 * thông tin dự án, các mục tích hợp (mỗi mục mở một khung riêng) và vùng nguy hiểm.
 * Chiều rộng cố định 1040px, dùng chung với các khung con để chuyển qua lại không bị đổi kích thước.
 */
export default function ProjectSettingsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { isAdmin, loading: permissionLoading } = useProjectPermission(projectId);
  const { project, reloadProject, refreshSidebarProjects, canDeleteProject, requestDeleteProject } = useProjectContext();
  const [github, setGithub] = useState({ loading: true, linked: false, userConnected: false, repo: '' });

  const [form, setForm] = useState({ name: '', description: '', startDate: '', endDate: '' });
  const [loadedId, setLoadedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Nạp dữ liệu vào biểu mẫu khi dự án tải xong (hoặc đổi sang dự án khác)
  useEffect(() => {
    if (project && project.id !== loadedId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        name: project.name || '',
        description: project.description || '',
        startDate: dateOnly(project.startDate),
        endDate: dateOnly(project.endDate),
      });
      setLoadedId(project.id);
    }
  }, [project, loadedId]);

  useEffect(() => {
    let ignore = false;
    if (!projectId || !isAdmin) return undefined;
    githubIntegrationApi
      .getStatus(projectId, { skipErrorToast: true })
      .then((res) => {
        const d = res?.data || {};
        if (ignore) return;
        setGithub({
          loading: false,
          linked: !!(d.projectLinked ?? d.project_linked),
          userConnected: !!(d.userConnected ?? d.user_connected),
          repo: d.repoFullName || d.repo_full_name || '',
        });
      })
      .catch(() => {
        if (!ignore) setGithub({ loading: false, linked: false, userConnected: false, repo: '' });
      });
    return () => {
      ignore = true;
    };
  }, [projectId, isAdmin]);

  // Chỉ quản trị dự án vào được: người khác (kể cả gõ thẳng URL) đưa về Bảng tiến độ
  if (!permissionLoading && !isAdmin) return <Navigate to="../board" replace />;
  if (permissionLoading || !project) {
    return (
      <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '32px 24px', color: C.muted, fontSize: 13 }}>
        <Spinner /> Đang tải…
      </div>
    );
  }

  const dirty =
    form.name.trim() !== (project.name || '') ||
    form.description !== (project.description || '') ||
    form.startDate !== dateOnly(project.startDate) ||
    form.endDate !== dateOnly(project.endDate);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    if (error) setError('');
  };

  const reset = () => {
    setForm({
      name: project.name || '',
      description: project.description || '',
      startDate: dateOnly(project.startDate),
      endDate: dateOnly(project.endDate),
    });
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    if (!isAdmin || saving) return;
    if (!form.name.trim()) {
      setError('Tên dự án không được để trống.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError('Hạn chót phải sau hoặc cùng ngày bắt đầu.');
      return;
    }
    try {
      setSaving(true);
      // Backend bỏ qua trường rỗng nên chỉ gửi những gì có giá trị
      await projectApi.update(projectId, {
        name: form.name.trim(),
        description: form.description,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
      });
      toast.success('Đã lưu thông tin dự án');
      await reloadProject?.();
      refreshSidebarProjects?.(); // tên dự án trên sidebar đổi theo
    } catch (err) {
      setError(err?.message || 'Không lưu được thông tin dự án.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 24px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Cài đặt</h1>
          <p style={{ margin: 0, color: C.muted }}>Thông tin dự án và kết nối với các công cụ bên ngoài.</p>
        </header>

        {/* ─── Thông tin dự án ─── */}
        <Section title="Thông tin dự án">
          <Card>
            <form onSubmit={save} style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
                <label className="ps-field">
                  Tên dự án
                  <input className="ps-in" value={form.name} maxLength={255} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!error && !form.name.trim()} />
                </label>
                <label className="ps-field">
                  Mã dự án
                  <input className="ps-in" value={project.key || ''} disabled />
                  <span className="ps-hint">Mã dùng làm tiền tố công việc nên không đổi được.</span>
                </label>
              </div>

              <label className="ps-field">
                Mô tả
                <textarea className="ps-in" rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Mục tiêu và phạm vi của dự án" style={{ height: 'auto', padding: '8px 10px', resize: 'vertical' }} />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                <label className="ps-field">
                  Ngày bắt đầu
                  <input className="ps-in" type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
                </label>
                <label className="ps-field">
                  Hạn chót
                  <input className="ps-in" type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => set({ endDate: e.target.value })} />
                </label>
                <div className="ps-field">
                  Mô hình quản lý
                  <div style={{ height: 32, display: 'flex', alignItems: 'center', fontWeight: 400, color: C.muted }}>{typeLabel(project.projectType)}</div>
                </div>
              </div>

              {error && <div role="alert" style={{ fontSize: 12, color: C.danger }}>{error}</div>}

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1, fontSize: 12, color: C.muted }}>{dirty ? 'Có thay đổi chưa lưu' : 'Đã lưu'}</span>
                <SecondaryButton onClick={reset} disabled={!dirty || saving}>Hoàn tác</SecondaryButton>
                <PrimaryButton type="submit" disabled={!dirty || saving}>
                  {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                </PrimaryButton>
              </div>
            </form>
          </Card>
        </Section>

        {/* ─── Tích hợp ─── */}
        <Section title="Tích hợp">
          <Card>
            <button type="button" className="ps-row" onClick={() => navigate('github')}>
              <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 6, background: '#F4F4F7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <GitBranch size={15} color={C.muted} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 500 }}>Tích hợp GitHub</span>
                <span style={{ display: 'block', fontSize: 12, color: C.muted }}>Issue và Pull Request tự cập nhật công việc trong dự án.</span>
              </span>
              {!github.loading && (
                <StatusDot color={github.linked ? C.ok : C.idle}>
                  {github.linked
                    ? `Đã kết nối${github.repo ? ` · ${github.repo}` : ''}`
                    : github.userConnected ? 'Chưa chọn repository' : 'Chưa kết nối'}
                </StatusDot>
              )}
              <ChevronRight size={16} color={C.muted} aria-hidden="true" />
            </button>
          </Card>
        </Section>

        {/* ─── Vùng nguy hiểm: chỉ hiện với người được phép xóa (khớp PROJECT_ADMIN ở backend) ─── */}
        {canDeleteProject && isAdmin && (
          <Section title="Vùng nguy hiểm">
            <div style={{ border: `1px solid #F3D6D3`, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', flexWrap: 'wrap' }}>
              <span style={{ flex: '1 1 320px', minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 500 }}>Xóa dự án</span>
                <span style={{ display: 'block', fontSize: 12, color: C.muted }}>
                  Dự án và toàn bộ công việc, giai đoạn, lịch sử sẽ bị ẩn khỏi không gian làm việc. Bạn phải nhập mã dự án để xác nhận.
                </span>
              </span>
              <button type="button" className="ps-danger" onClick={requestDeleteProject}>
                <Trash2 size={14} aria-hidden="true" /> Xóa dự án
              </button>
            </div>
          </Section>
        )}
      </div>
      <style>{`
        .ps-field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500;min-width:0}
        .ps-hint{font-size:12px;font-weight:400;color:${C.muted}}
        .ps-in{height:32px;width:100%;box-sizing:border-box;padding:0 10px;border:1px solid #DCDCE1;border-radius:6px;background:#FFFFFF;color:${C.text};font:13px Inter,system-ui,sans-serif}
        .ps-in:focus-visible{outline:2px solid ${C.accent};outline-offset:-1px;border-color:${C.accent}}
        .ps-in:disabled{background:#F4F4F7;color:${C.muted}}
        .ps-in[aria-invalid="true"]{border-color:${C.danger}}
        .ps-row{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 14px;border:0;border-radius:8px;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .ps-row:hover{background:#FAFAFB}
        .ps-row:focus-visible,.ps-danger:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .ps-danger{height:32px;padding:0 12px;border:1px solid ${C.danger};border-radius:6px;background:#FFFFFF;color:${C.danger};font:500 13px Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .ps-danger:hover{background:${C.dangerBg}}
      `}</style>
    </div>
  );
}
