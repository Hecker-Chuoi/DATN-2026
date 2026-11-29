import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useNotifications } from '../notifications/NotificationContext.jsx';
import NotificationPanel from '../notifications/NotificationPanel.jsx';
import NotificationSettings from '../notifications/NotificationSettings.jsx';
import { CATEGORY_META } from '../notifications/notificationFormat.jsx';
import CustomSelect from '../components/common/CustomSelect.jsx';
import { C } from '../components/ui/tokens.js';
import { SecondaryButton, ConfirmBar } from '../components/ui/kit.jsx';

const CATEGORY_ORDER = ['TASK', 'APPROVAL', 'COMMENT', 'REMINDER', 'DEPENDENCY', 'SPRINT', 'MEMBER', 'PROJECT', 'CONTRIBUTION'];

/**
 * Trang thông báo đầy đủ: lọc theo trạng thái (tab), nhóm và dự án; đánh dấu đã đọc / xoá từng cái,
 * đánh dấu tất cả đã đọc, xoá mọi thông báo đã đọc. Tab "Cài đặt" (?tab=settings): bật / tắt theo nhóm × kênh.
 */
export default function NotificationsPage() {
  const { projects = [] } = useOutletContext() || {};
  const { counts, category, projectId, load, removeAllRead } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmClear, setConfirmClear] = useState(false);
  const tab = searchParams.get('tab') === 'settings' ? 'settings' : 'list';
  const setTab = (t) => setSearchParams(t === 'settings' ? { tab: 'settings' } : {}, { replace: true });
  const projectNames = Object.fromEntries(projects.map((p) => [p.id, p.name]));

  const projectOptions = [
    { value: '', label: 'Tất cả dự án' },
    ...projects.map((p) => ({ value: p.id, label: p.name, sublabel: p.key })),
  ];

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#FFFFFF', color: C.text, fontSize: 14, lineHeight: 1.45 }}>
      <style>{`
        .np-tab{height:28px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .np-tab:hover{background:#F4F4F7}
        .np-tab[aria-selected="true"]{background:#F0F0F3;color:${C.text};font-weight:500}
        .np-chip{height:26px;padding:0 10px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.muted};font:12px Inter,system-ui,sans-serif;cursor:pointer}
        .np-chip:hover{background:#F4F4F7}
        .np-chip[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500;border-color:#DCDCE1}
        .np-tab:focus-visible,.np-chip:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
      `}</style>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px 96px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>
            Thông báo
            {counts.total > 0 && (
              <span style={{ marginLeft: 10, fontSize: 13, fontWeight: 400, color: C.muted }}>
                {counts.total > 99 ? '99+' : counts.total} chưa đọc
              </span>
            )}
          </h1>
          <div role="tablist" aria-label="Thông báo" style={{ display: 'flex', gap: 2, marginLeft: 'auto' }}>
            <button type="button" role="tab" className="np-tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>Danh sách</button>
            <button type="button" role="tab" className="np-tab" aria-selected={tab === 'settings'} onClick={() => setTab('settings')}>Cài đặt</button>
          </div>
        </header>

        {tab === 'settings' ? (
          <NotificationSettings projectNames={projectNames} />
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div role="group" aria-label="Lọc theo nhóm" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                <button type="button" className="np-chip" aria-pressed={!category} onClick={() => load({ category: '' })}>Mọi nhóm</button>
                {CATEGORY_ORDER.map((c) => (
                  <button key={c} type="button" className="np-chip" aria-pressed={category === c} onClick={() => load({ category: category === c ? '' : c })}>
                    {CATEGORY_META[c].label}
                  </button>
                ))}
              </div>
              {projects.length > 0 && (
                <CustomSelect options={projectOptions} value={projectId || ''} onChange={(v) => load({ projectId: v || '' })} width={200} placeholder="Tất cả dự án" />
              )}
            </div>

            <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden', paddingTop: 10 }}>
              <NotificationPanel />
            </div>

            <div style={{ border: confirmClear ? `1px solid ${C.border}` : 0, borderRadius: 8, overflow: 'hidden' }}>
              {confirmClear ? (
                <ConfirmBar
                  text="Xoá tất cả thông báo đã đọc? Thông báo chưa đọc vẫn được giữ lại."
                  actionLabel="Xoá"
                  onCancel={() => setConfirmClear(false)}
                  onConfirm={async () => {
                    await removeAllRead();
                    setConfirmClear(false);
                  }}
                />
              ) : (
                <SecondaryButton onClick={() => setConfirmClear(true)}>Xoá thông báo đã đọc</SecondaryButton>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
