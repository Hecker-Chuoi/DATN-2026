import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useNotifications } from './NotificationContext.jsx';
import { CATEGORY_META } from './notificationFormat.jsx';
import { C } from '../components/ui/tokens.js';
import { Section, Card, Row, Switch } from '../components/ui/kit.jsx';

const CATEGORY_ORDER = ['TASK', 'APPROVAL', 'COMMENT', 'REMINDER', 'DEPENDENCY', 'SPRINT', 'MEMBER', 'PROJECT', 'CONTRIBUTION'];

/**
 * Cài đặt thông báo: bật / tắt từng nhóm ở hai kênh (Trong ứng dụng, Email) và danh sách dự án đang tắt tiếng.
 * Đổi là lưu ngay. Một số loại quan trọng luôn hiện trong chuông (ghi rõ dưới từng nhóm).
 */
export default function NotificationSettings({ projectNames = {} }) {
  const { preferences, loadPreferences, savePreference, unmuteProject } = useNotifications();

  useEffect(() => {
    loadPreferences(true);
  }, [loadPreferences]);

  if (!preferences) {
    return (
      <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '16px 0', color: C.muted, fontSize: 13 }}>
        <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Đang tải cài đặt…
      </div>
    );
  }

  const byCategory = Object.fromEntries((preferences.categories || []).map((c) => [c.category, c]));
  const muted = preferences.mutedProjects || [];
  const cols = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px 72px', alignItems: 'center', gap: 4 };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      <Section title="Nhóm thông báo">
        <Card>
          <div style={{ ...cols, padding: '8px 14px', borderBottom: `1px solid ${C.divider}`, fontSize: 12, color: C.muted }}>
            <span>Nhóm</span>
            <span style={{ textAlign: 'center' }}>Trong ứng dụng</span>
            <span style={{ textAlign: 'center' }}>Email</span>
          </div>
          {CATEGORY_ORDER.filter((c) => byCategory[c]).map((c, idx) => {
            const pref = byCategory[c];
            const meta = CATEGORY_META[c];
            return (
              <div key={c} data-category={c} style={{ ...cols, padding: '8px 14px', minHeight: 48, borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                <div style={{ minWidth: 0 }}>
                  <div>{meta.label}</div>
                  {pref.inAppLocked ? (
                    <div style={{ fontSize: 12, color: C.muted }}>Luôn hiện trong chuông vì liên quan quyền truy cập của bạn</div>
                  ) : (
                    pref.alwaysInApp?.length > 0 && (
                      <div style={{ fontSize: 12, color: C.muted }}>Vẫn luôn hiện: {pref.alwaysInApp.join(', ')}</div>
                    )
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  {pref.inAppLocked ? (
                    <span title="Không tắt được" style={{ fontSize: 12, color: C.muted }}>Luôn bật</span>
                  ) : (
                    <Switch checked={pref.inApp} label={`${meta.label}: trong ứng dụng`} onChange={() => savePreference(c, { inApp: !pref.inApp })} />
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  {pref.emailAvailable ? (
                    <Switch checked={pref.email} label={`${meta.label}: email`} onChange={() => savePreference(c, { email: !pref.email })} />
                  ) : (
                    <span title="Nhóm này không gửi email" style={{ color: C.idle }}>—</span>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      </Section>

      <Section title="Dự án đã tắt thông báo">
        <div style={{ fontSize: 12, color: C.muted }}>
          Vẫn nhận thông báo gửi đích danh cho bạn (được giao việc, được nhắc tên, trả lời bình luận). Tắt hoặc bật bằng biểu tượng chuông ở đầu trang dự án.
        </div>
        {muted.length === 0 ? (
          <div data-testid="no-muted-projects" style={{ fontSize: 13, color: C.muted }}>Chưa tắt thông báo dự án nào.</div>
        ) : (
          <Card>
            <div role="list">
              {muted.map((m, idx) => (
                <div key={m.projectId} role="listitem" data-project-id={m.projectId} style={{ borderTop: idx ? `1px solid ${C.divider}` : 0 }}>
                  <Row>
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {projectNames[m.projectId] || m.projectName || 'Dự án'}
                    </span>
                    <button
                      type="button"
                      onClick={() => unmuteProject(m.projectId)}
                      style={{ height: 32, padding: '0 12px', border: '1px solid #DCDCE1', borderRadius: 6, background: '#FFFFFF', font: '500 13px Inter,system-ui,sans-serif', color: C.text, cursor: 'pointer' }}
                    >
                      Bật lại
                    </button>
                  </Row>
                </div>
              ))}
            </div>
          </Card>
        )}
      </Section>
    </div>
  );
}
