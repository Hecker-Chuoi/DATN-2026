import { Fragment, useState, useEffect } from 'react';
import {
  UserPlus,
  Shield,
  Trash2,
  Check,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Loader2,
  UserCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import { projectApi, userApi } from '../../api.js';
import { workspaceApi } from '../../api/workspaceServiceApi.js';
import PendingInvitations from '../common/PendingInvitations.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import SegmentedTabs from '../common/SegmentedTabs.jsx';


const ROLE_LABELS = {
  ADMINISTRATOR: 'Quản trị viên',
  MEMBER: 'Thành viên',
  VIEWER: 'Người xem',
};

const roleLabel = (name) => ROLE_LABELS[name] || name;

const PERMISSION_DEFINITIONS = [
  {
    category: '1. Quản trị Dự án & Vòng đời Quy trình',
    permissions: [
      {
        key: 'PROJECT_ADMIN',
        name: 'Toàn quyền Quản trị Dự án',
        desc: 'Cấu hình thông tin dự án, quản lý thành viên, gán vai trò và xóa dự án.',
        roles: ['ADMINISTRATOR'],
      },
      {
        key: 'PROJECT_VIEW',
        name: 'Xem Dự án & Bảng làm việc',
        desc: 'Xem tổng quan dự án, danh sách công việc, bảng làm việc và báo cáo tiến độ.',
        roles: ['ADMINISTRATOR', 'MEMBER', 'VIEWER'],
      },
      {
        key: 'SPRINT_MANAGE',
        name: 'Quản lý Giai đoạn Làm việc',
        desc: 'Lập kế hoạch tồn đọng, tạo giai đoạn mới, Bắt đầu và Hoàn tất giai đoạn.',
        roles: ['ADMINISTRATOR'],
      },
      {
        key: 'RELEASE_MANAGE',
        name: 'Quản lý Phiên bản Phát hành',
        desc: 'Tạo đợt phát hành, chốt danh sách công việc đã xong và tạo ghi chú phát hành.',
        roles: ['ADMINISTRATOR'],
      },
    ],
  },
  {
    category: '2. Quản lý & Thao tác Công việc',
    permissions: [
      {
        key: 'ISSUE_CREATE',
        name: 'Tạo Công việc Mới',
        desc: 'Tạo mới Hạng mục lớn, Yêu cầu, Nhiệm vụ, Sự cố và Nhiệm vụ con trong dự án.',
        roles: ['ADMINISTRATOR', 'MEMBER'],
      },
      {
        key: 'ISSUE_EDIT',
        name: 'Chỉnh sửa Công việc',
        desc: 'Cập nhật tiêu đề, mô tả, điểm ước lượng, thời gian dự kiến và các trường tùy biến.',
        roles: ['ADMINISTRATOR', 'MEMBER'],
      },
      {
        key: 'ISSUE_TRANSITION',
        name: 'Chuyển Trạng thái / Kéo thả',
        desc: 'Kéo thả thẻ trên Bảng và thực hiện các bước chuyển quy trình (Cần làm -> Đang thực hiện -> Hoàn thành).',
        roles: ['ADMINISTRATOR', 'MEMBER'],
      },
      {
        key: 'ISSUE_ASSIGN',
        name: 'Phân công Người xử lý',
        desc: 'Gán hoặc đổi người chịu trách nhiệm cho công việc.',
        roles: ['ADMINISTRATOR', 'MEMBER'],
      },
      {
        key: 'ISSUE_DELETE',
        name: 'Xóa Công việc',
        desc: 'Xóa vĩnh viễn hoặc chuyển công việc vào thùng rác dự án.',
        roles: ['ADMINISTRATOR'],
      },
    ],
  },
  {
    category: '3. Cộng tác & Thảo luận',
    permissions: [
      {
        key: 'COMMENT_CREATE',
        name: 'Bình luận & Tệp đính kèm',
        desc: 'Gửi bình luận trao đổi phân cấp và tải lên tài liệu đính kèm.',
        roles: ['ADMINISTRATOR', 'MEMBER'],
      },
    ],
  },
];

export default function ProjectMembersTab({ projectId, project, isAdmin, onMembersUpdated }) {
  const [members, setMembers] = useState([]);
  const [inviteTick, setInviteTick] = useState(0); // đổi để PendingInvitations tải lại sau khi gửi lời mời
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDetailedMatrix, setShowDetailedMatrix] = useState(false);

  // Add Member Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('workspace'); // 'workspace' | 'email'
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [loadingWorkspaceMembers, setLoadingWorkspaceMembers] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [searchEmail, setSearchEmail] = useState('');
  const [searchingUser, setSearchingUser] = useState(false);
  const [foundUser, setFoundUser] = useState(null);
  // Email chưa có tài khoản: mời qua email, người đó đăng ký rồi mới chấp nhận (backend kiểm tra lại)
  const [unregisteredEmail, setUnregisteredEmail] = useState('');
  const [searchError, setSearchError] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const fetchMembersAndRoles = async () => {
    try {
      setLoading(true);
      const [membersRes, rolesRes] = await Promise.all([
        projectApi.getMembers(projectId),
        projectApi.getRoles(projectId),
      ]);

      if (membersRes && membersRes.data) {
        setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
      }
      if (rolesRes && rolesRes.data) {
        setRoles(Array.isArray(rolesRes.data) ? rolesRes.data : []);
      }
    } catch (err) {
      console.error('Failed to load project members or roles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) {
      fetchMembersAndRoles();
    }
  }, [projectId]);

  const openAddMemberModal = () => {
    setIsAddModalOpen(true);
    setSearchEmail('');
    setSearchingUser(false);
    setFoundUser(null);
    setUnregisteredEmail('');
    setSearchError('');
    setCandidateSearch('');
    setSelectedRoleId(roles[1]?.id || roles[0]?.id || '');

    // Nạp danh sách thành viên Không gian làm việc để chọn nhanh
    const wsId = project?.workspaceId;
    if (wsId) {
      setLoadingWorkspaceMembers(true);
      workspaceApi.getMembers(wsId, { size: 100 })
        .then((res) => {
          const list = res?.data?.content || res?.data || [];
          const allWsMembers = Array.isArray(list) ? list : [];
          setWorkspaceMembers(allWsMembers);
          // Nếu còn thành viên trong workspace chưa vào project -> ưu tiên tab 'workspace'
          const remaining = allWsMembers.filter((wm) => !members.some((m) => m.userId === wm.userId));
          setModalTab(remaining.length > 0 ? 'workspace' : 'email');
        })
        .catch((err) => {
          console.warn('Không thể nạp danh sách thành viên workspace:', err);
          setModalTab('email');
        })
        .finally(() => {
          setLoadingWorkspaceMembers(false);
        });
    } else {
      setModalTab('email');
    }
  };

  const handleSearchUser = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = searchEmail.trim();
    if (!cleanEmail) {
      setSearchError('Vui lòng nhập địa chỉ email của người dùng');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setSearchError('Định dạng email không hợp lệ. Vui lòng nhập đúng email (ví dụ: user@example.com)');
      return;
    }

    setSearchingUser(true);
    setSearchError('');
    setFoundUser(null);
    setUnregisteredEmail('');

    try {
      let matchedUser = null;
      try {
        const res = await userApi.getByEmail(cleanEmail, { skipErrorToast: true });
        if (res && res.data) {
          matchedUser = res.data;
        }
      } catch (err) {
        // Fallback sang API search
        try {
          const searchRes = await userApi.search(cleanEmail, { skipErrorToast: true });
          const userList = searchRes?.data || [];
          if (Array.isArray(userList)) {
            matchedUser = userList.find(
              (u) => u.email && u.email.trim().toLowerCase() === cleanEmail.toLowerCase()
            );
          }
        } catch (searchErr) {
          // ignore fallback err
        }
      }

      if (!matchedUser) {
        setUnregisteredEmail(cleanEmail);
        return;
      }

      // Đảm bảo 100% email phải khớp chính xác
      if (!matchedUser.email || matchedUser.email.trim().toLowerCase() !== cleanEmail.toLowerCase()) {
        setSearchError('Không tìm thấy người dùng nào khớp 100% email này.');
        return;
      }

      // user id toàn hệ thống là Keycloak sub; identity trả users.id riêng kèm keycloakId
      const userSub = matchedUser.keycloakId || matchedUser.id;

      // Kiểm tra xem đã là thành viên trong dự án chưa
      const isAlreadyMember = members.some((m) => m.userId === userSub);
      if (isAlreadyMember) {
        setSearchError('Người dùng này đã là thành viên của dự án.');
        return;
      }

      setFoundUser({ ...matchedUser, id: userSub });
    } catch (err) {
      console.error('Lỗi khi tìm kiếm người dùng:', err);
      setSearchError('Đã có lỗi xảy ra khi tìm kiếm người dùng. Vui lòng thử lại.');
    } finally {
      setSearchingUser(false);
    }
  };

  const handleAddMemberSubmit = async (e) => {
    e.preventDefault();
    if (!foundUser && !unregisteredEmail) {
      toast.error('Vui lòng tìm và xác nhận người dùng qua email trước');
      return;
    }
    if (!selectedRoleId) {
      toast.error('Vui lòng chọn vai trò cho thành viên');
      return;
    }

    try {
      setAddingMember(true);
      const res = await projectApi.addMember(projectId, foundUser
        ? { userId: foundUser.id, roleId: selectedRoleId }
        : { email: unregisteredEmail, roleId: selectedRoleId });

      toast.success(res?.data?.pendingSignup
        ? 'Đã gửi email mời đăng ký. Lời mời có hiệu lực 7 ngày.'
        : 'Đã gửi lời mời. Người được mời cần chấp nhận để trở thành thành viên.');
      setIsAddModalOpen(false);
      setInviteTick((t) => t + 1);
      fetchMembersAndRoles();
      if (onMembersUpdated) onMembersUpdated();
    } catch (err) {
      console.error('Failed to add member:', err);
    } finally {
      setAddingMember(false);
    }
  };

  const [confirmRemove, setConfirmRemove] = useState(null);

  const handleRoleChange = async (userId, newRoleId) => {
    try {
      await projectApi.updateMemberRole(projectId, userId, newRoleId);
      toast.success('Đã cập nhật vai trò thành viên thành công!');
      fetchMembersAndRoles();
    } catch (err) {
      console.error('Failed to update member role:', err);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (userId === project?.leadUserId) {
      toast.error('Không thể xóa Trưởng dự án khỏi dự án');
      return;
    }

    try {
      await projectApi.removeMember(projectId, userId);
      toast.success('Đã xóa thành viên khỏi dự án');
      setConfirmRemove(null);
      fetchMembersAndRoles();
      if (onMembersUpdated) onMembersUpdated();
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  const filteredMembers = members.filter((m) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const matchName = m.fullName?.toLowerCase().includes(term);
    const matchUsername = m.username?.toLowerCase().includes(term);
    const matchEmail = m.email?.toLowerCase().includes(term);
    const matchRole = m.roleName?.toLowerCase().includes(term)
      || roleLabel(m.roleName)?.toLowerCase().includes(term);
    return matchName || matchUsername || matchEmail || matchRole;
  });

  // Tính toán danh sách thành viên trong Workspace chưa tham gia dự án
  const availableCandidates = (workspaceMembers || []).filter(
    (wm) => !(members || []).some((m) => m.userId === wm.userId)
  );

  const filteredCandidates = availableCandidates.filter((c) => {
    if (!candidateSearch.trim()) return true;
    const q = candidateSearch.toLowerCase();
    return (
      (c.fullName && c.fullName.toLowerCase().includes(q)) ||
      (c.username && c.username.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  const isFoundUserInWorkspace = Boolean(
    foundUser && (
      foundUser.isInWorkspace ||
      (workspaceMembers || []).some((wm) => wm.userId === foundUser.id)
    )
  );

  return (
    <div style={{ padding: '24px', maxWidth: 1000, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      {/* ─── Header & Action Bar ─── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: '#1B1B1F', margin: '0 0 4px 0' }}>
            Thành viên & Phân quyền Dự án
          </h2>
          <p style={{ fontSize: 13, color: '#6B6F76', margin: 0 }}>
            Quản lý danh sách người dùng được phép truy cập và cấp quyền thao tác nội bộ dự án.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={openAddMemberModal}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 8,
              padding: '8px 16px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: 'none',
            }}
          >
            <UserPlus size={16} />
            <span>Thêm thành viên</span>
          </button>
        )}
      </div>

      {/* ─── Search Toolbar ─── */}
      <div style={{ marginBottom: 16, position: 'relative', maxWidth: 360 }}>
        <Search size={14} color="#6B6F76" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
        <input
          type="text"
          placeholder="Tìm thành viên theo tên, email, vai trò..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            padding: '7px 12px 7px 32px',
            borderRadius: 8,
            border: '1px solid #DCDCE1',
            fontSize: 13,
            color: '#1B1B1F',
            outline: 'none',
            backgroundColor: '#FFFFFF',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* ─── Members List Table ─── */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 10,
          border: '1px solid #E6E6EA',
          overflow: 'hidden',
          boxShadow: 'none',
        }}
      >
        <div style={{ padding: '0 18px' }}>
          <PendingInvitations projectId={projectId} canManage={isAdmin} refreshKey={inviteTick} inset />
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1.5fr 1.5fr 80px',
            padding: '8px 18px',
            backgroundColor: '#FAFAFB',
            borderBottom: '1px solid #E6E6EA',
            fontSize: 12,
            fontWeight: 400,
            color: '#6B6F76',
          }}
        >
          <span>Thành viên</span>
          <span>Email</span>
          <span>Vai trò trong dự án</span>
          <span style={{ textAlign: 'right' }}>Thao tác</span>
        </div>

        {loading ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: '#6B6F76', fontSize: 13 }}>
            Đang tải danh sách thành viên...
          </div>
        ) : filteredMembers.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#6B6F76', fontSize: 13 }}>
            Không tìm thấy thành viên nào.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filteredMembers.map((m) => {
              const isLead = m.userId === project?.leadUserId;
              
              return (
                <Fragment key={m.id || m.userId}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '2fr 1.5fr 1.5fr 80px',
                    padding: '14px 18px',
                    borderBottom: '1px solid #F0F0F3',
                    alignItems: 'center',
                    fontSize: 13,
                    color: '#1B1B1F',
                  }}
                >
                  {/* User Avatar + Name */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        backgroundColor: '#F4F4F7',
                        color: '#3C3F45',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: 13,
                        flexShrink: 0,
                      }}
                    >
                      {m.fullName ? m.fullName.charAt(0).toUpperCase() : (m.username ? m.username.charAt(0).toUpperCase() : 'U')}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{m.fullName || m.username || 'Thành viên'}</span>
                        {isLead && (
                          <span style={{ fontSize: 12, fontWeight: 400, color: '#6B6F76' }}>Trưởng dự án</span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: '#6B6F76' }}>@{m.username || 'user'}</div>
                    </div>
                  </div>

                  {/* Email */}
                  <div style={{ color: '#3C3F45', fontSize: 13 }}>
                    {m.email || '—'}
                  </div>

                  {/* Role Selector / Badge */}
                  <div>
                    {isAdmin && !isLead ? (
                      <CustomSelect
                        value={m.roleId}
                        onChange={(val) => handleRoleChange(m.userId, val)}
                        options={roles.map((r) => ({
                          value: r.id,
                          label: roleLabel(r.name),
                        }))}
                        width={130}
                      />
                    ) : (
                      <span style={{ fontSize: 12, color: '#6B6F76' }}>{roleLabel(m.roleName)}</span>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ textAlign: 'right' }}>
                    {isAdmin && !isLead && (
                      <button
                        onClick={() => setConfirmRemove({ userId: m.userId, name: m.fullName || m.username || 'thành viên này' })}
                        title="Xóa thành viên"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#6B6F76',
                          cursor: 'pointer',
                          padding: 6,
                          borderRadius: 6,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#DCDCE1';
                          e.currentTarget.style.color = '#B42318';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                          e.currentTarget.style.color = '#6B6F76';
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
                {confirmRemove?.userId === m.userId && (
                  <div style={{ padding: '10px 18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, background: '#FDF6F5', borderBottom: '1px solid #ECECEF' }}>
                    <span style={{ flex: '1 1 260px', fontSize: 13, color: '#3C3F45' }}>Xóa {confirmRemove.name} khỏi dự án?</span>
                    <button type="button" onClick={() => setConfirmRemove(null)} style={{ height: 32, padding: '0 12px', border: '1px solid #E6E6EA', borderRadius: 6, background: '#FFFFFF', color: '#1B1B1F', font: '500 13px Inter,system-ui,sans-serif', cursor: 'pointer' }}>Huỷ</button>
                    <button type="button" onClick={() => handleRemoveMember(m.userId)} style={{ height: 32, padding: '0 12px', border: '1px solid #B42318', borderRadius: 6, background: '#B42318', color: '#FFFFFF', font: '500 13px Inter,system-ui,sans-serif', cursor: 'pointer' }}>Xóa</button>
                  </div>
                )}
                </Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Permission Matrix Legend Info Card & Detailed View ─── */}
      <div
        style={{
          marginTop: 24,
          padding: '18px 20px',
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          border: '1px solid #E6E6EA',
          boxShadow: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: '#1B1B1F' }}>
            <Shield size={18} color="#2563EB" />
            <span>Phân quyền chi tiết theo Vai trò</span>
          </div>

          <button
            type="button"
            onClick={() => setShowDetailedMatrix(!showDetailedMatrix)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 6,
              border: '1px solid #DCDCE1',
              backgroundColor: showDetailedMatrix ? '#F4F4F7' : '#FFFFFF',
              color: showDetailedMatrix ? '#2563EB' : '#3C3F45',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span>{showDetailedMatrix ? 'Thu gọn tóm tắt' : 'Xem chi tiết 10 quyền hạn'}</span>
            {showDetailedMatrix ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {/* Summary 3 Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, fontSize: 12, marginBottom: showDetailedMatrix ? 16 : 0 }}>
          <div style={{ padding: 12, backgroundColor: '#F4F4F7', borderRadius: 8, border: '1px solid #DCDCE1' }}>
            <div style={{ fontWeight: 600, color: '#3C3F45', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Quản trị viên</span>
              <span style={{ fontSize: 11, backgroundColor: '#F4F4F7', padding: '1px 6px', borderRadius: 10 }}>10 / 10 quyền</span>
            </div>
            <div style={{ color: '#3C3F45', lineHeight: 1.4 }}>
              Toàn quyền cấu hình dự án, thành viên, quy trình, bảng làm việc, giai đoạn và xóa công việc.
            </div>
          </div>
          <div style={{ padding: 12, backgroundColor: '#F4F4F7', borderRadius: 8, border: '1px solid #DCDCE1' }}>
            <div style={{ fontWeight: 600, color: '#2563EB', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Thành viên</span>
              <span style={{ fontSize: 11, backgroundColor: '#F4F4F7', padding: '1px 6px', borderRadius: 10 }}>6 / 10 quyền</span>
            </div>
            <div style={{ color: '#2563EB', lineHeight: 1.4 }}>
              Xem dự án, tạo công việc, chỉnh sửa, phân công, kéo thả trạng thái và thêm bình luận.
            </div>
          </div>
          <div style={{ padding: 12, backgroundColor: '#FAFAFB', borderRadius: 8, border: '1px solid #E6E6EA' }}>
            <div style={{ fontWeight: 600, color: '#3C3F45', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Người xem</span>
              <span style={{ fontSize: 11, backgroundColor: '#E6E6EA', padding: '1px 6px', borderRadius: 10 }}>1 / 10 quyền</span>
            </div>
            <div style={{ color: '#6B6F76', lineHeight: 1.4 }}>
              Chỉ đọc: Xem danh sách công việc, bảng làm việc và báo cáo mà không thể chỉnh sửa.
            </div>
          </div>
        </div>

        {/* Detailed Permission Matrix Table */}
        {showDetailedMatrix && (
          <div
            style={{
              marginTop: 16,
              borderRadius: 8,
              border: '1px solid #E6E6EA',
              overflow: 'hidden',
              backgroundColor: '#FFFFFF',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '2.5fr 1fr 1fr 1fr',
                padding: '10px 16px',
                backgroundColor: '#F0F0F3',
                borderBottom: '1px solid #E6E6EA',
                fontSize: 12,
                fontWeight: 600,
                color: '#3C3F45',
                letterSpacing: '0.04em',
              }}
            >
              <span>Tên quyền hạn & Mô tả</span>
              <span style={{ textAlign: 'center', color: '#3C3F45' }}>Quản trị viên</span>
              <span style={{ textAlign: 'center', color: '#2563EB' }}>Thành viên</span>
              <span style={{ textAlign: 'center', color: '#3C3F45' }}>Người xem</span>
            </div>

            {PERMISSION_DEFINITIONS.map((group, groupIdx) => (
              <div key={groupIdx}>
                {/* Category Header */}
                <div
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#FAFAFB',
                    borderBottom: '1px solid #E6E6EA',
                    borderTop: groupIdx > 0 ? '1px solid #E6E6EA' : 'none',
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#2563EB',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Sparkles size={13} />
                  <span>{group.category}</span>
                </div>

                {/* Rows */}
                {group.permissions.map((p) => {
                  const hasAdmin = p.roles.includes('ADMINISTRATOR');
                  const hasMember = p.roles.includes('MEMBER');
                  const hasViewer = p.roles.includes('VIEWER');

                  return (
                    <div
                      key={p.key}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '2.5fr 1fr 1fr 1fr',
                        padding: '10px 16px',
                        borderBottom: '1px solid #F0F0F3',
                        alignItems: 'center',
                        fontSize: 12,
                      }}
                    >
                      {/* Permission Name & Desc */}
                      <div>
                        <div style={{ fontWeight: 600, color: '#1B1B1F', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{p.name}</span>
                          <code style={{ fontSize: 10, backgroundColor: '#F0F0F3', padding: '1px 5px', borderRadius: 4, color: '#6B6F76' }}>
                            {p.key}
                          </code>
                        </div>
                        <div style={{ fontSize: 11, color: '#6B6F76', marginTop: 2 }}>{p.desc}</div>
                      </div>

                      {/* Admin Check */}
                      <div style={{ textAlign: 'center' }}>
                        {hasAdmin ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2E9E5B', fontWeight: 600, fontSize: 11 }}>
                            <Check size={14} strokeWidth={2.5} /> Được phép
                          </span>
                        ) : (
                          <span style={{ color: '#DCDCE1' }}>—</span>
                        )}
                      </div>

                      {/* Member Check */}
                      <div style={{ textAlign: 'center' }}>
                        {hasMember ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2E9E5B', fontWeight: 600, fontSize: 11 }}>
                            <Check size={14} strokeWidth={2.5} /> Được phép
                          </span>
                        ) : (
                          <span style={{ color: '#DCDCE1' }}>—</span>
                        )}
                      </div>

                      {/* Viewer Check */}
                      <div style={{ textAlign: 'center' }}>
                        {hasViewer ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2E9E5B', fontWeight: 600, fontSize: 11 }}>
                            <Check size={14} strokeWidth={2.5} /> Được phép
                          </span>
                        ) : (
                          <span style={{ color: '#DCDCE1' }}>—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Thêm thành viên vào dự án ─── */}
      {isAddModalOpen && (
        <ModalShell
          title="Thêm thành viên vào dự án"
          onClose={() => setIsAddModalOpen(false)}
          busy={addingMember}
          zIndex={9999}
          footer={
            <ModalFooter start={foundUser
              ? `Đã chọn: ${foundUser.fullName || foundUser.username || foundUser.email}`
              : unregisteredEmail ? `Gửi email mời tới ${unregisteredEmail}` : 'Chọn hoặc tìm một người dùng'}>
              <SecondaryButton onClick={() => setIsAddModalOpen(false)} disabled={addingMember}>Hủy</SecondaryButton>
              <PrimaryButton type="submit" form="add-member-form" disabled={addingMember || (!foundUser && !unregisteredEmail)}>
                {addingMember ? 'Đang gửi…' : (!foundUser && unregisteredEmail ? 'Gửi email mời' : 'Gửi lời mời')}
              </PrimaryButton>
            </ModalFooter>
          }
        >
          <style>{`
            .pm-cand{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:6px 12px;border:0;border-top:1px solid #ECECEF;background:#FFFFFF;text-align:left;cursor:pointer;font-family:inherit}
            .pm-cand:first-child{border-top:0}
            .pm-cand:hover{background:#F4F4F7}
            .pm-cand[aria-checked="true"]{background:#F4F5FB}
            .pm-cand:focus-visible{outline:2px solid #2563EB;outline-offset:-2px}
          `}</style>
          <form id="add-member-form" onSubmit={handleAddMemberSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <SegmentedTabs
              items={[
                { id: 'workspace', label: `Từ không gian làm việc (${availableCandidates.length})` },
                { id: 'email', label: 'Mời qua email' },
              ]}
              value={modalTab}
              onChange={(id) => {
                setModalTab(id);
                setSearchError('');
              }}
            />

            {modalTab === 'workspace' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {availableCandidates.length > 5 && (
                  <div style={{ position: 'relative' }}>
                    <Search size={13} color="#6B6F76" aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9 }} />
                    <input
                      className="ms-in"
                      type="search"
                      aria-label="Lọc thành viên"
                      value={candidateSearch}
                      onChange={(e) => setCandidateSearch(e.target.value)}
                      placeholder="Lọc theo tên hoặc email"
                      style={{ paddingLeft: 28 }}
                    />
                  </div>
                )}

                {loadingWorkspaceMembers ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', fontSize: 12, color: '#6B6F76' }}>
                    <Loader2 size={14} aria-hidden="true" style={{ animation: 'spin 1s linear infinite' }} />
                    <span>Đang tải…</span>
                  </div>
                ) : availableCandidates.length === 0 ? (
                  <div style={{ padding: '12px 0', fontSize: 12, color: '#6B6F76' }}>
                    Mọi thành viên của không gian làm việc đã ở trong dự án.{' '}
                    <button type="button" onClick={() => setModalTab('email')} style={{ border: 0, background: 'none', padding: 0, color: '#2563EB', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit' }}>
                      Mời qua email
                    </button>
                  </div>
                ) : filteredCandidates.length === 0 ? (
                  <div style={{ padding: '12px 0', fontSize: 12, color: '#6B6F76' }}>Không có ai khớp “{candidateSearch}”.</div>
                ) : (
                  <div role="radiogroup" aria-label="Chọn thành viên" style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #E6E6EA', borderRadius: 8 }}>
                    {filteredCandidates.map((c) => {
                      const isSelected = foundUser?.id === c.userId;
                      const roleText = { OWNER: 'Chủ sở hữu', ADMIN: 'Quản trị', MEMBER: 'Thành viên', GUEST: 'Khách' }[c.role] || c.role || 'Thành viên';
                      const name = c.fullName || c.username || c.email;
                      return (
                        <button
                          key={c.userId}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          className="pm-cand"
                          onClick={() => {
                            if (isSelected) {
                              setFoundUser(null);
                            } else {
                              setUnregisteredEmail('');
                              setFoundUser({
                                id: c.userId,
                                username: c.username,
                                email: c.email,
                                fullName: c.fullName,
                                isInWorkspace: true,
                                workspaceRole: c.role,
                              });
                              setSearchError('');
                            }
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{ width: 28, height: 28, borderRadius: '50%', background: isSelected ? '#2563EB' : '#E8E9EE', color: isSelected ? '#FFFFFF' : '#3C3F45', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0 }}
                          >
                            {isSelected ? <Check size={14} /> : (name || 'U').charAt(0).toUpperCase()}
                          </span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: 'block', fontSize: 13, color: '#1B1B1F', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                            <span style={{ display: 'block', fontSize: 12, color: '#6B6F76', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.email}</span>
                          </span>
                          <span style={{ fontSize: 12, color: '#6B6F76', whiteSpace: 'nowrap', flexShrink: 0 }}>{roleText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {modalTab === 'email' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Field
                  label="Email người dùng"
                  htmlFor="pm-email"
                  required
                  hint="Nhập đúng email. Chưa có tài khoản thì gửi email mời đăng ký."
                  error={searchError}
                >
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="pm-email"
                      className="ms-in"
                      type="email"
                      data-autofocus
                      value={searchEmail}
                      onChange={(e) => {
                        setSearchEmail(e.target.value);
                        setSearchError('');
                        if (foundUser) setFoundUser(null);
                        if (unregisteredEmail) setUnregisteredEmail('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchUser();
                        }
                      }}
                      placeholder="user@example.com"
                      aria-invalid={!!searchError}
                    />
                    <SecondaryButton onClick={handleSearchUser} disabled={searchingUser || !searchEmail.trim()}>
                      {searchingUser ? 'Đang tìm…' : 'Tìm'}
                    </SecondaryButton>
                  </div>
                </Field>

                {foundUser && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #E6E6EA', borderRadius: 8 }}>
                    <span
                      aria-hidden="true"
                      style={{ width: 28, height: 28, borderRadius: '50%', background: '#2563EB', color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0 }}
                    >
                      {(foundUser.fullName || foundUser.username || foundUser.email || 'U').charAt(0).toUpperCase()}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 13, color: '#1B1B1F', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {foundUser.fullName || foundUser.username || foundUser.email}
                      </span>
                      <span style={{ display: 'block', fontSize: 12, color: '#6B6F76', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {foundUser.email} · {isFoundUserInWorkspace ? 'Đã ở trong không gian làm việc' : 'Người dùng mới'}
                      </span>
                    </span>
                    <SecondaryButton
                      onClick={() => {
                        setFoundUser(null);
                        setSearchEmail('');
                      }}
                    >
                      Đổi email
                    </SecondaryButton>
                  </div>
                )}

                {foundUser && !isFoundUserInWorkspace && (
                  <div style={{ fontSize: 12, color: '#6B6F76' }}>
                    Người này sẽ tự được thêm vào không gian làm việc khi chấp nhận lời mời.
                  </div>
                )}

                {!foundUser && unregisteredEmail && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #E6E6EA', borderRadius: 8 }}>
                    <span
                      aria-hidden="true"
                      style={{ width: 28, height: 28, borderRadius: '50%', background: '#E8E9EE', color: '#3C3F45', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0 }}
                    >
                      {unregisteredEmail.charAt(0).toUpperCase()}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 13, color: '#1B1B1F', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {unregisteredEmail}
                      </span>
                      <span style={{ display: 'block', fontSize: 12, color: '#6B6F76' }}>
                        Chưa có tài khoản · gửi email mời đăng ký, hiệu lực 7 ngày
                      </span>
                    </span>
                    <SecondaryButton
                      onClick={() => {
                        setUnregisteredEmail('');
                        setSearchEmail('');
                      }}
                    >
                      Đổi email
                    </SecondaryButton>
                  </div>
                )}
              </div>
            )}

            <Field label="Vai trò trong dự án" required>
              <CustomSelect
                value={selectedRoleId}
                onChange={(val) => setSelectedRoleId(val)}
                options={roles.map((r) => ({
                  value: r.id,
                  label: roleLabel(r.name),
                  sublabel: r.description || '',
                }))}
                placeholder="Chọn vai trò"
              />
            </Field>
          </form>
        </ModalShell>
      )}
    </div>
  );
}
