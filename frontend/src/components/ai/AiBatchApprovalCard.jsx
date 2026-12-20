import { useState } from 'react';
import { ShieldCheck, ChevronRight, ChevronDown } from 'lucide-react';

const muted = '#6B6F76';
const text = '#1B1B1F';
const border = '#E6E6EA';

const STATUS_LABEL = {
  APPROVED: 'Đã thực hiện',
  REJECTED: 'Đã bỏ qua',
  EXPIRED: 'Đã bỏ qua',
};

const btn = (bg, color, b) => ({
  background: bg,
  color,
  border: b || `1px solid ${bg}`,
  borderRadius: 6,
  height: 28,
  padding: '0 12px',
  fontSize: 13,
  fontWeight: 500,
  fontFamily: 'inherit',
  cursor: 'pointer',
});

function Row({ interaction, disabled, onSkip }) {
  const [open, setOpen] = useState(false);
  const args = interaction.payload?.args || {};
  const entries = Object.entries(args);
  const pending = interaction.status === 'PENDING';
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <div style={{ borderTop: `1px solid ${border}`, padding: '6px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title="Xem tham số"
          style={{
            display: 'flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 0, padding: 0, background: 'transparent',
            border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: text, textAlign: 'left',
          }}
        >
          <Icon size={14} color={muted} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{interaction.summary}</span>
        </button>
        {pending ? (
          <button
            type="button"
            onClick={onSkip}
            disabled={disabled}
            style={{ background: 'transparent', border: 'none', padding: '0 2px', fontSize: 12, color: muted, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Bỏ qua
          </button>
        ) : (
          <span style={{ fontSize: 12, whiteSpace: 'nowrap', color: interaction.status === 'APPROVED' ? '#2E9E5B' : muted }}>
            {STATUS_LABEL[interaction.status] || interaction.status}
          </span>
        )}
      </div>
      {open && entries.length > 0 && (
        <div style={{ marginTop: 4, paddingLeft: 18, fontSize: 12 }}>
          {entries.map(([k, v]) => (
            <div key={k}>
              <span style={{ color: muted }}>{k}:</span>{' '}
              <span style={{ whiteSpace: 'pre-wrap' }}>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Gộp nhiều thẻ duyệt hành động ghi của cùng một lượt thành một thẻ: xem danh sách, bỏ qua từng việc,
 * rồi "Duyệt tất cả" / "Bỏ qua tất cả" chỉ cần một lần bấm (một vòng xử lý của trợ lý).
 */
export default function AiBatchApprovalCard({ interactions, disabled, onAnswer, onAnswerAll }) {
  const pending = interactions.filter((i) => i.status === 'PENDING');
  const done = interactions.filter((i) => i.status !== 'PENDING');
  const approvedCount = done.filter((i) => i.status === 'APPROVED').length;

  return (
    <div style={{ marginTop: 8, background: '#FFFFFF', border: `1px solid ${border}`, borderRadius: 8, padding: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontSize: 13, color: text }}>
        <ShieldCheck size={14} color={muted} aria-hidden="true" /> Cần bạn duyệt {interactions.length} thao tác
      </div>

      <div style={{ marginTop: 6, maxHeight: 320, overflowY: 'auto' }}>
        {interactions.map((it) => (
          <Row
            key={it.interactionId}
            interaction={it}
            disabled={disabled}
            onSkip={() => onAnswer(it.interactionId, { approved: false }, 'REJECTED')}
          />
        ))}
      </div>

      {pending.length > 0 ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button type="button" onClick={() => onAnswerAll(true)} disabled={disabled} style={btn('#2563EB', '#FFFFFF')}>
            Duyệt tất cả ({pending.length})
          </button>
          <button type="button" onClick={() => onAnswerAll(false)} disabled={disabled} style={btn('#FFFFFF', text, '1px solid #DCDCE1')}>
            Bỏ qua tất cả
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: approvedCount > 0 ? '#2E9E5B' : muted }}>
          {approvedCount > 0
            ? `Đã duyệt ${approvedCount}/${interactions.length} thao tác`
            : 'Đã bỏ qua tất cả'}
        </div>
      )}
    </div>
  );
}
