import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import MentionTextarea from '../common/MentionTextarea.jsx';
import { PrimaryButton, SecondaryButton, Spinner } from '../ui/kit.jsx';
import { C, buttonBase } from '../ui/tokens.js';
import { renderMentions } from '../../utils/mentions.jsx';
import { formatClock } from './chatTime.js';

const AVATAR = 28;
const BUBBLE_MAX = 560;

/** Chữ cái đầu của tên người gửi trong vòng tròn 28px. */
function Avatar({ name }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: AVATAR, height: AVATAR, borderRadius: '50%', background: '#F4F4F7', color: C.accent,
        fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
    >
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Khung sửa tin ngay tại chỗ: Enter lưu, Esc huỷ. */
function EditBox({ message, members, searchItems, busy, onCancel, onSave }) {
  const [value, setValue] = useState(message.body);
  const empty = !value.trim();
  const unchanged = value.trim() === message.body.trim();
  const save = () => {
    if (!busy && !empty && !unchanged) onSave(value);
  };
  return (
    <div style={{ width: '100%', maxWidth: BUBBLE_MAX, border: `1px solid ${C.accent}`, borderRadius: 8, background: '#FFFFFF' }}>
      <MentionTextarea
        value={value}
        onChange={setValue}
        members={members}
        searchItems={searchItems}
        excludeUserId={message.senderId}
        autoFocus
        rows={2}
        maxLength={4000}
        aria-label="Sửa tin nhắn"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save();
          }
        }}
        style={{
          display: 'block', width: '100%', boxSizing: 'border-box', border: 0, outline: 'none', resize: 'none', background: 'transparent',
          padding: '8px 11px', fontFamily: 'inherit', fontSize: 14, lineHeight: 1.45, color: C.text, borderRadius: 8,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px 8px 11px' }}>
        <span style={{ flex: 1, fontSize: 12, color: C.muted }}>Enter để lưu · Esc để huỷ</span>
        <SecondaryButton onClick={onCancel} disabled={busy}>Huỷ</SecondaryButton>
        <PrimaryButton onClick={save} disabled={busy || empty || unchanged}>
          {busy && <Spinner />}
          Lưu
        </PrimaryButton>
      </div>
    </div>
  );
}

/** Xác nhận xoá ngay trong dòng (không dùng window.confirm). */
function DeleteConfirm({ busy, onCancel, onConfirm }) {
  return (
    <div
      role="alertdialog"
      aria-label="Xác nhận xoá tin nhắn"
      style={{
        maxWidth: BUBBLE_MAX, minWidth: 280, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8,
        padding: '8px 12px', border: `1px solid ${C.dangerBorder}`, borderRadius: 8, background: C.dangerBg,
      }}
    >
      <span style={{ flex: 1, fontSize: 13, color: C.textSoft }}>Xoá tin nhắn này?</span>
      <SecondaryButton onClick={onCancel} disabled={busy}>Huỷ</SecondaryButton>
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy}
        style={{ ...buttonBase, padding: '0 12px', border: `1px solid ${C.danger}`, background: C.danger, color: '#FFFFFF', cursor: busy ? 'not-allowed' : 'pointer' }}
      >
        {busy && <Spinner />}
        Xoá
      </button>
    </div>
  );
}

/**
 * Một tin trong phòng trao đổi. Tin của mình căn phải (nền nhạt), tin người khác căn trái kèm ảnh đại diện;
 * các tin liền nhau của cùng một người chỉ hiện tên và giờ ở tin đầu. Sửa / xoá hiện khi rê chuột hoặc focus.
 */
export default function ChatMessageRow({
  message, own, showHead, myId, members, searchItems, highlighted,
  canEdit, canDelete, editing, confirmingDelete, busy,
  onOpenItem, onStartEdit, onCancelEdit, onSaveEdit, onAskDelete, onCancelDelete, onConfirmDelete,
}) {
  const time = formatClock(message.createdAt);
  const meta = (
    <span style={{ fontSize: 12, color: C.muted }} title={message.createdAt ? new Date(message.createdAt).toLocaleString('vi-VN') : undefined}>
      {time}{message.edited ? ' · đã sửa' : ''}
    </span>
  );

  const actions = (canEdit || canDelete) && !editing && !confirmingDelete && (
    <div className="pc-actions" style={{ display: 'flex', alignItems: 'center', flexShrink: 0, alignSelf: 'center' }}>
      {canEdit && (
        <button type="button" className="pc-icon" aria-label="Sửa tin nhắn" title="Sửa" onClick={onStartEdit}>
          <Pencil size={14} />
        </button>
      )}
      {canDelete && (
        <button type="button" className="pc-icon" aria-label="Xoá tin nhắn" title="Xoá" onClick={onAskDelete}>
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );

  const bubble = editing ? (
    <EditBox message={message} members={members} searchItems={searchItems} busy={busy} onCancel={onCancelEdit} onSave={onSaveEdit} />
  ) : (
    <div
      data-msg-id={message.id}
      style={{
        maxWidth: BUBBLE_MAX, minWidth: 0, padding: '7px 11px', borderRadius: 8, fontSize: 14, lineHeight: 1.5, color: C.text,
        border: `1px solid ${highlighted ? C.accent : C.border}`,
        background: own ? '#F4F5FB' : '#FFFFFF',
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', transition: 'border-color 0.3s ease',
      }}
    >
      {renderMentions(message.body, myId, { items: message.items, onOpenItem })}
    </div>
  );

  return (
    <div
      className="pc-row"
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: showHead ? 14 : 2,
        flexDirection: own ? 'row-reverse' : 'row',
      }}
    >
      {!own && (showHead ? <Avatar name={message.senderName} /> : <span style={{ width: AVATAR, flexShrink: 0 }} />)}

      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', alignItems: own ? 'flex-end' : 'flex-start', gap: 3 }}>
        {showHead && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 2px' }}>
            {!own && <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{message.senderName}</span>}
            {meta}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 2, maxWidth: '100%', flexDirection: own ? 'row-reverse' : 'row', width: editing ? '100%' : undefined }}>
          {bubble}
          {actions}
        </div>
        {!showHead && message.edited && !editing && (
          <span style={{ fontSize: 12, color: C.muted, padding: '0 2px' }}>đã sửa</span>
        )}
        {confirmingDelete && <DeleteConfirm busy={busy} onCancel={onCancelDelete} onConfirm={onConfirmDelete} />}
      </div>
    </div>
  );
}
