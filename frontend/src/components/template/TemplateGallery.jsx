import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { templateApi } from '../../api.js';
import { TEMPLATE_CATEGORIES, categoryToken, PROJECT_TYPE_LABELS } from '../../constants/templateConstants.js';
import { C } from '../ui/tokens.js';

/**
 * Thư viện dự án mẫu trong workspace hiện tại. Bấm vào một thẻ → onPreview(template) để mở modal xem trước.
 */
export default function TemplateGallery({ workspaceId, selectedId, onPreview }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    templateApi
      .list({ workspaceId: workspaceId || undefined })
      .then((res) => {
        if (!cancelled) setTemplates(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const presentCategories = useMemo(
    () => Object.keys(TEMPLATE_CATEGORIES).filter((c) => templates.some((t) => (t.templateCategory || 'OTHER') === c)),
    [templates]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (category !== 'ALL' && (t.templateCategory || 'OTHER') !== category) return false;
      if (!q) return true;
      return [t.name, t.key, t.description].some((v) => v && v.toLowerCase().includes(q));
    });
  }, [templates, category, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <style>{`
        .tg-in{height:32px;width:100%;box-sizing:border-box;padding:0 10px 0 28px;border:1px solid #DCDCE1;border-radius:6px;font:13px Inter,system-ui,sans-serif;color:${C.text}}
        .tg-in:focus-visible,.tg-chip:focus-visible,.tg-card:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
        .tg-chip{height:28px;padding:0 10px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.muted};font:13px Inter,system-ui,sans-serif;cursor:pointer}
        .tg-chip:hover{background:#F4F4F7}
        .tg-chip[aria-pressed="true"]{background:#F0F0F3;color:${C.text};font-weight:500;border-color:#DCDCE1}
        .tg-card{text-align:left;padding:12px 14px;border:1px solid ${C.border};border-radius:8px;background:#FFFFFF;cursor:pointer;display:flex;flex-direction:column;gap:6px;font-family:inherit}
        .tg-card:hover{background:#F4F4F7}
        .tg-card[aria-pressed="true"]{border-color:${C.accent};background:#F4F5FB}
      `}</style>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <label style={{ position: 'relative', flex: '1 1 220px' }}>
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Tìm mẫu</span>
          <Search size={13} aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9, color: C.muted }} />
          <input type="search" className="tg-in" placeholder="Tìm theo tên, mã, mô tả…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div role="group" aria-label="Lọc theo phân loại" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button type="button" className="tg-chip" aria-pressed={category === 'ALL'} onClick={() => setCategory('ALL')}>Tất cả</button>
          {presentCategories.map((c) => (
            <button key={c} type="button" className="tg-chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {categoryToken(c).label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ fontSize: 12, color: C.muted }}>Đang tải…</div>
      ) : visible.length === 0 ? (
        <div style={{ padding: '24px 0', fontSize: 12, color: C.muted }}>
          {templates.length > 0
            ? 'Không có mẫu phù hợp bộ lọc.'
            : 'Không gian làm việc chưa có dự án mẫu nào. Dùng “Lưu thành mẫu” trong menu của một dự án để tạo.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
          {visible.map((t) => (
            <TemplateCard key={t.id} template={t} selected={t.id === selectedId} onClick={() => onPreview(t)} />
          ))}
        </div>
      )}
    </div>
  );
}

function TemplateCard({ template, selected, onClick }) {
  const cat = categoryToken(template.templateCategory);
  const typeLabel = PROJECT_TYPE_LABELS[template.projectType] || template.projectType;
  const meta = [
    `${template.workItemTypeCount ?? 0} loại`,
    `${template.sprintCount ?? 0} giai đoạn`,
    `${template.workItemCount ?? 0} việc`,
    template.timelineSpanDays != null ? `${template.timelineSpanDays} ngày` : null,
  ].filter(Boolean).join(' · ');

  return (
    <button type="button" className="tg-card" aria-pressed={selected} onClick={onClick} title="Xem trước mẫu">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{template.name}</span>
        <span style={{ fontSize: 12, color: C.muted, flexShrink: 0 }}>{template.key}</span>
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>{cat.label} · {typeLabel} · {template.usageCount || 0} lượt dùng</div>
      <div
        style={{ fontSize: 12, color: C.textSoft, lineHeight: 1.4, minHeight: 34, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
      >
        {template.description || 'Không có mô tả'}
      </div>
      <div style={{ fontSize: 12, color: C.muted, borderTop: `1px solid ${C.divider}`, paddingTop: 6 }}>{meta}</div>
    </button>
  );
}
