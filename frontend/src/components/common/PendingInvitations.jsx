import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { invitationApi } from '../../api.js';
import { workspaceInvitationApi } from '../../api/workspaceServiceApi';
import { getRoleDisplayName } from '../../constants/workConstants.js';
import { C } from '../ui/tokens.js';
import { Section, Card, Row } from '../ui/kit.jsx';

/** Lời mời theo email quá hạn (backend vẫn để PENDING cho tới khi hủy hoặc mời lại). */
const isExpired = (inv) => Boolean(inv.expiresAt) && new Date(inv.expiresAt).getTime() <= Date.now();

/**
 * Danh sách lời mời đang chờ của một workspace (workspaceId) hoặc dự án (projectId), kèm nút hủy.
 * Chỉ người quản trị gọi được API này, nên chỉ render khi canManage.
 * refreshKey: đổi giá trị để tải lại (vd. sau khi gửi lời mời mới).
 * inset: đặt bên trong một khung khác (vd. bảng thành viên) nên tự chừa khoảng cách trên và dưới.
 */
export default function PendingInvitations({ workspaceId, projectId, canManage = false, refreshKey = 0, inset = false }) {
  const [items, setItems] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const api = workspaceId ? workspaceInvitationApi : invitationApi;

  const load = async () => {
    try {
      const res = workspaceId
        ? await workspaceInvitationApi.forWorkspace(workspaceId)
        : await invitationApi.forProject(projectId);
      setItems(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (canManage && (workspaceId || projectId)) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, projectId, canManage, refreshKey]);

  const cancel = async (inv) => {
    try {
      setBusyId(inv.id);
      await api.cancel(inv.id);
      toast.success('Đã hủy lời mời');
      load();
    } catch {
      // interceptor đã hiện toast lỗi
    } finally {
      setBusyId(null);
    }
  };

  if (!canManage || items.length === 0) return null;

  const content = (
    <Section title={`Lời mời đang chờ (${items.length})`}>
      <Card>
        {items.map((inv, idx) => (
          <div key={inv.id} style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
            <Row>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {inv.inviteeName || inv.inviteeEmail || inv.inviteeUserId}
                </div>
                <div style={{ fontSize: 12, color: C.muted }}>
                  {inv.inviteeEmail && inv.inviteeName ? `${inv.inviteeEmail} · ` : ''}
                  {inv.roleName || getRoleDisplayName(inv.role) || 'Thành viên'}
                  {inv.inviterName ? ` · mời bởi ${inv.inviterName}` : ''}
                  {inv.pendingSignup && (
                    <span style={{ marginLeft: 8, whiteSpace: 'nowrap' }}>
                      <span aria-hidden="true" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: C.idle, marginRight: 4, verticalAlign: 'middle' }} />
                      {isExpired(inv) ? 'Hết hạn, hủy rồi mời lại' : 'Chưa đăng ký'}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => cancel(inv)}
                disabled={busyId === inv.id}
                style={{ border: 0, background: 'none', padding: '0 4px', height: 32, color: C.muted, font: '13px Inter,system-ui,sans-serif', cursor: busyId === inv.id ? 'not-allowed' : 'pointer' }}
              >
                Hủy lời mời
              </button>
            </Row>
          </div>
        ))}
      </Card>
    </Section>
  );
  return inset ? <div style={{ padding: '14px 0' }}>{content}</div> : content;
}
