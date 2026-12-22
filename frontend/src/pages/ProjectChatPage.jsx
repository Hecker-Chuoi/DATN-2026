import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { getUserKeycloakId, projectChatApi, workItemApi } from '../api.js';
import { subscribeProjectChat } from '../realtime/workItemSocket.js';
import { useProjectContext } from '../context/ProjectContext.jsx';
import { useProjectPermission } from '../hooks/useProjectPermission.js';
import ChatComposer from '../components/chat/ChatComposer.jsx';
import ChatMessageRow from '../components/chat/ChatMessageRow.jsx';
import { dayKey, formatDayLabel, mergeMessages, shiftIso } from '../components/chat/chatTime.js';
import { SecondaryButton, Spinner, StatusDot } from '../components/ui/kit.jsx';
import { C } from '../components/ui/tokens.js';

const PAGE_SIZE = 50;
const NEAR_BOTTOM_PX = 96;
const GROUP_GAP_MS = 5 * 60 * 1000; // tin cùng người cách nhau quá 5 phút thì hiện lại tên và giờ
const CATCH_UP_OVERLAP_MS = 5000; // lùi mốc để không sót tin commit muộn hơn tin đã nhận

/**
 * Phòng trao đổi realtime của dự án (mỗi dự án một phòng chung).
 * Gửi bằng REST, tin mới đến qua STOMP /topic/projects/{id}/chat (tín hiệu) rồi tải lại bằng REST nên
 * quyền xem luôn được kiểm tra ở server. Gõ "@" nhắc thành viên, "#" nhắc công việc ở mọi cấp.
 */
export default function ProjectChatPage() {
  const { projectId } = useProjectContext();
  return <ChatRoom key={projectId} />;
}

