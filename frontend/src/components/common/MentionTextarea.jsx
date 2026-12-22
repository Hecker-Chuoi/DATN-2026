import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { decodeMentions, encodeMentions, foldText, memberDisplayName } from '../../utils/mentions.jsx';

const MAX_OPTIONS = 6;
const MENU_HEIGHT = 230;
const SEARCH_DELAY = 250;
const ITEM_DOT = { TODO: '#A0A3AA', IN_PROGRESS: '#2563EB', DONE: '#2E9E5B' };

/**
 * Ô nhập có gợi ý nhắc tên: gõ "@" rồi vài chữ để chọn thành viên dự án.
 * Truyền thêm `searchItems` thì gõ "#" rồi mã / tiêu đề để nhắc công việc (mọi cấp: Epic, Story, Task, Sub-task).
 *
 * `value` / `onChange` dùng chuỗi đã mã hoá ("@[Tên](id)", "#[MÃ](id)") để gửi thẳng lên server;
 * trong ô chỉ thấy "@Tên" và "#MÃ". Các thuộc tính còn lại (rows, placeholder, style, autoFocus…) chuyển cho textarea.
 *
 * @param {(keyword: string) => Promise<Array<{id: string, code: string, summary?: string, typeName?: string, statusCategory?: string}>>} [searchItems]
 *   tìm công việc theo từ khoá; bỏ trống thì không bật gợi ý "#"
 */
