import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWorkspace } from '../context/WorkspaceContext';
import { workspaceApi, workspaceInvitationApi } from '../api/workspaceServiceApi';
import { wsPath } from '../utils/workspacePath';
import { roleLabel } from '../utils/workspaceRole';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Row, PrimaryButton, SecondaryButton, Spinner } from '../components/ui/kit.jsx';
import { getRoleDisplayName } from '../constants/workConstants.js';

/**
 * Route /workspaces - danh sách workspace của người dùng, kiêm luôn trạng thái
 * onboarding khi chưa thuộc workspace nào.
 *
 * Trang này nằm NGOÀI WorkspaceLayout: chưa chọn workspace thì chưa có sidebar,
 * vì sidebar cần workspaceId để render switcher và danh sách dự án.
 */
export default function WorkspaceListPage() {
  const { workspaces, loading, error, openCreateWorkspace, refreshWorkspaces } = useWorkspace();
  const navigate = useNavigate();

  // Lời mời workspace đang chờ: trang này là nơi duy nhất người CHƯA có workspace nào nhìn thấy được
  // (WorkspaceRedirect đẩy họ về đây, không vào được /w/:id/invitations của workspace chưa thuộc).
  const [invites, setInvites] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [autoCreating, setAutoCreating] = useState(false);

  // 1. Tự động chuyển thẳng vào workspace nếu người dùng chỉ có 1 workspace duy nhất và không có lời mời
  useEffect(() => {
    if (!loading && workspaces.length === 1 && invites.length === 0) {
      navigate(wsPath(workspaces[0].id, '/projects'), { replace: true });
    }
  }, [loading, workspaces, invites, navigate]);

  // 2. Chốt chặn an toàn: Tự động khởi tạo workspace đầu tiên nếu chưa có
  useEffect(() => {
    if (!loading && !error && workspaces.length === 0 && invites.length === 0 && !autoCreating) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAutoCreating(true);
      workspaceApi
        .create({ name: 'Không gian làm việc của tôi' })
        .then(async (res) => {
          await refreshWorkspaces();
          const newId = res?.data?.id;
          if (newId) {
            navigate(wsPath(newId, '/projects'), { replace: true });
          }
        })
        .catch(() => {
          setAutoCreating(false);
        });
    }
  }, [loading, error, workspaces, invites, autoCreating, refreshWorkspaces, navigate]);
  useEffect(() => {
    workspaceInvitationApi
      .my()
      .then((res) => setInvites(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setInvites([]));
  }, []);

  const respond = async (inv, accept) => {
    try {
      setBusyId(inv.id);
      const res = accept ? await workspaceInvitationApi.accept(inv.id) : await workspaceInvitationApi.decline(inv.id);
      toast.success(res?.message || (accept ? 'Đã tham gia' : 'Đã từ chối'));
      setInvites((list) => list.filter((i) => i.id !== inv.id));
      if (accept) {
        await refreshWorkspaces();
        navigate(wsPath(inv.workspaceId, '/projects'));
      }
    } catch {
      // interceptor đã hiện toast lỗi
    } finally {
      setBusyId(null);
    }
  };

  const isEmpty = !loading && !error && workspaces.length === 0;

  return (
    <div style={{ minHeight: '100vh', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Không gian làm việc</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: C.muted }}>Mỗi không gian chứa nhiều dự án.</p>
          </div>
          <PrimaryButton onClick={openCreateWorkspace}>Tạo không gian</PrimaryButton>
        </header>

        {loading && <StateLine><Spinner /> Đang tải…</StateLine>}

        {!loading && error && (
          <StateLine danger>
            {error}
            <button type="button" onClick={refreshWorkspaces} style={linkBtn}>Thử lại</button>
          </StateLine>
        )}

        {invites.length > 0 && (
          <Section title={`Lời mời đang chờ (${invites.length})`}>
            <Card>
              {invites.map((inv, idx) => (
                <div key={inv.id} style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                  <Row>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inv.workspaceName || '(không rõ tên)'}
                      </div>
                      <div style={{ fontSize: 12, color: C.muted }}>
                        {inv.inviterName || 'Ai đó'} mời bạn làm {getRoleDisplayName(inv.role) || 'Thành viên'}
                      </div>
                    </div>
                    <SecondaryButton onClick={() => respond(inv, false)} disabled={busyId === inv.id}>Từ chối</SecondaryButton>
                    <PrimaryButton onClick={() => respond(inv, true)} disabled={busyId === inv.id}>Chấp nhận</PrimaryButton>
                  </Row>
                </div>
              ))}
            </Card>
          </Section>
        )}

        {isEmpty && (
          <StateLine>
            {autoCreating ? (
              <><Spinner /> Đang tạo không gian đầu tiên…</>
            ) : (
              'Bạn chưa thuộc không gian nào. Tạo mới hoặc chờ được mời.'
            )}
          </StateLine>
        )}

        {!loading && workspaces.length > 0 && (
          <Section title="Của bạn">
            <Card>
              {workspaces.map((w, idx) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => navigate(wsPath(w.id, '/projects'))}
                  className="ws-row"
                  style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}
                >
                  <span aria-hidden="true" style={avatar}>{(w.name || '?').trim().charAt(0).toUpperCase()}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.name}</span>
                    <span style={{ display: 'block', fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {w.description || `/${w.slug}`}
                    </span>
                  </span>
                  <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>
                    {roleLabel(w.myRole)} · {w.memberCount} thành viên
                  </span>
                  <ChevronRight size={14} color={C.muted} aria-hidden="true" />
                </button>
              ))}
            </Card>
          </Section>
        )}
      </div>
      <style>{`
        .ws-row{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:8px 14px;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
        .ws-row:first-child{border-radius:8px 8px 0 0}.ws-row:last-child{border-radius:0 0 8px 8px}
        .ws-row:hover{background:#F4F4F7}
        .ws-row:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
      `}</style>
    </div>
  );
}

const avatar = {
  width: 28, height: 28, borderRadius: 6, background: '#F0F0F3', color: C.textSoft,
  fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
};

const linkBtn = { marginLeft: 8, border: 0, background: 'none', padding: 0, color: C.accent, font: 'inherit', cursor: 'pointer' };

function StateLine({ danger, children }) {
  return (
    <div role={danger ? 'alert' : 'status'} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: danger ? C.danger : C.muted }}>
      {children}
    </div>
  );
}
