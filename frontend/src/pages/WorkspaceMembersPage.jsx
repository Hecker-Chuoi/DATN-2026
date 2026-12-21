import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { workspaceApi } from '../api/workspaceServiceApi';
import { userApi } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWorkspaceRole } from '../hooks/useWorkspaceRole';
import { ALL_ROLES, roleLabel } from '../utils/workspaceRole';
import PendingInvitations from '../components/common/PendingInvitations';
import CustomSelect from '../components/common/CustomSelect';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Row, PrimaryButton, SecondaryButton, Menu, ConfirmBar, Spinner } from '../components/ui/kit.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Tra người dùng theo email, chỉ chấp nhận khi email trùng khớp 100%
 * (không phân biệt hoa thường). Ưu tiên endpoint by-email, lỗi thì
 * fallback sang search rồi tự lọc khớp tuyệt đối.
 */
async function findUserByExactEmail(email) {
  const target = email.toLowerCase();
  const isExact = (u) => u?.email && u.email.trim().toLowerCase() === target;

  try {
    const res = await userApi.getByEmail(email, { skipErrorToast: true });
    if (isExact(res?.data)) return res.data;
  } catch {
    // thử fallback bên dưới
  }
  try {
    const res = await userApi.search(email, { skipErrorToast: true });
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.find(isExact) || null;
  } catch {
    return null;
  }
}

const initial = (m) => (m.fullName || m.username || m.email || '?').trim().charAt(0).toUpperCase();

/**
 * Route /w/:workspaceId/members - quản trị thành viên workspace.
 *
 * Bảo vệ OWNER cuối cùng được tính NGAY TẠI CLIENT từ danh sách thành viên đã
 * có: backend vẫn là nơi thực thi, nhưng UI phải disable kèm lý do nhìn thấy
 * được, chứ không để người dùng bấm rồi nhận một toast 400 không có ngữ cảnh.
 *
 * Quy ước gate: ẩn control mà vai trò không bao giờ dùng được; disable + giải
 * thích control mà vai trò thường có nhưng không dùng được trong trường hợp này.
 */
