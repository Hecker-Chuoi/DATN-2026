import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { aiApi } from '../api.js';

// Tool ghi dữ liệu dự án đang mở: chạy thành công thì màn hình dự án cần tải lại
const PROJECT_WRITE_TOOLS = new Set([
  'create_work_item', 'create_subtasks', 'update_work_item', 'transition_work_item', 'assign_work_item',
  'move_to_sprint', 'add_comment', 'link_work_items', 'create_work_plan',
]);

/**
 * State của một phiên chat với trợ lý dự án: danh sách hội thoại, tin nhắn, gửi/nhận SSE, duyệt thẻ, huỷ.
 * Tin nhắn dạng hiển thị: { id, role: 'user'|'model', text, tools: [{id,name,summary,ok}],
 *   interactions: [{interactionId,type,toolName,summary,payload,status}], notices: [string], error }
 */
export function useAiChat({ workspaceId, projectId, workItemId, onToolData, onDataChanged }) {
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef(null);
  const onToolDataRef = useRef(onToolData);
  const onDataChangedRef = useRef(onDataChanged);
  const wroteRef = useRef(false);
  useEffect(() => {
    onToolDataRef.current = onToolData;
    onDataChangedRef.current = onDataChanged;
  }, [onToolData, onDataChanged]);

  const context = useCallback(
    () => ({ workspaceId, projectId, workItemId, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    [workspaceId, projectId, workItemId]
  );

  const loadConversations = useCallback(async () => {
    try {
      const res = await aiApi.listConversations(projectId);
      setConversations(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setConversations([]);
    }
  }, [projectId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const openConversation = useCallback(async (id) => {
    setConversationId(id);
    try {
      const res = await aiApi.getMessages(id);
      const list = Array.isArray(res?.data) ? res.data : [];
      setMessages(list.map((m) => ({ ...m, tools: m.tools || [], interactions: m.interactions || [], notices: [] })));
    } catch {
      setMessages([]);
    }
  }, []);

  const newConversation = useCallback(() => {
    setConversationId(null);
    setMessages([]);
  }, []);

  /** Cập nhật tin MODEL cuối cùng (đang stream). */
  const patchLast = (fn) =>
    setMessages((prev) => {
      if (!prev.length) return prev;
      const next = prev.slice();
      next[next.length - 1] = fn(next[next.length - 1]);
      return next;
    });

  const handlers = () => ({
    text_delta: (d) => patchLast((m) => ({ ...m, text: (m.text || '') + (d.text || '') })),
    tool_started: (d) => patchLast((m) => ({ ...m, tools: [...m.tools, { id: d.id, name: d.name, summary: d.summary, ok: null }] })),
    tool_finished: (d) => {
      if (d.ok && PROJECT_WRITE_TOOLS.has(d.name)) wroteRef.current = true;
      patchLast((m) => ({ ...m, tools: m.tools.map((t) => (t.id === d.id ? { ...t, ok: d.ok } : t)) }));
    },
    // Dữ liệu tool gửi thẳng cho giao diện (vd. create_project_plan → dự án vừa tạo)
    tool_data: (d) => {
      patchLast((m) => ({ ...m, results: [...(m.results || []), { name: d.name, data: d.data }] }));
      onToolDataRef.current?.(d.name, d.data);
    },
    interaction_required: (d) =>
      patchLast((m) => ({ ...m, interactions: [...m.interactions, { ...d, status: 'PENDING' }] })),
    notice: (d) => patchLast((m) => ({ ...m, notices: [...m.notices, d.message] })),
    done: (d) => patchLast((m) => ({ ...m, doneStatus: d.status })),
    error: (d) => {
      patchLast((m) => ({ ...m, error: d.message }));
      toast.error(d.message || 'Trợ lý dự án gặp lỗi');
    },
  });

  const runStream = async (starter) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setMessages((prev) => [...prev, { id: 'model-' + Date.now(), role: 'model', text: '', tools: [], interactions: [], notices: [] }]);
    try {
      await starter(handlers(), controller.signal);
    } catch (err) {
      if (err?.name === 'AbortError') {
        patchLast((m) => ({ ...m, doneStatus: 'CANCELLED' }));
      } else {
        const msg = err?.status === 429 ? 'Trợ lý dự án đang quá tải, vui lòng thử lại sau.' : err?.message || 'Không kết nối được trợ lý dự án';
        patchLast((m) => ({ ...m, error: msg }));
        toast.error(msg);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      loadConversations();
      if (wroteRef.current) {
        wroteRef.current = false;
        onDataChangedRef.current?.();
      }
    }
  };

  const send = useCallback(
    async (text) => {
      const trimmed = (text || '').trim();
      if (!trimmed || streaming) return;
      let id = conversationId;
      if (!id) {
        try {
          const res = await aiApi.createConversation({ workspaceId, projectId });
          id = res?.data?.id;
          setConversationId(id);
        } catch {
          return;
        }
      }
      // Thẻ đang chờ bị bỏ qua khi gửi tin mới (backend đánh dấu EXPIRED)
      setMessages((prev) => [
        ...prev.map((m) => ({ ...m, interactions: m.interactions.map((i) => (i.status === 'PENDING' ? { ...i, status: 'EXPIRED' } : i)) })),
        { id: 'user-' + Date.now(), role: 'user', text: trimmed, tools: [], interactions: [], notices: [] },
      ]);
      await runStream((h, signal) => aiApi.streamMessage(id, { text: trimmed, context: context() }, h, signal));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, streaming, workspaceId, projectId, context]
  );

  const answer = useCallback(
    async (interactionId, body, localStatus) => {
      if (!conversationId || streaming) return;
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          interactions: m.interactions.map((i) => (i.interactionId === interactionId ? { ...i, status: localStatus } : i)),
        }))
      );
      await runStream((h, signal) => aiApi.answerInteraction(conversationId, interactionId, { ...body, context: context() }, h, signal));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, streaming, context]
  );

  /** Duyệt / bỏ qua cùng lúc mọi thẻ hành động đang chờ (không gồm câu hỏi ask_user). */
  const answerAll = useCallback(
    async (approved) => {
      if (!conversationId || streaming) return;
      const localStatus = approved ? 'APPROVED' : 'REJECTED';
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          interactions: m.interactions.map((i) =>
            i.status === 'PENDING' && i.type !== 'ASK_USER' ? { ...i, status: localStatus } : i
          ),
        }))
      );
      await runStream((h, signal) => aiApi.answerAllInteractions(conversationId, { approved, context: context() }, h, signal));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, streaming, context]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { conversations, conversationId, messages, streaming, send, answer, answerAll, stop, openConversation, newConversation, loadConversations };
}
