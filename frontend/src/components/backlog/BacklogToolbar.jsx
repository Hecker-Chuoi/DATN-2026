import { Search, X } from 'lucide-react';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import CustomSelect from '../common/CustomSelect.jsx';
import { C } from '../ui/tokens.js';

/**
 * Thanh công cụ Kho việc: tìm kiếm, lọc theo hạng mục lớn, lọc theo người thực hiện (bấm avatar),
 * và các bộ lọc nhanh. Toàn bộ lọc chạy ở phía client trên dữ liệu đã nạp.
 */
export default function BacklogToolbar({ filters, onChange, epics = [], members = [], currentUserId }) {
  const set = (patch) => onChange({ ...filters, ...patch });
  const hasAny = filters.q || filters.epicId || filters.assigneeIds?.length || filters.onlyMine || filters.recentlyUpdated || filters.sortPriority;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0 14px 0', flexWrap: 'wrap' }}>
      <style>{`
        .bt-in{height:32px;width:100%;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text};box-sizing:border-box}
        .bt-chip{height:28px;padding:0 10px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .bt-chip:hover:not(:disabled){background:#F4F4F7}
        .bt-chip[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500;border-color:#DCDCE1}
        .bt-chip:disabled{opacity:.5;cursor:not-allowed}
        .bt-av{width:28px;height:28px;border-radius:50%;border:0;color:#FFFFFF;font:600 11px Inter,system-ui,sans-serif;cursor:pointer}
        .bt-in:focus-visible,.bt-chip:focus-visible,.bt-av:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
        .bt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
      `}</style>

      <label style={{ position: 'relative', width: 230, maxWidth: '100%' }}>
        <span className="bt-sr">Tìm công việc</span>
        <Search size={13} aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9, color: C.muted }} />
        <input type="search" className="bt-in" value={filters.q || ''} onChange={(e) => set({ q: e.target.value })} placeholder="Tìm theo mã hoặc tiêu đề…" />
      </label>

      <CustomSelect
        value={filters.epicId || ''}
        onChange={(val) => set({ epicId: val || null })}
        options={[
          { value: '', label: 'Tất cả hạng mục lớn' },
          ...epics.map((e) => ({ value: e.id, label: `${e.code} — ${e.summary}` })),
        ]}
        width={220}
        placeholder="Tất cả hạng mục lớn"
      />

      {members.length > 0 && (
        <div role="group" aria-label="Lọc theo người thực hiện" style={{ display: 'flex', alignItems: 'center' }}>
          {members.slice(0, 6).map((m, i) => {
            const uid = m.userId || m.id;
            const name = m.fullName || m.username || m.name || '';
            const selected = filters.assigneeIds?.includes(uid);
            return (
              <button
                key={uid}
                type="button"
                className="bt-av"
                title={name}
                aria-label={`Lọc theo ${name || 'thành viên'}`}
                aria-pressed={!!selected}
                onClick={() => {
                  const cur = filters.assigneeIds || [];
                  set({ assigneeIds: selected ? cur.filter((x) => x !== uid) : [...cur, uid] });
                }}
                style={{
                  marginLeft: i === 0 ? 0 : -6,
                  zIndex: 10 - i,
                  backgroundColor: getAvatarColor(name || uid),
                  boxShadow: selected ? `0 0 0 2px ${C.accent}` : '0 0 0 2px #FFFFFF',
                }}
              >
                {getInitials(name || '?')}
              </button>
            );
          })}
        </div>
      )}

      <button type="button" className="bt-chip" aria-pressed={!!filters.onlyMine} disabled={!currentUserId} onClick={() => set({ onlyMine: !filters.onlyMine })}>
        Chỉ việc của tôi
      </button>
      <button type="button" className="bt-chip" aria-pressed={!!filters.recentlyUpdated} onClick={() => set({ recentlyUpdated: !filters.recentlyUpdated })}>
        Mới cập nhật
      </button>
      <button type="button" className="bt-chip" aria-pressed={!!filters.sortPriority} onClick={() => set({ sortPriority: !filters.sortPriority })}>
        Sắp theo ưu tiên
      </button>

      {hasAny && (
        <button
          type="button"
          className="bt-chip"
          style={{ border: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => onChange({ q: '', epicId: null, assigneeIds: [], onlyMine: false, recentlyUpdated: false, sortPriority: false })}
        >
          <X size={12} aria-hidden="true" /> Xoá bộ lọc
        </button>
      )}
    </div>
  );
}
