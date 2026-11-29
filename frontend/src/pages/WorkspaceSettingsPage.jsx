import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { workspaceApi } from '../api/workspaceServiceApi';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWorkspaceRole } from '../hooks/useWorkspaceRole';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Row, PrimaryButton, SecondaryButton, ConfirmBar, Spinner } from '../components/ui/kit.jsx';

/**
 * Route /w/:workspaceId/settings - đổi tên/mô tả workspace và vùng nguy hiểm.
 *
 * Lưu ý về đặt tên route: trước đây /settings là alias trỏ tới ProfilePage.
 * Alias đó đụng khái niệm "cài đặt workspace" nên đã được retire; hồ sơ cá nhân
 * giờ nằm ở /w/:workspaceId/profile.
 */
export default function WorkspaceSettingsPage() {
  const { workspaceId } = useParams();
  const { currentWorkspace, refreshWorkspaces } = useWorkspace();
  const { canManageWorkspace, canDeleteWorkspace, loading: roleLoading } = useWorkspaceRole();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(currentWorkspace?.name || '');
    setDescription(currentWorkspace?.description || '');
  }, [currentWorkspace]);

  const dirty =
    name.trim() !== (currentWorkspace?.name || '') || description.trim() !== (currentWorkspace?.description || '');

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên không được để trống.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      await workspaceApi.update(workspaceId, {
        name: name.trim(),
        description: description.trim() || null,
        avatarUrl: currentWorkspace?.avatarUrl || null,
      });
      await refreshWorkspaces();
      toast.success('Đã lưu thay đổi');
    } catch (err) {
      setError(err.body?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await workspaceApi.delete(workspaceId);
      toast.success('Đã chuyển không gian làm việc vào thùng rác');
      await refreshWorkspaces();
      navigate('/workspaces');
    } catch (err) {
      setError(err.body?.message || err.message);
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  if (roleLoading) {
    return (
      <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 40, fontSize: 13, color: C.muted }}>
        <Spinner /> Đang tải…
      </div>
    );
  }

  if (!canManageWorkspace) {
    return (
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px', fontSize: 13, color: C.muted }}>
        Bạn cần vai trò Quản trị viên trở lên để xem cài đặt không gian làm việc.
      </div>
    );
  }

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '40px 16px 96px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <header>
          <div style={{ fontSize: 12, color: C.muted }}>{currentWorkspace?.name}</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Cài đặt không gian</h1>
        </header>

        <Section title="Thông tin chung">
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <label className="wsx-f">
              Tên
              <input
                className="wsx-in"
                value={name}
                aria-invalid={error && !name.trim() ? 'true' : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                required
              />
            </label>
            <label className="wsx-f">
              Đường dẫn
              <input className="wsx-in" value={currentWorkspace?.slug || ''} disabled />
              <span className="wsx-h">Không đổi được sau khi tạo.</span>
            </label>
            <label className="wsx-f">
              Mô tả
              <textarea className="wsx-in" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} style={{ height: 'auto', padding: '8px 10px', resize: 'vertical' }} />
            </label>
            {error && <div role="alert" style={{ fontSize: 12, color: C.danger }}>{error}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <PrimaryButton type="submit" disabled={saving || !dirty || !name.trim()}>
                {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
              </PrimaryButton>
              {dirty && (
                <SecondaryButton
                  onClick={() => {
                    setName(currentWorkspace?.name || '');
                    setDescription(currentWorkspace?.description || '');
                    setError('');
                  }}
                >
                  Hoàn tác
                </SecondaryButton>
              )}
            </div>
          </form>
        </Section>

        {/* Vùng nguy hiểm: chỉ OWNER. Xóa là SOFT delete nên còn phục hồi được. */}
        {canDeleteWorkspace && (
          <Section title="Xóa không gian">
            <Card>
              <Row>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div>Chuyển vào thùng rác</div>
                  <div style={{ fontSize: 12, color: C.muted }}>Dự án và công việc bên trong sẽ không truy cập được. Danh sách thành viên được giữ để phục hồi.</div>
                </div>
                <SecondaryButton danger onClick={() => setConfirmDelete(true)}>
                  Xóa
                </SecondaryButton>
              </Row>
              {confirmDelete && (
                <ConfirmBar
                  text={`Chuyển "${currentWorkspace?.name || 'không gian này'}" vào thùng rác?`}
                  actionLabel="Xóa không gian"
                  busy={deleting}
                  onCancel={() => setConfirmDelete(false)}
                  onConfirm={handleDelete}
                />
              )}
            </Card>
          </Section>
        )}
      </div>
      <style>{`
        .wsx-f{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}
        .wsx-h{font-size:12px;font-weight:400;color:${C.muted}}
        .wsx-in{height:36px;width:100%;padding:0 10px;border:1px solid #DCDCE1;border-radius:6px;font:14px Inter,system-ui,sans-serif;color:${C.text};background:#fff;box-sizing:border-box}
        .wsx-in:disabled{background:#F4F4F7;color:${C.muted}}
        .wsx-in[aria-invalid="true"]{border-color:${C.danger}}
        .wsx-in:focus-visible{outline:2px solid ${C.accent};outline-offset:-1px}
      `}</style>
    </div>
  );
}