export default function WorkspaceMembersPage() {
  const { workspaceId } = useParams();
  const { currentWorkspace, refreshWorkspaces } = useWorkspace();
  const { canManageMembers, isOwner, loading: roleLoading } = useWorkspaceRole();
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [myUserId, setMyUserId] = useState(null);

  // Mời 2 bước: tìm đúng email -> xác nhận người dùng -> chọn vai trò & gửi lời mời.
  // Email chưa có tài khoản: bước 2 là "gửi email mời đăng ký" (unregisteredEmail), backend tự quyết định.
  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundUser, setFoundUser] = useState(null);
  const [unregisteredEmail, setUnregisteredEmail] = useState('');
  const [newRole, setNewRole] = useState('MEMBER');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [inviteTick, setInviteTick] = useState(0);

  // Menu "···" và xác nhận xoá / rời ngay trong dòng
  const [menuId, setMenuId] = useState(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await workspaceApi.getMembers(workspaceId, { size: 200 });
      setMembers(res?.data?.content || []);
      setError('');
    } catch (err) {
      setError(err.body?.message || err.message);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Cần biết "tôi là ai" để nhận ra hàng của chính mình trong danh sách.
  useEffect(() => {
    let cancelled = false;
    workspaceApi
      .getMyMembership(workspaceId)
      .then((res) => {
        if (!cancelled) setMyUserId(res?.data?.userId || null);
      })
      .catch(() => {
        if (!cancelled) {
          userApi
            .me()
            .then((res) => {
              // user id toàn hệ thống là Keycloak sub (không phải users.id của identity)
              if (!cancelled) setMyUserId(res?.data?.keycloakId || null);
            })
            .catch(() => {});
        }
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  // Đóng menu khi bấm ra ngoài hoặc nhấn Esc
  useEffect(() => {
    if (!menuId) return undefined;
    const onDoc = (e) => {
      if (!e.target.closest?.('[data-gh-menu]')) setMenuId(null);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuId(null);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuId]);

  const owners = useMemo(() => members.filter((m) => m.role === 'OWNER'), [members]);
  const isLastOwner = owners.length === 1;
  const iAmLastOwner = isLastOwner && myUserId && owners[0]?.userId === myUserId;

  const resetInvite = () => {
    setSearchEmail('');
    setFoundUser(null);
    setUnregisteredEmail('');
    setNewRole('MEMBER');
    setAddError('');
  };

  const handleSearch = async () => {
    const email = searchEmail.trim();
    if (!email) {
      setAddError('Nhập email của người cần mời.');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setAddError('Email chưa đúng định dạng, ví dụ: user@example.com.');
      return;
    }
    try {
      setSearching(true);
      setAddError('');
      setFoundUser(null);
      setUnregisteredEmail('');
      const user = await findUserByExactEmail(email);
      if (!user) {
        // Chưa có tài khoản: cho gửi email mời đăng ký (backend kiểm tra lại, không tin suy đoán này)
        setUnregisteredEmail(email);
        return;
      }
      if (members.some((m) => m.userId === (user.keycloakId || user.id))) {
        setAddError('Người này đã là thành viên.');
        return;
      }
      setFoundUser(user);
    } finally {
      setSearching(false);
    }
  };

  const handleInvite = async () => {
    const target = foundUser?.email || unregisteredEmail;
    if (!target) return;
    try {
      setAdding(true);
      setAddError('');
      // Backend tạo lời mời, chưa thêm vào bảng thành viên: chỉ cần reload block lời mời chờ.
      const res = await workspaceApi.addMember(workspaceId, { identifier: target, role: newRole });
      toast.success(res?.data?.pendingSignup
        ? 'Đã gửi email mời đăng ký. Lời mời có hiệu lực 7 ngày.'
        : 'Đã gửi lời mời. Người được mời cần chấp nhận để trở thành thành viên.');
      resetInvite();
      setInviteTick((t) => t + 1);
    } catch (err) {
      // Interceptor của api.js đã toast lỗi; ở đây chỉ hiển thị inline để không bị hai toast trùng nhau.
      setAddError(err.body?.message || err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await workspaceApi.updateMemberRole(workspaceId, userId, role);
      toast.success('Đã cập nhật vai trò');
      await load();
      await refreshWorkspaces();
    } catch {
      await load();
    }
  };

  const handleRemove = async (member) => {
    try {
      setBusy(true);
      await workspaceApi.removeMember(workspaceId, member.userId);
      toast.success('Đã xóa thành viên');
      setConfirmRemoveId(null);
      await load();
      await refreshWorkspaces();
    } catch {
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    try {
      setBusy(true);
      await workspaceApi.leave(workspaceId);
      toast.success('Đã rời không gian làm việc');
      await refreshWorkspaces();
      navigate('/workspaces');
    } catch {
      setConfirmLeave(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <header>
          <div style={{ fontSize: 12, color: C.muted }}>{currentWorkspace?.name}</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Thành viên</h1>
        </header>

        {canManageMembers && (
          <Section title="Mời thành viên">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (foundUser || unregisteredEmail) handleInvite();
                else handleSearch();
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <Card>
                <Row>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <span className="wm-sr">Email người cần mời</span>
                    <input
                      type="email"
                      className="wm-in"
                      value={searchEmail}
                      onChange={(e) => {
                        setSearchEmail(e.target.value);
                        if (addError) setAddError('');
                        if (foundUser) setFoundUser(null);
                        if (unregisteredEmail) setUnregisteredEmail('');
                      }}
                      placeholder="Nhập chính xác email, ví dụ user@example.com"
                      aria-invalid={addError && !foundUser ? 'true' : undefined}
                    />
                  </label>
                  <SecondaryButton type="button" onClick={handleSearch} disabled={searching || !searchEmail.trim()}>
                    {searching ? <Spinner /> : null}
                    Tìm
                  </SecondaryButton>
                </Row>
                {foundUser && (
                  <div style={{ borderTop: `1px solid ${C.divider}`, background: '#F4F5FB', borderRadius: '0 0 8px 8px' }}>
                    <Row wrap>
                      <span aria-hidden="true" className="wm-av">{initial(foundUser)}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500 }}>{foundUser.fullName || foundUser.username || foundUser.email}</div>
                        <div style={{ fontSize: 12, color: C.muted, wordBreak: 'break-all' }}>{foundUser.email}</div>
                      </div>
                      <CustomSelect
                        value={newRole}
                        onChange={(val) => setNewRole(val)}
                        options={ALL_ROLES.map((r) => ({ value: r, label: roleLabel(r), disabled: r === 'OWNER' && !isOwner }))}
                        width={130}
                      />
                      <SecondaryButton type="button" onClick={resetInvite}>Đổi email</SecondaryButton>
                      <PrimaryButton type="submit" disabled={adding}>
                        {adding ? 'Đang gửi…' : 'Gửi lời mời'}
                      </PrimaryButton>
                    </Row>
                  </div>
                )}
                {!foundUser && unregisteredEmail && (
                  <div style={{ borderTop: `1px solid ${C.divider}`, background: '#F4F5FB', borderRadius: '0 0 8px 8px' }}>
                    <Row wrap>
                      <span aria-hidden="true" className="wm-av">{unregisteredEmail.charAt(0).toUpperCase()}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, wordBreak: 'break-all' }}>{unregisteredEmail}</div>
                        <div style={{ fontSize: 12, color: C.muted }}>Chưa có tài khoản · gửi email mời đăng ký, hiệu lực 7 ngày</div>
                      </div>
                      <CustomSelect
                        value={newRole}
                        onChange={(val) => setNewRole(val)}
                        options={ALL_ROLES.map((r) => ({ value: r, label: roleLabel(r), disabled: r === 'OWNER' && !isOwner }))}
                        width={130}
                      />
                      <SecondaryButton type="button" onClick={resetInvite}>Đổi email</SecondaryButton>
                      <PrimaryButton type="submit" disabled={adding}>
                        {adding ? 'Đang gửi…' : 'Gửi email mời'}
                      </PrimaryButton>
                    </Row>
                  </div>
                )}
              </Card>
              {addError ? (
                <div role="alert" style={{ fontSize: 12, color: C.danger }}>{addError}</div>
              ) : (
                <div style={{ fontSize: 12, color: C.muted }}>Nhập đúng email. Chưa có tài khoản thì gửi email mời đăng ký.</div>
              )}
            </form>
          </Section>
        )}

        <PendingInvitations workspaceId={workspaceId} canManage={canManageMembers} refreshKey={inviteTick} />

        <Section title={`Thành viên${members.length ? ` (${members.length})` : ''}`}>
          {loading && (
            <div role="status" style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, color: C.muted }}>
              <Spinner /> Đang tải…
            </div>
          )}
          {!loading && error && (
            <div role="alert" style={{ fontSize: 13, color: C.danger }}>
              {error}
              <button type="button" className="wm-link" onClick={load}>Thử lại</button>
            </div>
          )}
          {!loading && !error && members.length === 0 && <div style={{ fontSize: 13, color: C.muted }}>Chưa có thành viên nào.</div>}
          {!loading && !error && members.length > 0 && (
            <Card>
              {members.map((m, idx) => {
                const isMe = myUserId && m.userId === myUserId;
                const isThisLastOwner = m.role === 'OWNER' && isLastOwner;
                const canEdit = canManageMembers && !isMe;
                const canRemove = canEdit && !isThisLastOwner;
                const name = m.fullName || m.username || m.userId;
                return (
                  <div key={m.id} style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                    <Row>
                      <span aria-hidden="true" className="wm-av">{initial(m)}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {name}
                          {isMe && <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 400, color: C.muted }}>(bạn)</span>}
                        </div>
                        <div style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.email || (m.username ? `@${m.username}` : '')}
                        </div>
                      </div>
                      {canEdit ? (
                        <CustomSelect
                          value={m.role}
                          onChange={(val) => handleRoleChange(m.userId, val)}
                          options={ALL_ROLES.map((r) => ({
                            value: r,
                            label: roleLabel(r),
                            disabled: (isThisLastOwner && r !== 'OWNER') || ((r === 'OWNER' || m.role === 'OWNER') && !isOwner),
                          }))}
                          width={130}
                        />
                      ) : (
                        <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>{roleLabel(m.role)}</span>
                      )}
                      {/* Xóa OWNER cuối cùng không bao giờ hợp lệ -> bỏ hẳn menu. */}
                      {canRemove ? (
                        <Menu
                          label={`Tùy chọn cho ${name}`}
                          open={menuId === m.id}
                          onToggle={() => setMenuId(menuId === m.id ? null : m.id)}
                          items={[
                            {
                              label: 'Xóa khỏi không gian',
                              danger: true,
                              onClick: () => {
                                setMenuId(null);
                                setConfirmRemoveId(m.id);
                              },
                            },
                          ]}
                        />
                      ) : (
                        <span style={{ width: 32, flexShrink: 0 }} />
                      )}
                    </Row>
                    {confirmRemoveId === m.id && (
                      <ConfirmBar
                        text={`Xóa ${name} khỏi không gian làm việc này?`}
                        actionLabel="Xóa"
                        busy={busy}
                        onCancel={() => setConfirmRemoveId(null)}
                        onConfirm={() => handleRemove(m)}
                      />
                    )}
                  </div>
                );
              })}
            </Card>
          )}
        </Section>

        {!roleLoading && !loading && !error && (
          <Section title="Rời không gian">
            <Card>
              <Row>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div>Rời không gian làm việc này</div>
                  {iAmLastOwner && (
                    <div style={{ fontSize: 12, color: C.danger }}>
                      Bạn là Chủ sở hữu duy nhất. Chuyển quyền cho người khác trước khi rời.
                    </div>
                  )}
                </div>
                <SecondaryButton onClick={() => setConfirmLeave(true)} disabled={!!iAmLastOwner} title={iAmLastOwner ? 'Bạn là Chủ sở hữu duy nhất' : undefined}>
                  Rời
                </SecondaryButton>
              </Row>
              {confirmLeave && (
                <ConfirmBar
                  text="Bạn sẽ mất quyền truy cập mọi dự án trong không gian này."
                  actionLabel="Rời không gian"
                  busy={busy}
                  onCancel={() => setConfirmLeave(false)}
                  onConfirm={handleLeave}
                />
              )}
            </Card>
          </Section>
        )}
      </div>
      <style>{`
        .wm-in{height:32px;width:100%;padding:0 10px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text};box-sizing:border-box}
        .wm-in[aria-invalid="true"]{border-color:${C.danger}}
        .wm-in:focus-visible{outline:2px solid ${C.accent};outline-offset:-1px}
        .wm-av{width:28px;height:28px;border-radius:50%;background:#E8E9EE;color:${C.textSoft};font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;flex-shrink:0}
        .wm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
        .wm-link{margin-left:8px;border:0;background:none;padding:0;color:${C.accent};font:inherit;cursor:pointer}
      `}</style>
    </div>
  );
}
