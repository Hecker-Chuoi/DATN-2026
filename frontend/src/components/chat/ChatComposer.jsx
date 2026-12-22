import { useEffect, useRef } from 'react';
import { AtSign, Hash, Lock } from 'lucide-react';
import MentionTextarea from '../common/MentionTextarea.jsx';
import { PrimaryButton } from '../ui/kit.jsx';
import { C } from '../ui/tokens.js';
import { decodeMentions } from '../../utils/mentions.jsx';

export const MAX_LENGTH = 4000;
const MAX_HEIGHT = 160;

/**
 * Ô soạn tin của phòng trao đổi: Enter gửi, Shift+Enter xuống dòng, "@" nhắc người, "#" nhắc công việc.
 * Người chỉ có quyền xem thấy một dòng mờ thay cho ô soạn.
 */
export default function ChatComposer({ value, onChange, onSend, members, searchItems, myId, canSend }) {
  const ref = useRef(null);
  const { text } = decodeMentions(value);
  const length = text.length;
  const tooLong = length > MAX_LENGTH;
  const canSubmit = canSend && Boolean(value.trim()) && !tooLong;

  // Ô cao dần theo nội dung, tối đa MAX_HEIGHT rồi cuộn
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [value]);

  if (!canSend) {
    return (
      <div style={{ opacity: 0.45, display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, color: C.muted }}>
        <Lock size={14} aria-hidden="true" />
        Bạn chỉ có quyền xem phòng trao đổi này.
      </div>
    );
  }

  // Chèn sẵn ký tự gợi ý ở cuối ô để mở danh sách chọn người / công việc
  const insertTrigger = (ch) => {
    const el = ref.current;
    const needSpace = text.length > 0 && !/\s$/.test(text);
    onChange(`${value}${needSpace ? ' ' : ''}${ch}`);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
  };

  return (
    <div className="pc-composer" style={{ border: `1px solid ${C.border}`, borderRadius: 8, background: '#FFFFFF' }}>
      <MentionTextarea
        textareaRef={ref}
        value={value}
        onChange={onChange}
        members={members}
        excludeUserId={myId}
        searchItems={searchItems}
        rows={1}
        aria-label="Nhập tin nhắn"
        placeholder="Nhắn cho cả dự án…"
        onKeyDown={(e) => {
          // Đang gõ tiếng Việt bằng bộ gõ (Telex, VNI…): Enter chỉ chốt chữ, không gửi
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSubmit) onSend();
          }
        }}
        style={{
          display: 'block', width: '100%', boxSizing: 'border-box', border: 0, outline: 'none', resize: 'none', background: 'transparent',
          padding: '10px 12px 4px', fontFamily: 'inherit', fontSize: 14, lineHeight: 1.45, color: C.text, borderRadius: 8, maxHeight: MAX_HEIGHT,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '2px 8px 8px 6px' }}>
        <button type="button" className="pc-icon" aria-label="Nhắc thành viên" title="Nhắc thành viên (@)" onClick={() => insertTrigger('@')}>
          <AtSign size={16} />
        </button>
        <button type="button" className="pc-icon" aria-label="Nhắc công việc" title="Nhắc công việc (#)" onClick={() => insertTrigger('#')}>
          <Hash size={16} />
        </button>
        <span style={{ flex: 1, minWidth: 0, padding: '0 8px', fontSize: 12, color: tooLong ? C.danger : C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {length > MAX_LENGTH - 500
            ? `${length}/${MAX_LENGTH} ký tự`
            : 'Enter để gửi · Shift+Enter xuống dòng'}
        </span>
        <PrimaryButton onClick={onSend} disabled={!canSubmit}>Gửi</PrimaryButton>
      </div>
    </div>
  );
}
