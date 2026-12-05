import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { invitationApi } from '../api.js';
import { workspaceInvitationApi } from '../api/workspaceServiceApi';
import { getRoleDisplayName } from '../constants/workConstants.js';
import { useWorkspace } from '../context/WorkspaceContext';
import { wsPath } from '../utils/workspacePath';
import { C } from '../components/ui/tokens.js';
import { Card, Row, PrimaryButton, SecondaryButton } from '../components/ui/kit.jsx';

const KIND_LABEL = { PROJECT: 'Dự án', WORKSPACE: 'Không gian làm việc' };

/**
 * Lời mời tham gia workspace / dự án đang chờ người dùng hiện tại trả lời.
 * Danh sách lấy từ WorkspaceLayout (context) để badge trên sidebar và trang này dùng chung một nguồn.
 */
export default function InvitationsPage() {
  const navigate = useNavigate();
  const { workspaceId } = useParams();
  const { refreshWorkspaces } = useWorkspace();
  const { invitations = [], refreshInvitations, refreshProjects } = useOutletContext() || {};
  const [busyId, setBusyId] = useState(null);

  const respond = async (inv, accept) => {
    const api = inv.type === 'WORKSPACE' ? workspaceInvitationApi : invitationApi;
    try {
      setBusyId(inv.id);
      const res = accept ? await api.accept(inv.id) : await api.decline(inv.id);
      toast.success(res?.message || (accept ? 'Đã tham gia' : 'Đã từ chối'));
      await refreshInvitations?.();
      if (!accept) return;
      if (inv.type === 'WORKSPACE') {
        await refreshWorkspaces();
        navigate(wsPath(inv.targetId, '/projects'));
      } else {
        // Dự án có thể thuộc không gian khác không gian đang đứng
        const targetWorkspace = res?.data?.workspaceId || inv.workspaceId || workspaceId;
        if (targetWorkspace !== workspaceId) await refreshWorkspaces();
        else await refreshProjects?.();
        navigate(wsPath(targetWorkspace, `/projects/${inv.targetId}`));
      }
    } catch {
      // interceptor đã hiện toast lỗi
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <header>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>
            Lời mời{invitations.length > 0 ? ` (${invitations.length})` : ''}
          </h1>
        </header>

        {invitations.length === 0 ? (
          <div role="status" style={{ fontSize: 13, color: C.muted }}>
            Chưa có lời mời nào. Khi được mời vào không gian hoặc dự án, lời mời sẽ hiện ở đây.
          </div>
        ) : (
          <Card>
            {invitations.map((inv, idx) => {
              const busy = busyId === inv.id;
              const role = inv.roleName || getRoleDisplayName(inv.role) || 'Thành viên';
              return (
                <div key={inv.id} style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                  <Row wrap>
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inv.targetName || 'Không rõ tên'}
                      </div>
                      <div style={{ fontSize: 12, color: C.muted }}>
                        {KIND_LABEL[inv.type] || KIND_LABEL.PROJECT} · {inv.inviterName ? `${inv.inviterName} mời bạn làm ${role}` : `Mời bạn làm ${role}`}
                      </div>
                    </div>
                    <SecondaryButton onClick={() => respond(inv, false)} disabled={busy}>Từ chối</SecondaryButton>
                    <PrimaryButton onClick={() => respond(inv, true)} disabled={busy}>
                      {busy ? 'Đang xử lý…' : 'Chấp nhận'}
                    </PrimaryButton>
                  </Row>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </div>
  );
}