export default function MentionTextarea({
  value, onChange, members = [], excludeUserId, searchItems, onKeyDown, onBlur, textareaRef, ...rest
}) {
  const localRef = useRef(null);
  const ref = textareaRef || localRef;
  const picked = useRef(new Map()); // tên → id đã chọn trong lần soạn này
  const pickedItems = useRef(new Map()); // mã công việc → id đã chọn trong lần soạn này
  const { text, mentions, items } = useMemo(() => decodeMentions(value), [value]);
  const [query, setQuery] = useState(null); // { kind: '@' | '#', start, q, rect }
  const [active, setActive] = useState(0);
  const [itemResults, setItemResults] = useState({ q: null, list: [] });

  const memberOptions = useMemo(() => {
    if (!query || query.kind !== '@') return [];
    const q = foldText(query.q.trim());
    return members
      .filter((m) => m?.userId && (!excludeUserId || String(m.userId) !== String(excludeUserId)))
      .filter((m) => !q
        || foldText(memberDisplayName(m)).includes(q)
        || foldText(m.username).includes(q)
        || foldText(m.email).startsWith(q))
      .slice(0, MAX_OPTIONS);
  }, [query, members, excludeUserId]);

  const itemQuery = query?.kind === '#' ? query.q.trim() : null;
  const itemOptions = itemQuery !== null && itemResults.q === itemQuery ? itemResults.list.slice(0, MAX_OPTIONS) : [];
  const itemsLoading = itemQuery !== null && itemResults.q !== itemQuery;

  // Tìm công việc: chờ người dùng ngừng gõ rồi mới gọi; kết quả của lần gõ cũ bị bỏ
  useEffect(() => {
    if (itemQuery === null || !searchItems) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const list = await Promise.resolve(searchItems(itemQuery)).catch(() => []);
      if (!cancelled) setItemResults({ q: itemQuery, list: list || [] });
    }, SEARCH_DELAY);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [itemQuery, searchItems]);

  const options = query?.kind === '#' ? itemOptions : memberOptions;
  const open = Boolean(query) && (options.length > 0 || query.kind === '#');
  const selectable = open && options.length > 0;

  // Danh sách gợi ý đặt cố định theo ô nhập; cuộn trang thì đóng cho khỏi lệch chỗ
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.target instanceof Node && e.target.closest?.('[data-mention-menu]')) return;
      setQuery(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const knownMentions = () => {
    const map = new Map(picked.current);
    mentions.forEach((m) => { if (!map.has(m.name)) map.set(m.name, m.id); });
    return map;
  };

  const knownItems = () => {
    const map = new Map(pickedItems.current);
    items.forEach((i) => { if (!map.has(i.code)) map.set(i.code, i.id); });
    return map;
  };

  const encode = (t) => encodeMentions(t, knownMentions(), knownItems());

  const detect = (t, caret) => {
    const before = t.slice(0, caret);
    const start = Math.max(before.lastIndexOf('@'), searchItems ? before.lastIndexOf('#') : -1);
    if (start < 0 || (start > 0 && !/\s/.test(before[start - 1]))) return null;
    const kind = before[start];
    const q = before.slice(start + 1);
    if (q.length > 40 || q.includes('\n') || q.startsWith(' ') || /\s{2,}/.test(q)) return null;
    const done = kind === '@'
      ? picked.current.has(q.trim()) || mentions.some((m) => m.name === q.trim())
      : pickedItems.current.has(q.trim()) || items.some((i) => i.code === q.trim());
    if (done) return null;
    return { kind, start, q };
  };

  const refreshQuery = (t, caret) => {
    const found = detect(t, caret);
    if (!found) {
      setQuery(null);
      return;
    }
    const r = ref.current?.getBoundingClientRect();
    const rect = r ? { left: r.left, top: r.top, bottom: r.bottom, width: r.width } : null;
    if (!query || query.q !== found.q || query.start !== found.start || query.kind !== found.kind) setActive(0);
    setQuery({ ...found, rect });
  };

  const select = (option) => {
    if (!query || !option) return;
    let label;
    if (query.kind === '#') {
      label = option.code;
      pickedItems.current.set(label, option.id);
    } else {
      label = memberDisplayName(option);
      picked.current.set(label, option.userId);
    }
    const caret = ref.current?.selectionStart ?? text.length;
    const before = text.slice(0, query.start);
    const after = text.slice(caret);
    const insert = `${query.kind}${label} `;
    const next = before + insert + (after.startsWith(' ') ? after.slice(1) : after);
    onChange?.(encode(next));
    setQuery(null);
    const pos = before.length + insert.length;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (e) => {
    if (open) {
      if (selectable && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActive((i) => (i + step + options.length) % options.length);
        return;
      }
      if (selectable && (e.key === 'Enter' || e.key === 'Tab')) {
        e.preventDefault();
        select(options[Math.min(active, options.length - 1)]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setQuery(null);
        return;
      }
    }
    onKeyDown?.(e);
  };

  let menuStyle = null;
  if (open && query.rect) {
    const below = window.innerHeight - query.rect.bottom > MENU_HEIGHT;
    menuStyle = {
      position: 'fixed',
      left: query.rect.left,
      width: Math.min(Math.max(query.rect.width, 240), 360),
      ...(below ? { top: query.rect.bottom + 4 } : { bottom: window.innerHeight - query.rect.top + 4 }),
    };
  }

  const rowBase = {
    display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, cursor: 'pointer',
  };

  return (
    <>
      <textarea
        {...rest}
        ref={ref}
        value={text}
        onChange={(e) => {
          onChange?.(encode(e.target.value));
          refreshQuery(e.target.value, e.target.selectionStart);
        }}
        onSelect={(e) => refreshQuery(e.currentTarget.value, e.currentTarget.selectionStart)}
        onKeyDown={handleKeyDown}
        onBlur={(e) => {
          setQuery(null);
          onBlur?.(e);
        }}
        aria-autocomplete="list"
        aria-expanded={open}
      />
      {open && menuStyle && createPortal(
        <div
          data-mention-menu
          role="listbox"
          aria-label={query.kind === '#' ? 'Chọn công việc để nhắc' : 'Chọn người để nhắc tên'}
          style={{
            ...menuStyle,
            zIndex: 10050,
            background: '#FFFFFF',
            border: '1px solid #E6E6EA',
            borderRadius: 8,
            boxShadow: 'none',
            padding: 4,
            maxHeight: MENU_HEIGHT,
            overflowY: 'auto',
            fontFamily: 'inherit',
          }}
        >
          {query.kind === '#' && options.length === 0 && (
            <div role="status" style={{ padding: '8px 8px', fontSize: 12, color: '#6B6F76' }}>
              {itemsLoading ? 'Đang tìm công việc…' : 'Không có công việc phù hợp'}
            </div>
          )}
          {query.kind === '#' && options.map((it, i) => {
            const selected = i === active;
            return (
              <div
                key={it.id}
                role="option"
                aria-selected={selected}
                onMouseDown={(e) => {
                  e.preventDefault(); // giữ con trỏ trong ô nhập
                  select(it);
                }}
                onMouseEnter={() => setActive(i)}
                style={{ ...rowBase, background: selected ? '#F4F4F7' : 'transparent' }}
              >
                <span
                  aria-hidden="true"
                  style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: ITEM_DOT[it.statusCategory] || '#A0A3AA' }}
                />
                <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1B1B1F', flexShrink: 0 }}>{it.code}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: '#3C3F45', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {it.summary}
                </span>
                {it.typeName && <span style={{ fontSize: 11, color: '#6B6F76', flexShrink: 0 }}>{it.typeName}</span>}
              </div>
            );
          })}
          {query.kind === '@' && options.map((m, i) => {
            const name = memberDisplayName(m);
            const selected = i === active;
            return (
              <div
                key={m.userId}
                role="option"
                aria-selected={selected}
                onMouseDown={(e) => {
                  e.preventDefault(); // giữ con trỏ trong ô nhập
                  select(m);
                }}
                onMouseEnter={() => setActive(i)}
                style={{ ...rowBase, background: selected ? '#F4F4F7' : 'transparent' }}
              >
                <span style={{
                  width: 24, height: 24, borderRadius: '50%', background: '#F4F4F7', color: '#2563EB', fontSize: 11, fontWeight: 600,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
                >
                  {name.charAt(0).toUpperCase()}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#1B1B1F', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                  {(m.email || m.username) && (
                    <span style={{ display: 'block', fontSize: 11, color: '#6B6F76', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.email || m.username}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
