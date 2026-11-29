import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { GitBranch, ChevronRight } from 'lucide-react';
import { githubIntegrationApi } from '../api.js';
import { useProjectPermission } from '../hooks/useProjectPermission.js';
import { C } from '../components/ui/tokens.js';
import { Section, Card, StatusDot } from '../components/ui/kit.jsx';

/**
 * Cài đặt dự án: danh sách các mục cấu hình thêm. Mỗi mục mở một khung riêng (route con),
 * nên dự án không dùng GitHub vẫn chỉ thấy một tab "Cài đặt" gọn.
 */
export default function ProjectSettingsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { isAdmin, loading: permissionLoading } = useProjectPermission(projectId);
  const [github, setGithub] = useState({ loading: true, linked: false, repo: '' });

  useEffect(() => {
    let ignore = false;
    if (!projectId) return undefined;
    githubIntegrationApi
      .getStatus(projectId, { skipErrorToast: true })
      .then((res) => {
        const d = res?.data || {};
        if (ignore) return;
        setGithub({
          loading: false,
          linked: !!(d.projectLinked ?? d.project_linked),
          repo: d.repoFullName || d.repo_full_name || '',
        });
      })
      .catch(() => {
        if (!ignore) setGithub({ loading: false, linked: false, repo: '' });
      });
    return () => {
      ignore = true;
    };
  }, [projectId]);

  // Chỉ quản trị dự án cấu hình tích hợp: người khác đưa về Bảng tiến độ
  if (!permissionLoading && !isAdmin) return <Navigate to="../board" replace />;

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 12, color: C.muted }}>Dự án</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Cài đặt</h1>
          <p style={{ margin: 0, color: C.muted }}>Kết nối dự án với các công cụ bên ngoài.</p>
        </header>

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
                  {github.linked ? `Đã kết nối${github.repo ? ` · ${github.repo}` : ''}` : 'Chưa kết nối'}
                </StatusDot>
              )}
              <ChevronRight size={16} color={C.muted} aria-hidden="true" />
            </button>
          </Card>
        </Section>
      </div>
      <style>{`
        .ps-row{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 14px;border:0;border-radius:8px;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .ps-row:hover{background:#FAFAFB}
        .ps-row:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
      `}</style>
    </div>
  );
}
