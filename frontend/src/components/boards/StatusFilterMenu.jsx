import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { C } from '../ui/tokens.js';
import { getStatusCategoryDisplayName } from '../../constants/workConstants.js';

const CATEGORIES = ['TODO', 'IN_PROGRESS', 'DONE'];

/**
 * Lọc theo trạng thái, chọn nhiều. Tick một nhóm = tick / bỏ tick mọi trạng thái trong nhóm.
 * `selected` là Set id trạng thái; rỗng = không lọc.
 */
export default function StatusFilterMenu({ statuses, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (ids, checked) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };

  const picked = statuses.filter((s) => selected.has(s.id));
  const label = picked.length === 0 ? 'Tất cả' : picked.length === 1 ? picked[0].name : `${picked.length} đã chọn`;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="bd-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={picked.length ? { background: '#F4F5FB', borderColor: C.accent } : undefined}
      >
        <span style={{ color: C.muted, fontWeight: 400 }}>Trạng thái:</span> {label}
        <ChevronDown size={12} color={C.muted} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="group"
          aria-label="Lọc theo trạng thái"
          style={{ position: 'absolute', left: 0, top: 36, zIndex: 30, width: 260, maxHeight: 360, overflowY: 'auto', background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4 }}
        >
          {CATEGORIES.map((category) => {
            const items = statuses.filter((s) => s.category === category);
            if (items.length === 0) return null;
            const ids = items.map((s) => s.id);
            const count = ids.filter((id) => selected.has(id)).length;
            return (
              <div key={category}>
                <label className="bd-mi" style={{ fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={count === ids.length}
                    ref={(el) => { if (el) el.indeterminate = count > 0 && count < ids.length; }}
                    onChange={(e) => toggle(ids, e.target.checked)}
                  />
                  {getStatusCategoryDisplayName(category)}
                </label>
                {items.map((s) => (
                  <label key={s.id} className="bd-mi" style={{ paddingLeft: 28 }}>
                    <input type="checkbox" checked={selected.has(s.id)} onChange={(e) => toggle([s.id], e.target.checked)} />
                    <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: s.colorHex || C.muted }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
