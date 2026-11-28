import { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { userApi } from '../api.js';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Row, StatusDot, SecondaryButton, Spinner } from '../components/ui/kit.jsx';

const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedField, setCopiedField] = useState(null);

  const fetchProfile = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      else setLoading(true);
      setLoadError(false);

      const res = await userApi.me();
      if (res && res.data) {
        setProfile(res.data);
        if (showToast) toast.success('Đã làm mới thông tin tài khoản');
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProfile();
  }, []);

  const handleCopy = async (text, fieldName) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      toast.success(`Đã sao chép ${fieldName.toLowerCase()}`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Không sao chép được. Hãy chọn và sao chép thủ công.');
    }
  };

  const shell = (children) => (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>{children}</div>
    </div>
  );

  if (loading) {
    return shell(
      <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.muted }}>
        <Spinner /> Đang tải…
      </div>,
    );
  }

  if (loadError || !profile) {
    return shell(
      <div role="alert" style={{ fontSize: 13, color: C.danger }}>
        Không tải được thông tin tài khoản.
        <button type="button" onClick={() => fetchProfile()} style={{ marginLeft: 8, border: 0, background: 'none', padding: 0, color: C.accent, font: 'inherit', cursor: 'pointer' }}>
          Thử lại
        </button>
      </div>,
    );
  }

  const displayName = profile.fullName || profile.username || 'Người dùng';
  const isAdmin = (profile.roles || []).includes('ADMIN');
  const active = profile.status === 'ACTIVE';

  return shell(
    <>
      <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: C.muted }}>Tài khoản cá nhân</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{displayName}</h1>
          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12, color: C.muted }}>
            <span>{profile.email || 'Chưa cập nhật email'}</span>
            <span>{isAdmin ? 'Quản trị viên' : 'Thành viên'}</span>
            <StatusDot color={active ? C.ok : C.idle}>{active ? 'Đang hoạt động' : profile.status || '—'}</StatusDot>
          </div>
        </div>
        <SecondaryButton onClick={() => fetchProfile(true)} disabled={refreshing}>
          {refreshing ? <Spinner /> : <RefreshCw size={14} aria-hidden="true" />}
          Làm mới
        </SecondaryButton>
      </header>

      <Section title="Thông tin cá nhân">
        <Card>
          <InfoRow first label="Họ và tên" value={profile.fullName} />
          <InfoRow label="Tên đăng nhập" value={profile.username} />
          <InfoRow label="Họ và tên đệm" value={profile.lastName} />
          <InfoRow label="Tên" value={profile.firstName} />
          <InfoRow label="Email" value={profile.email} />
          <InfoRow label="Ngày tạo tài khoản" value={formatDateTime(profile.createdAt)} />
        </Card>
      </Section>

      <Section title="Định danh và bảo mật">
        <Card>
          <CopyRow first label="Mã người dùng" value={profile.id} copied={copiedField === 'Mã người dùng'} onCopy={() => handleCopy(profile.id, 'Mã người dùng')} />
          <CopyRow label="Mã xác thực" value={profile.keycloakId} copied={copiedField === 'Mã xác thực'} onCopy={() => handleCopy(profile.keycloakId, 'Mã xác thực')} />
        </Card>
        <div style={{ fontSize: 12, color: C.muted }}>Hai mã này dùng khi cần báo lỗi hoặc nhờ quản trị viên hỗ trợ.</div>
      </Section>
    </>,
  );
}

function InfoRow({ label, value, first }) {
  return (
    <div style={{ borderTop: first ? 0 : `1px solid ${C.divider}` }}>
      <Row>
        <span style={{ flex: '0 0 160px', color: C.muted, fontSize: 13 }}>{label}</span>
        <span style={{ flex: 1, minWidth: 0, textAlign: 'right', overflowWrap: 'anywhere' }}>{value || '—'}</span>
      </Row>
    </div>
  );
}

function CopyRow({ label, value, copied, onCopy, first }) {
  return (
    <div style={{ borderTop: first ? 0 : `1px solid ${C.divider}` }}>
      <Row>
        <span style={{ flex: '0 0 160px', color: C.muted, fontSize: 13 }}>{label}</span>
        <code style={{ flex: 1, minWidth: 0, textAlign: 'right', fontSize: 12, color: C.textSoft, wordBreak: 'break-all' }}>{value || '—'}</code>
        <SecondaryButton onClick={onCopy} disabled={!value} aria-label={`Sao chép ${label.toLowerCase()}`}>
          {copied ? 'Đã chép' : 'Sao chép'}
        </SecondaryButton>
      </Row>
    </div>
  );
}
