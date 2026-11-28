import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { C } from '../ui/tokens.js';

const laneName = (name) => {
  if (name === 'Không thuộc Epic nào') return 'Không thuộc hạng mục lớn nào';
  if (name === 'Epic') return 'Hạng mục lớn';
  return name;
};

/** Một làn ngang trên bảng, gấp / mở được bằng bàn phím. */
export default function BoardSwimlane({ lane, children }) {
  const [open, setOpen] = useState(true);

  return (
    <div style={{ marginBottom: 14 }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          height: 32,
          padding: '0 8px',
          border: 0,
          borderBottom: `1px solid ${C.divider}`,
          background: 'transparent',
          marginBottom: 8,
          cursor: 'pointer',
          font: 'inherit',
          color: C.text,
          textAlign: 'left',
        }}
      >
        {open ? <ChevronDown size={14} color={C.muted} aria-hidden="true" /> : <ChevronRight size={14} color={C.muted} aria-hidden="true" />}
        <span style={{ fontSize: 13, fontWeight: 600 }}>{laneName(lane.name)}</span>
        <span style={{ fontSize: 12, color: C.muted }}>{lane.cardCount ?? 0}</span>
        {lane.unsupported && (
          <span title="Chiến lược phân luồng này chưa được hỗ trợ" style={{ marginLeft: 6, fontSize: 12, color: '#B45309' }}>
            Chưa hỗ trợ
          </span>
        )}
      </button>
      {open && children}
    </div>
  );
}
