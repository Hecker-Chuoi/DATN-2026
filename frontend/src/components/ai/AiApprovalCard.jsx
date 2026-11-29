import { useState } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck } from 'lucide-react';

const STATUS_LABEL = {
  APPROVED: 'Đã duyệt và thực hiện',
  REJECTED: 'Đã bỏ qua',
  EXPIRED: 'Đã bỏ qua (bạn gửi tin khác)',
};

// Tạm ẩn nút "Sửa tham số" (bắt người dùng sửa JSON khá khó dùng). Đặt true để bật lại.
const SHOW_EDIT_PARAMS = false;

const btn = (bg, color, border) => ({
  background: bg,
  color,
  border: border || `1px solid ${bg}`,
  borderRadius: 6,
  height: 28,
  padding: '0 12px',
  fontSize: 13,
  fontWeight: 500,
  fontFamily: 'inherit',
  cursor: 'pointer',
});

/** Thẻ duyệt một hành động ghi (WRITE): xem tham số, sửa JSON cơ bản, Duyệt / Bỏ qua. */
export default function AiApprovalCard({ interaction, disabled, onDecide }) {
  const args = interaction.payload?.args || {};
  const [editing, setEditing] = useState(false);
  const [json, setJson] = useState(() => JSON.stringify(args, null, 2));
  const pending = interaction.status === 'PENDING';

  const decide = (approved) => {
    let edited;
    if (approved && editing) {
      try {
        edited = JSON.parse(json);
      } catch {
        toast.error('JSON tham số không hợp lệ');
        return;
      }
    }
    onDecide(approved, edited);
  };

  return (
    <div style={{ marginTop: 8, background: '#FFFFFF', border: '1px solid #E6E6EA', borderRadius: 8, padding: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontSize: 13, color: '#1B1B1F' }}>
        <ShieldCheck size={14} color="#6B6F76" aria-hidden="true" /> Cần bạn duyệt
      </div>
      <div style={{ fontSize: 13, marginTop: 4 }}>{interaction.summary}</div>
      <div style={{ fontSize: 12, color: '#6B6F76' }}>Công cụ: {interaction.toolName}</div>

      {editing ? (
        <textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          rows={6}
          style={{ width: '100%', marginTop: 6, fontFamily: 'monospace', fontSize: 12, borderRadius: 6, border: '1px solid #DCDCE1', padding: 6 }}
        />
      ) : (
        Object.keys(args).length > 0 && (
          <div style={{ marginTop: 6, fontSize: 12 }}>
            {Object.entries(args).map(([k, v]) => (
              <div key={k}>
                <span style={{ color: '#6B6F76' }}>{k}:</span>{' '}
                <span style={{ whiteSpace: 'pre-wrap' }}>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
              </div>
            ))}
          </div>
        )
      )}

      {pending ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <button type="button" onClick={() => decide(true)} disabled={disabled} style={btn('#2563EB', '#FFFFFF')}>
            Duyệt
          </button>
          <button type="button" onClick={() => decide(false)} disabled={disabled} style={btn('#FFFFFF', '#1B1B1F', '1px solid #DCDCE1')}>
            Bỏ qua
          </button>
          {SHOW_EDIT_PARAMS && (
            <button type="button" onClick={() => setEditing((v) => !v)} disabled={disabled} style={btn('transparent', '#2563EB', '1px solid #DCDCE1')}>
              {editing ? 'Xem lại' : 'Sửa tham số'}
            </button>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: interaction.status === 'APPROVED' ? '#2E9E5B' : '#6B6F76' }}>
          {STATUS_LABEL[interaction.status] || interaction.status}
        </div>
      )}
    </div>
  );
}
