import { Loader2, MoreHorizontal } from 'lucide-react';
import { C, buttonBase } from './tokens.js';

/* Bộ thành phần giao diện tối giản dùng chung (xem frontend/DESIGN.md). */

export function Section({ title, aside, dimmed, children }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: dimmed ? 0.45 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <h2 style={{ margin: 0, flex: 1, fontSize: 12, fontWeight: 500, color: C.muted }}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Card({ children }) {
  return (
    <div style={{ position: 'relative', border: `1px solid ${C.border}`, borderRadius: 8, display: 'flex', flexDirection: 'column' }}>
      {children}
    </div>
  );
}

export function Row({ children, wrap }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', minHeight: 44, boxSizing: 'border-box', flexWrap: wrap ? 'wrap' : undefined }}>
      {children}
    </div>
  );
}

export function StatusDot({ color, title, children }) {
  return (
    <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color }} />
      {children}
    </span>
  );
}


export function PrimaryButton({ disabled, children, ...rest }) {
  return (
    <button
      type="button"
      disabled={disabled}
      style={{ ...buttonBase, border: `1px solid ${C.accent}`, background: C.accent, color: '#FFFFFF', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.7 : 1 }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ disabled, danger, children, ...rest }) {
  return (
    <button
      type="button"
      disabled={disabled}
      style={{ ...buttonBase, padding: '0 12px', border: '1px solid #DCDCE1', background: '#FFFFFF', color: danger ? C.danger : C.text, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1 }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Switch({ checked, disabled, label, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      style={{ flexShrink: 0, width: 44, height: 32, padding: 0, border: 0, background: 'transparent', cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <span style={{ position: 'relative', width: 30, height: 18, borderRadius: 9, background: checked ? C.accent : '#D5D6DC', transition: 'background 0.15s ease', display: 'block' }}>
        <span style={{ position: 'absolute', top: 2, left: checked ? 14 : 2, width: 14, height: 14, borderRadius: '50%', background: '#FFFFFF', transition: 'left 0.15s ease', display: 'block' }} />
      </span>
    </button>
  );
}

export function Menu({ label, open, onToggle, items }) {
  return (
    <div data-gh-menu style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={onToggle}
        style={{ width: 32, height: 32, borderRadius: 6, border: 0, background: open ? '#F1F1F4' : 'transparent', color: C.muted, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div
          role="menu"
          style={{ position: 'absolute', right: 0, top: 36, zIndex: 20, width: 200, background: '#FFFFFF', border: `1px solid ${C.border}`, borderRadius: 8, padding: 4, display: 'flex', flexDirection: 'column' }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={item.onClick}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#F4F4F7')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              style={{ textAlign: 'left', height: 32, padding: '0 10px', border: 0, borderRadius: 6, background: 'transparent', fontSize: 13, fontFamily: 'inherit', color: item.danger ? C.danger : C.text, cursor: 'pointer' }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ConfirmBar({ text, actionLabel, busy, onCancel, onConfirm }) {
  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: '10px 14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, background: C.dangerBg, borderRadius: '0 0 8px 8px' }}>
      <span style={{ flex: '1 1 260px', fontSize: 13, color: C.textSoft }}>{text}</span>
      <button
        type="button"
        onClick={onCancel}
        disabled={busy}
        style={{ ...buttonBase, padding: '0 12px', border: `1px solid ${C.border}`, background: '#FFFFFF', color: C.text, cursor: 'pointer' }}
      >
        Huỷ
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy}
        style={{ ...buttonBase, padding: '0 12px', border: `1px solid ${C.danger}`, background: C.danger, color: '#FFFFFF', cursor: busy ? 'not-allowed' : 'pointer' }}
      >
        {busy && <Spinner />}
        {actionLabel}
      </button>
    </div>
  );
}

/** Vòng tải 14px (keyframes `spin` nằm ở index.css). */
export function Spinner({ size = 14 }) {
  return <Loader2 size={size} aria-hidden="true" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} />;
}
