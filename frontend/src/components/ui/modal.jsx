import { useEffect, useId, useRef } from 'react';
import { X, AlertTriangle, AlertCircle } from 'lucide-react';
import { C } from './tokens.js';
import { Spinner, PrimaryButton, SecondaryButton } from './kit.jsx';

/* ───────────────────────── Ngăn xếp modal ─────────────────────────
 * Esc chỉ đóng lớp trên cùng; khoá cuộn nền một lần cho cả chồng modal. */
const stack = [];
let lockCount = 0;
let prevOverflow = '';

function lockScroll() {
  if (lockCount === 0) {
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  lockCount += 1;
}
function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) document.body.style.overflow = prevOverflow;
}


/** Màu theo mức nghiêm trọng của modal: danger (không hoàn tác được), warning (ảnh hưởng nhiều dữ liệu). */
const TONES = {
  danger: { color: C.danger, bg: C.dangerBg, headBg: '#FBEAE8', border: C.dangerBorder, Icon: AlertTriangle },
  warning: { color: C.warn, bg: C.warnBg, headBg: '#FBF1E0', border: C.warnBorder, Icon: AlertCircle },
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const MODAL_WIDTH = { sm: 420, md: 480, lg: 640, xl: 960, xxl: 1160 };

/**
 * Khung modal chuẩn (DESIGN.md mục 11): lớp phủ rgba(20,20,26,0.32), panel trắng viền 1px bo 10,
 * không đổ bóng, cách mép trên 12vh. Có role="dialog", Esc đóng, khoá cuộn nền, giữ Tab trong modal
 * và trả focus về phần tử đã mở.
 *
 * header     : thay header mặc định bằng nút tự dựng (vd. header + tab), nằm ngoài vùng cuộn.
 * tone       : 'danger' | 'warning': header có icon và nền theo mức nghiêm trọng (dùng cho thao tác nguy hiểm).
 * title      : tiêu đề header 14px/600 kèm nút đóng. Bỏ trống nếu nội dung tự vẽ header (dùng `ModalHeader`).
 * size       : 'sm' | 'md' (mặc định) | 'lg' | 'xl' | 'xxl', hoặc số px.
 * bodyStyle  : ghi đè style vùng thân (vd. flex để nội dung tự chia cột và cuộn riêng).
 * fill       : modal cao hết cỡ cho phép (dùng với nội dung nhiều tab).
 * closeOnBackdrop : bấm ra ngoài để đóng (mặc định true).
 * busy       : đang xử lý, chặn Esc / bấm ra ngoài.
 * padded     : thân có padding 16px (mặc định true).
 * footer     : phần chân (thường là <ModalFooter>).
 */
export default function ModalShell({
  title,
  header,
  onClose,
  size = 'md',
  width,
  children,
  footer,
  busy = false,
  closeOnBackdrop = true,
  padded = true,
  top = '12vh',
  fill = false,
  bodyStyle,
  zIndex = 1000,
  labelledBy,
  tone,
}) {
  const panelRef = useRef(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  const downOnBackdrop = useRef(false);

  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    const token = {};
    stack.push(token);
    lockScroll();
    const opener = document.activeElement;

    const panel = panelRef.current;
    const first = panel?.querySelector('[data-autofocus]') || panel?.querySelector('input:not([disabled]),textarea:not([disabled]),select:not([disabled])');
    if (first) first.focus();
    else panel?.focus();

    const onKey = (e) => {
      if (stack[stack.length - 1] !== token) return;
      if (e.key === 'Escape') {
        // Ô nhập tự xử lý Esc (vd. sửa tên tại chỗ) thì không đóng modal.
        if (e.target?.closest?.('[data-esc-own]')) return;
        if (busyRef.current) return;
        e.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (e.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (items.length === 0) {
          e.preventDefault();
          return;
        }
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === firstEl || document.activeElement === panel)) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);

    return () => {
      document.removeEventListener('keydown', onKey, true);
      const i = stack.indexOf(token);
      if (i >= 0) stack.splice(i, 1);
      unlockScroll();
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, []);

  const maxWidth = width ?? (typeof size === 'number' ? size : MODAL_WIDTH[size] || MODAL_WIDTH.md);
  const labelId = labelledBy || (title ? titleId : undefined);

  return (
    <div
      onMouseDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (closeOnBackdrop && !busy && downOnBackdrop.current && e.target === e.currentTarget) onClose?.();
        downOnBackdrop.current = false;
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        background: 'rgba(20, 20, 26, 0.32)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: `${top} 16px 16px`,
        boxSizing: 'border-box',
        overflowY: 'auto',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: C.text,
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        tabIndex={-1}
        style={{
          width: '100%',
          maxWidth,
          maxHeight: `calc(100vh - ${top} - 16px)`,
          height: fill ? `calc(100vh - ${top} - 16px)` : undefined,
          background: '#FFFFFF',
          border: `1px solid ${tone && TONES[tone] ? TONES[tone].border : C.border}`,
          borderTop: tone && TONES[tone] ? `3px solid ${TONES[tone].color}` : undefined,
          borderRadius: 10,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          outline: 'none',
          fontSize: 13,
          lineHeight: 1.45,
        }}
      >
        <style>{`
          .ms-x{width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
          .ms-x:hover:not(:disabled){background:#F4F4F7}
          .ms-x:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
          .ms-in{height:32px;width:100%;box-sizing:border-box;padding:0 10px;border:1px solid #DCDCE1;border-radius:6px;background:#FFFFFF;color:${C.text};font:13px Inter,system-ui,sans-serif}
          textarea.ms-in{height:auto;padding:8px 10px;resize:vertical;line-height:1.45}
          .ms-in:focus-visible{outline:2px solid ${C.accent};outline-offset:-1px}
          .ms-in:disabled{background:#F4F4F7;color:${C.muted}}
          .ms-in[aria-invalid="true"]{border-color:${C.danger}}
        `}</style>
        {header}
        {!header && title && <ModalHeader id={titleId} title={title} onClose={onClose} disabled={busy} tone={tone} />}
        <div style={{ padding: padded ? 16 : 0, overflowY: 'auto', flex: 1, minHeight: 0, ...bodyStyle }}>{children}</div>
        {footer}
      </div>
    </div>
  );
}

/** Header 14px/600, nút đóng bên phải, đường kẻ dưới. `sub` là một dòng gợi ý 12px. */
export function ModalHeader({ id, title, sub, onClose, disabled, leading, tone }) {
  const t = tone ? TONES[tone] : null;
  const Icon = t?.Icon;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 8px 8px 16px', minHeight: 48, borderBottom: `1px solid ${t ? t.border : C.divider}`, background: t ? t.headBg : undefined, flexShrink: 0 }}>
      {leading}
      {Icon && <Icon size={16} color={t.color} aria-hidden="true" style={{ flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div id={id} style={{ fontSize: 14, fontWeight: 600, color: t ? t.color : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        {sub && <div style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</div>}
      </div>
      {onClose && (
        <button type="button" className="ms-x" aria-label="Đóng" onClick={onClose} disabled={disabled}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Dải cảnh báo trong thân modal: nói rõ hậu quả. tone mặc định 'danger'. */
export function ModalNotice({ tone = 'danger', children }) {
  const t = TONES[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'note'} style={{ display: 'flex', gap: 10, padding: '10px 12px', borderRadius: 8, background: t.bg, border: `1px solid ${t.border}`, fontSize: 13, lineHeight: 1.5, color: C.textSoft }}>
      <t.Icon size={16} color={t.color} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

/** Nút hành động theo mức nghiêm trọng: nền đặc màu danger / warning, chữ trắng. */
export function ToneButton({ tone = 'danger', disabled, children, ...rest }) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      disabled={disabled}
      style={{ height: 32, padding: '0 14px', borderRadius: 6, border: `1px solid ${t.color}`, background: t.color, color: '#FFFFFF', fontSize: 13, fontWeight: 500, fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1 }}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Chân modal: nút căn phải, đường kẻ trên. `start` là phần bên trái (ghi chú, nút phụ). */
export function ModalFooter({ children, start }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderTop: `1px solid ${C.divider}`, flexShrink: 0 }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: C.muted }}>{start}</div>
      {children}
    </div>
  );
}

/** Nhãn 12px muted trên ô nhập; `hint` là dòng gợi ý hoặc lỗi 12px bên dưới. */
export function Field({ label, htmlFor, required, hint, error, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {label && (
        <label htmlFor={htmlFor} style={{ fontSize: 12, color: C.muted }}>
          {label}
          {required && <span aria-hidden="true" style={{ color: C.danger }}> *</span>}
        </label>
      )}
      {children}
      {(error || hint) && (
        <div role={error ? 'alert' : undefined} style={{ fontSize: 12, color: error ? C.danger : C.muted }}>{error || hint}</div>
      )}
    </div>
  );
}

/** Trạng thái tải / rỗng / lỗi: một dòng chữ nhỏ. */
export function InlineStatus({ loading, error, empty, onRetry }) {
  if (!loading && !error && !empty) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', fontSize: 12, color: error ? C.danger : C.muted }}>
      {loading && <Spinner size={14} />}
      <span>{loading ? 'Đang tải…' : error || empty}</span>
      {error && onRetry && (
        <button type="button" onClick={onRetry} style={{ border: 0, background: 'none', color: C.accent, cursor: 'pointer', fontSize: 12, padding: 0, fontFamily: 'inherit' }}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export { PrimaryButton, SecondaryButton };
