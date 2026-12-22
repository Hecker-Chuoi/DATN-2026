import ItemChip from '../components/chat/ItemChip.jsx';

/**
 * Nhắc tên trong bình luận và phòng trao đổi.
 *
 * Nội dung lưu trên server: "@[Tên hiển thị](keycloak-sub)" (work-service MentionParser đọc định dạng này
 * để gửi thông báo D1 "nhắc đến bạn"). Ô soạn thảo chỉ hiện "@Tên hiển thị"; khi gửi đi mới mã hoá lại.
 *
 * Phòng trao đổi còn nhắc được công việc ở mọi cấp: "#[MÃ-CÔNG-VIỆC](id)", ô soạn chỉ hiện "#MÃ-CÔNG-VIỆC".
 */

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const MENTION_SOURCE = `@\\[([^\\[\\]\\n]{1,100})\\]\\((${UUID})\\)`;
const ITEM_SOURCE = `#\\[([^\\[\\]\\n]{1,60})\\]\\((${UUID})\\)`;

/** Tên hiển thị của một thành viên dự án, đã bỏ ký tự làm hỏng cú pháp nhắc tên. */
export function memberDisplayName(m) {
  const raw = m?.fullName || m?.username || m?.email || 'Người dùng';
  return String(raw).replace(/[[\]\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Người dùng';
}

/** Chuỗi đã mã hoá → { text: chuỗi hiển thị, mentions: [{ name, id }], items: [{ code, id }] }. */
export function decodeMentions(value) {
  const mentions = [];
  const items = [];
  const text = String(value ?? '')
    .replace(new RegExp(MENTION_SOURCE, 'g'), (_, name, id) => {
      mentions.push({ name, id });
      return `@${name}`;
    })
    .replace(new RegExp(ITEM_SOURCE, 'g'), (_, code, id) => {
      items.push({ code, id });
      return `#${code}`;
    });
  return { text, mentions, items };
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Chuỗi hiển thị → chuỗi lưu: mỗi "@Tên" thuộc danh sách đã chọn được thay bằng "@[Tên](id)",
 * mỗi "#MÃ" thuộc `knownItems` (mã → id công việc) thành "#[MÃ](id)".
 * Tên dài khớp trước (tránh "@An" ăn mất "@An Nguyễn"); thẻ phải kết thúc ở ranh giới chữ.
 */
export function encodeMentions(text, known, knownItems) {
  let out = String(text ?? '');
  const entries = [...(known || [])].filter(([name]) => name).sort((a, b) => b[0].length - a[0].length);
  if (entries.length) {
    const byName = new Map(entries);
    const pattern = new RegExp(`@(${entries.map(([n]) => escapeRegExp(n)).join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
    out = out.replace(pattern, (whole, name) => {
      const id = byName.get(name);
      return id ? `@[${name}](${id})` : whole;
    });
  }
  const itemEntries = [...(knownItems || [])].filter(([code]) => code).sort((a, b) => b[0].length - a[0].length);
  if (itemEntries.length) {
    const byCode = new Map(itemEntries);
    const pattern = new RegExp(`(^|\\s)#(${itemEntries.map(([c]) => escapeRegExp(c)).join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
    out = out.replace(pattern, (whole, lead, code) => {
      const id = byCode.get(code);
      return id ? `${lead}#[${code}](${id})` : whole;
    });
  }
  return out;
}

/** Bỏ dấu + chữ thường để tìm "@ngu" khớp "Nguyễn". */
export function foldText(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Hiển thị nội dung: "@[An](id)" thành nhãn "@An" tô màu, "#[MOC-2](id)" thành chip công việc, còn lại giữ nguyên.
 *
 * @param {string} body nội dung đã mã hoá
 * @param {string} [myId] Keycloak sub của người xem (tô cam khi được nhắc)
 * @param {{ items?: Array<{id:string,code:string,summary?:string}>, onOpenItem?: (id:string)=>void }} [options]
 *   items: thông tin công việc server trả kèm tin nhắn; thiếu thì thẻ hiện như chữ mờ, không bấm được.
 */
export function renderMentions(body, myId, options = {}) {
  const s = String(body ?? '');
  const byId = new Map((options.items || []).map((i) => [String(i.id).toLowerCase(), i]));
  const re = new RegExp(`${MENTION_SOURCE}|${ITEM_SOURCE}`, 'g');
  const parts = [];
  let last = 0;
  let m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) parts.push(s.slice(last, m.index));
    if (m[1] !== undefined) {
      const isMe = myId && m[2].toLowerCase() === String(myId).toLowerCase();
      parts.push(
        <span
          key={`${m.index}-${m[2]}`}
          title={isMe ? 'Bạn được nhắc đến' : undefined}
          style={{
            color: isMe ? '#7C2D12' : '#1D4ED8',
            background: isMe ? '#FFEDD5' : '#F4F5FB',
            borderRadius: 4,
            padding: '0 3px',
            fontWeight: 600,
          }}
        >
          @{m[1]}
        </span>,
      );
    } else {
      parts.push(
        <ItemChip key={`${m.index}-${m[4]}`} code={m[3]} item={byId.get(m[4].toLowerCase())} onOpenItem={options.onOpenItem} />,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push(s.slice(last));
  return parts.length ? parts : s;
}