function ChatRoom() {
  const { projectId, members, openItemDetail, setChatUnread } = useProjectContext();
  const { can } = useProjectPermission(projectId);
  const myId = getUserKeycloakId();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetMessageId = searchParams.get('msg');

  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [connected, setConnected] = useState(false);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [pending, setPending] = useState(0); // tin mới đến khi đang cuộn xem tin cũ
  const [highlightId, setHighlightId] = useState(null);

  const scrollerRef = useRef(null);
  const contentRef = useRef(null);
  const stickRef = useRef(true); // đang ở cuối danh sách thì tin mới tự cuộn xuống
  const anchorRef = useRef(null); // chiều cao cuộn trước khi chèn tin cũ, để giữ nguyên vị trí đang xem
  const lastIdRef = useRef(null);
  const messagesRef = useRef([]);
  const statusRef = useRef('loading');
  const loadingOlderRef = useRef(false);
  const dirtyRef = useRef(true); // có tin chưa đánh dấu đã đọc
  const readTimerRef = useRef(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const canSend = can('COMMENT_CREATE');
  const canEditOwn = can('COMMENT_EDIT_OWN');
  const canDeleteOwn = can('COMMENT_DELETE_OWN');
  const canDeleteAll = can('COMMENT_DELETE_ALL');

  // Gợi ý "#": tìm công việc ở mọi cấp theo mã hoặc tiêu đề, mới tạo xếp trước
  const searchItems = useCallback(async (keyword) => {
    const res = await workItemApi.listByProject(
      projectId,
      { keyword: keyword || undefined, size: 8, sort: 'createdAt,desc' },
      { skipErrorToast: true },
    );
    return (res?.data?.content || []).map((i) => ({
      id: i.id, code: i.code, summary: i.summary, typeName: i.typeName, statusCategory: i.statusCategory,
    }));
  }, [projectId]);

  // ─── Đánh dấu đã đọc ───
  const markReadSoon = useCallback(() => {
    clearTimeout(readTimerRef.current);
    readTimerRef.current = setTimeout(async () => {
      if (!dirtyRef.current || document.visibilityState !== 'visible' || !stickRef.current) return;
      try {
        await projectChatApi.markRead(projectId);
        dirtyRef.current = false;
        setChatUnread?.(0);
      } catch {
        // lần sau thử lại
      }
    }, 400);
  }, [projectId, setChatUnread]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') markReadSoon();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(readTimerRef.current);
    };
  }, [markReadSoon]);

  // ─── Nạp dữ liệu ───
  const applyIncoming = useCallback((list) => {
    if (!list.length) return;
    const known = new Set(messagesRef.current.map((m) => m.id));
    const fresh = list.filter((m) => !known.has(m.id) && m.senderId !== myId);
    if (fresh.length) {
      dirtyRef.current = true;
      if (!stickRef.current) setPending((p) => p + fresh.length);
    }
    setMessages((prev) => mergeMessages(prev, list));
    if (stickRef.current) markReadSoon();
  }, [myId, markReadSoon]);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await projectChatApi.list(projectId, { limit: PAGE_SIZE }, { skipErrorToast: true });
      const page = res?.data || {};
      stickRef.current = true;
      lastIdRef.current = null;
      setMessages(page.messages || []);
      setHasOlder(Boolean(page.hasMore));
      setPending(0);
      setStatus('ready');
      dirtyRef.current = true;
      markReadSoon();
    } catch {
      setStatus('error');
    }
  }, [projectId, markReadSoon]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  /** Lấy các tin mới hơn tin cuối đang có (sau tín hiệu realtime hoặc khi nối lại mạng). */
  const catchUp = useCallback(async () => {
    if (statusRef.current !== 'ready') return;
    try {
      const last = messagesRef.current[messagesRef.current.length - 1];
      let cursor = last ? shiftIso(last.createdAt, CATCH_UP_OVERLAP_MS) : null;
      for (let i = 0; i < 4; i += 1) {
        const params = cursor ? { after: cursor, limit: 100 } : { limit: PAGE_SIZE };
        const res = await projectChatApi.list(projectId, params, { skipErrorToast: true });
        const page = res?.data || {};
        const got = page.messages || [];
        applyIncoming(got);
        if (!cursor || !page.hasMore || !got.length) break;
        cursor = got[got.length - 1].createdAt;
      }
    } catch {
      // mất mạng tạm thời: lần nối lại sẽ bắt kịp
    }
  }, [projectId, applyIncoming]);

  const refreshOne = useCallback(async (messageId) => {
    try {
      const res = await projectChatApi.get(projectId, messageId, { skipErrorToast: true });
      if (res?.data) setMessages((prev) => (prev.some((m) => m.id === messageId) ? mergeMessages(prev, [res.data]) : prev));
    } catch (err) {
      if (err?.status === 404) setMessages((prev) => prev.filter((m) => m.id !== messageId));
    }
  }, [projectId]);

  const loadOlder = useCallback(async () => {
    const first = messagesRef.current[0];
    if (!first || loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const res = await projectChatApi.list(projectId, { before: first.createdAt, limit: PAGE_SIZE }, { skipErrorToast: true });
      const page = res?.data || {};
      anchorRef.current = scrollerRef.current?.scrollHeight ?? null;
      setMessages((prev) => mergeMessages(prev, page.messages || []));
      setHasOlder(Boolean(page.hasMore));
    } catch {
      toast.error('Không tải được tin cũ hơn');
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [projectId]);

  // ─── Realtime ───
  useEffect(() => subscribeProjectChat(projectId, {
    onStatus: (up) => {
      setConnected(up);
      if (up) catchUp();
    },
    onSignal: (sig) => {
      if (sig?.kind !== 'CHAT') return;
      if (sig.type === 'DELETED') {
        setMessages((prev) => prev.filter((m) => m.id !== sig.messageId));
      } else if (sig.type === 'UPDATED') {
        refreshOne(sig.messageId);
      } else if (!messagesRef.current.some((m) => m.id === sig.messageId)) {
        catchUp(); // tin của chính mình đã có sẵn từ phản hồi khi gửi
      }
    },
  }), [projectId, catchUp, refreshOne]);

  // ─── Cuộn ───
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (anchorRef.current != null) {
      // Vừa chèn tin cũ lên đầu: giữ nguyên tin đang xem
      el.scrollTop += el.scrollHeight - anchorRef.current;
      anchorRef.current = null;
      return;
    }
    const last = messages[messages.length - 1];
    if (!last || last.id === lastIdRef.current) return;
    const firstPaint = lastIdRef.current === null;
    lastIdRef.current = last.id;
    if (firstPaint || stickRef.current || last.senderId === myId) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, myId]);

  // Bố cục đổi sau khi đã cuộn (nạp font, tin vừa chèn, ô soạn cao dần): đang ở cuối thì giữ ở cuối
  useEffect(() => {
    const el = scrollerRef.current;
    const content = contentRef.current;
    if (!el || !content || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (stickRef.current && anchorRef.current == null) el.scrollTop = el.scrollHeight;
    });
    observer.observe(content);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scrollToBottom = () => {
    const el = scrollerRef.current;
    if (!el) return;
    stickRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setPending(0);
    markReadSoon();
  };

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    stickRef.current = near;
    if (near) {
      setPending(0);
      markReadSoon();
    }
    if (el.scrollTop < 60 && hasOlder && !loadingOlderRef.current) loadOlder();
  };

  // Mở từ thông báo (?msg=): cuộn tới tin được nhắc và làm nổi bật ngắn
  useEffect(() => {
    if (status !== 'ready' || !targetMessageId) return;
    const el = scrollerRef.current?.querySelector(`[data-msg-id="${targetMessageId}"]`);
    if (el) {
      stickRef.current = false;
      el.scrollIntoView({ block: 'center' });
      setHighlightId(targetMessageId);
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('msg');
      return next;
    }, { replace: true });
  }, [status, targetMessageId, setSearchParams]);

  useEffect(() => {
    if (!highlightId) return undefined;
    const t = setTimeout(() => setHighlightId(null), 2500);
    return () => clearTimeout(t);
  }, [highlightId]);

  // ─── Thao tác ───
  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    stickRef.current = true;
    try {
      const res = await projectChatApi.send(projectId, body);
      if (res?.data) applyIncoming([res.data]);
    } catch {
      // interceptor đã báo lỗi; trả lại nội dung để người dùng không phải gõ lại
      setDraft((current) => current || body);
    }
  };

  const saveEdit = async (message, body) => {
    setBusyId(message.id);
    try {
      const res = await projectChatApi.update(projectId, message.id, body);
      if (res?.data) applyIncoming([res.data]);
      setEditingId(null);
    } catch {
      // interceptor đã báo lỗi; giữ khung sửa để thử lại
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async (message) => {
    setBusyId(message.id);
    try {
      await projectChatApi.remove(projectId, message.id);
      setMessages((prev) => prev.filter((m) => m.id !== message.id));
      setDeletingId(null);
    } catch {
      // interceptor đã báo lỗi
    } finally {
      setBusyId(null);
    }
  };

  // ─── Dựng danh sách: chia theo ngày, gộp tin liền nhau của cùng một người ───
  const rows = useMemo(() => {
    const out = [];
    let prev = null;
    messages.forEach((m) => {
      const day = dayKey(m.createdAt);
      const newDay = !prev || dayKey(prev.createdAt) !== day;
      if (newDay) out.push({ type: 'day', key: `day-${day}`, label: formatDayLabel(m.createdAt) });
      const head = newDay || prev.senderId !== m.senderId
        || new Date(m.createdAt) - new Date(prev.createdAt) > GROUP_GAP_MS;
      out.push({ type: 'msg', key: m.id, message: m, head });
      prev = m;
    });
    return out;
  }, [messages]);

  const sameUser = (a, b) => Boolean(a && b) && String(a).toLowerCase() === String(b).toLowerCase();

  return (
    <div
      style={{
        flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: '#FFFFFF', color: C.text,
        fontSize: 14, lineHeight: 1.45, fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <style>{`
        .pc-icon{width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:${C.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
        .pc-icon:hover{background:#F1F1F4;color:${C.text}}
        .pc-icon:focus-visible,.pc-pill:focus-visible{outline:2px solid ${C.accent};outline-offset:-2px}
        .pc-actions{opacity:0;transition:opacity .12s ease}
        .pc-row:hover .pc-actions,.pc-row:focus-within .pc-actions{opacity:1}
        @media (hover:none){.pc-actions{opacity:1}}
        .pc-composer:focus-within{border-color:${C.accent} !important}
        .pc-composer textarea::placeholder{color:${C.muted}}
        .pc-pill{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);height:32px;padding:0 12px;border:1px solid ${C.border};border-radius:6px;background:#FFFFFF;color:${C.text};font:500 13px Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .pc-pill:hover{background:#F4F4F7}
      `}</style>

      {/* ─── Thanh trạng thái phòng ─── */}
      <div style={{ minHeight: 40, padding: '0 24px', borderBottom: `1px solid ${C.divider}`, display: 'flex', alignItems: 'center', gap: 12, whiteSpace: 'nowrap', overflow: 'hidden' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Phòng trao đổi</span>
        <span style={{ fontSize: 12, color: C.muted }}>{members.length} thành viên</span>
        <span style={{ flex: 1 }} />
        <StatusDot
          color={connected ? C.ok : C.idle}
          title={connected ? 'Tin nhắn mới hiện ngay lập tức' : 'Mất kết nối, đang thử nối lại. Tin nhắn vẫn gửi được.'}
        >
          {connected ? 'Đã kết nối' : 'Đang kết nối lại…'}
        </StatusDot>
      </div>

      {/* ─── Danh sách tin ─── */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          role="log"
          aria-live="polite"
          aria-label="Tin nhắn của dự án"
          style={{ flex: 1, overflowY: 'auto', overflowAnchor: 'none' }}
        >
          <div ref={contentRef} style={{ maxWidth: 760, margin: '0 auto', padding: '12px 16px 8px' }}>
            {status === 'loading' && (
              <div role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '32px 0', fontSize: 13, color: C.muted }}>
                <Spinner /> Đang tải tin nhắn…
              </div>
            )}

            {status === 'error' && (
              <div role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '32px 0', fontSize: 13, color: C.muted }}>
                Không tải được tin nhắn.
                <SecondaryButton onClick={load}>Thử lại</SecondaryButton>
              </div>
            )}

            {status === 'ready' && hasOlder && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0 8px' }}>
                {loadingOlder ? (
                  <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }}>
                    <Spinner /> Đang tải tin cũ hơn…
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={loadOlder}
                    style={{ border: 0, background: 'transparent', color: C.muted, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer', height: 32, padding: '0 8px', borderRadius: 6 }}
                  >
                    Tải tin cũ hơn
                  </button>
                )}
              </div>
            )}

            {status === 'ready' && messages.length === 0 && (
              <div style={{ padding: '48px 0', textAlign: 'center', fontSize: 13, color: C.muted }}>
                Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện của dự án.
              </div>
            )}

            {rows.map((row) => {
              if (row.type === 'day') {
                return (
                  <div key={row.key} role="separator" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0 6px' }}>
                    <span style={{ flex: 1, height: 1, background: C.divider }} />
                    <span style={{ fontSize: 12, color: C.muted }}>{row.label}</span>
                    <span style={{ flex: 1, height: 1, background: C.divider }} />
                  </div>
                );
              }
              const m = row.message;
              const own = sameUser(m.senderId, myId);
              return (
                <ChatMessageRow
                  key={row.key}
                  message={m}
                  own={own}
                  showHead={row.head}
                  myId={myId}
                  members={members}
                  searchItems={searchItems}
                  highlighted={highlightId === m.id}
                  canEdit={own && canEditOwn}
                  canDelete={(own && canDeleteOwn) || canDeleteAll}
                  editing={editingId === m.id}
                  confirmingDelete={deletingId === m.id}
                  busy={busyId === m.id}
                  onOpenItem={openItemDetail}
                  onStartEdit={() => { setDeletingId(null); setEditingId(m.id); }}
                  onCancelEdit={() => setEditingId(null)}
                  onSaveEdit={(body) => saveEdit(m, body)}
                  onAskDelete={() => { setEditingId(null); setDeletingId(m.id); }}
                  onCancelDelete={() => setDeletingId(null)}
                  onConfirmDelete={() => confirmDelete(m)}
                />
              );
            })}
          </div>
        </div>

        {pending > 0 && (
          <button type="button" className="pc-pill" onClick={scrollToBottom}>
            <ArrowDown size={14} aria-hidden="true" />
            {pending} tin mới
          </button>
        )}
      </div>

      {/* ─── Ô soạn tin ─── */}
      <div style={{ padding: '8px 16px 16px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          <ChatComposer
            value={draft}
            onChange={setDraft}
            onSend={send}
            members={members}
            searchItems={searchItems}
            myId={myId}
            canSend={canSend}
          />
        </div>
      </div>
    </div>
  );
}
