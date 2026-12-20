import { useEffect, useRef, useState } from 'react';
import { X, Plus, History, Brain, Send, Square, MessageSquare, Sparkles } from 'lucide-react';
import { useAiPanel } from '../../context/AiChatContext.jsx';
import { useAiChat } from '../../hooks/useAiChat.js';
import AiMessage from './AiMessage.jsx';
import AiMemoryPanel from './AiMemoryPanel.jsx';

const SUGGESTIONS = [
  'Giai đoạn hiện tại còn bao nhiêu điểm?',
  'Hôm nay tôi có những việc gì?',
  'Ai đang làm nhiều việc nhất trong dự án?',
  'Tạo 3 subtask cho công việc đang mở',
];

const iconBtn = {
  background: 'transparent',
  border: 'none',
  width: 32,
  height: 32,
  borderRadius: 6,
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  color: '#6B6F76',
};

/** Nút nổi mở/đóng khung chat (đặt trong WorkspaceLayout). */
export function AiLaunchButton() {
  const panel = useAiPanel();
  if (!panel || panel.open) return null;
  return (
    <button
      type="button"
      onClick={panel.toggle}
      title="Trợ lý dự án"
      aria-label="Mở trợ lý dự án"
      className="ai-launch"
      style={{
        position: 'fixed',
        right: 20,
        bottom: 20,
        zIndex: 900,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        height: 32,
        background: '#2563EB',
        color: '#FFFFFF',
        border: '1px solid #2563EB',
        borderRadius: 6,
        padding: '0 12px',
        fontSize: 13,
        fontWeight: 500,
        fontFamily: 'inherit',
        cursor: 'pointer',
      }}
    >
      <style>{'.ai-launch:focus-visible{outline:2px solid #2563EB;outline-offset:2px}'}</style>
      <Sparkles size={14} aria-hidden="true" /> Trợ lý dự án
    </button>
  );
}

/**
 * Khung chat bên phải. Luôn mount (ẩn bằng display:none) để giữ hội thoại khi đóng/mở.
 * Ngữ cảnh gửi kèm mỗi tin: workspaceId, projectId (từ route) và workItemId (modal đang mở).
 */
export default function AiChatPanel({ workspaceId, projectId, projectName, onProjectCreated }) {
  const panel = useAiPanel();
  const chat = useAiChat({
    workspaceId,
    projectId,
    workItemId: panel?.workItemId || null,
    onToolData: (name, data) => {
      if (name === 'create_project_plan' && data?.projectId) onProjectCreated?.(data);
    },
    onDataChanged: panel?.notifyDataChanged,
  });
  const [view, setView] = useState('chat'); // chat | history | memory
  const [input, setInput] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [chat.messages, view]);

  useEffect(() => {
    if (panel?.open && view === 'chat') inputRef.current?.focus();
  }, [panel?.open, view]);

  if (!panel) return null;

  const submit = () => {
    const text = input;
    setInput('');
    chat.send(text);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!chat.streaming) submit();
    }
  };

  return (
    <aside
      aria-label="Trợ lý dự án"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !chat.streaming) panel.setOpen(false);
      }}
      style={{
        display: panel.open ? 'flex' : 'none',
        flexDirection: 'column',
        width: 400,
        minWidth: 400,
        height: '100%',
        borderLeft: '1px solid #E6E6EA',
        background: '#FFFFFF',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <style>{'@keyframes ai-spin{to{transform:rotate(360deg)}} .ai-spin{animation:ai-spin 1s linear infinite} .ai-ib:hover{background:#F4F4F7} .ai-ib:focus-visible,.ai-sg:focus-visible,.ai-in:focus-visible{outline:2px solid #2563EB;outline-offset:-2px} .ai-sg:hover{background:#F4F4F7}'}</style>

      {/* ─── Header ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 8px 8px 16px', minHeight: 48, borderBottom: '1px solid #ECECEF' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#1B1B1F' }}>Trợ lý dự án</div>
          <div style={{ fontSize: 12, color: '#6B6F76', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {projectId ? `Dự án: ${projectName || '…'}` : 'Chưa mở dự án – mở một dự án để dùng công cụ dự án'}
            {panel.workItemId ? ' · đang xem 1 công việc' : ''}
          </div>
        </div>
        <button type="button" className="ai-ib" style={iconBtn} title="Hội thoại mới" aria-label="Hội thoại mới" onClick={() => { chat.newConversation(); setView('chat'); }}>
          <Plus size={16} />
        </button>
        <button type="button" className="ai-ib" aria-pressed={view === 'history'} style={{ ...iconBtn, color: view === 'history' ? '#2563EB' : iconBtn.color }} title="Lịch sử hội thoại" aria-label="Lịch sử hội thoại" onClick={() => setView(view === 'history' ? 'chat' : 'history')}>
          <History size={16} />
        </button>
        <button type="button" className="ai-ib" aria-pressed={view === 'memory'} style={{ ...iconBtn, color: view === 'memory' ? '#2563EB' : iconBtn.color }} title="Bộ nhớ AI" aria-label="Bộ nhớ AI" onClick={() => setView(view === 'memory' ? 'chat' : 'memory')}>
          <Brain size={16} />
        </button>
        <button type="button" className="ai-ib" style={iconBtn} title="Đóng" aria-label="Đóng trợ lý dự án" onClick={() => panel.setOpen(false)}>
          <X size={16} />
        </button>
      </div>

      {/* ─── Body ─── */}
      {view === 'memory' && <AiMemoryPanel />}

      {view === 'history' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
          {chat.conversations.length === 0 && (
            <div style={{ color: '#6B6F76', fontSize: 12, padding: 8 }}>Chưa có hội thoại nào.</div>
          )}
          {chat.conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              className="ai-sg"
              onClick={() => { chat.openConversation(c.id); setView('chat'); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                width: '100%',
                textAlign: 'left',
                background: c.id === chat.conversationId ? '#F4F5FB' : 'transparent',
                border: 'none',
                borderRadius: 6,
                fontFamily: 'inherit',
                padding: '8px 10px',
                cursor: 'pointer',
                fontSize: 13,
                color: '#1B1B1F',
              }}
            >
              <MessageSquare size={14} color="#6B6F76" />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title || 'Hội thoại mới'}</span>
              {c.status === 'WAITING_INPUT' && <span style={{ fontSize: 12, color: '#B45309' }}>đang chờ</span>}
            </button>
          ))}
        </div>
      )}

      {view === 'chat' && (
        <>
          <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {chat.messages.length === 0 && (
              <div style={{ color: '#6B6F76', fontSize: 12 }}>
                <p style={{ marginTop: 0, lineHeight: 1.5 }}>Hỏi về công việc, giai đoạn, báo cáo hoặc nhờ tôi tạo/sửa công việc (mọi thay đổi đều chờ bạn duyệt).</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="ai-sg"
                      onClick={() => chat.send(s)}
                      style={{ textAlign: 'left', background: '#FFFFFF', border: '1px solid #E6E6EA', borderRadius: 6, padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer', color: '#1B1B1F' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chat.messages.map((m, i) => (
              <AiMessage
                key={m.id}
                message={m}
                streaming={chat.streaming}
                isLast={i === chat.messages.length - 1}
                onOpenCode={panel.openItemByCode}
                onAnswer={chat.answer}
                onAnswerAll={chat.answerAll}
              />
            ))}
          </div>

          <div style={{ borderTop: '1px solid #ECECEF', padding: 10, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              className="ai-in"
              aria-label="Nhập câu hỏi"
              rows={2}
              maxLength={4000}
              placeholder="Nhập câu hỏi"
              style={{ flex: 1, resize: 'none', fontSize: 13, padding: '8px 10px', borderRadius: 6, border: '1px solid #DCDCE1', fontFamily: 'inherit' }}
            />
            {chat.streaming ? (
              <button type="button" onClick={chat.stop} title="Dừng" aria-label="Dừng" style={{ ...iconBtn, border: '1px solid #DCDCE1', background: '#FFFFFF', color: '#B42318' }}>
                <Square size={16} />
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={!input.trim()} title="Gửi" aria-label="Gửi" style={{ ...iconBtn, background: '#2563EB', color: '#FFFFFF', opacity: input.trim() ? 1 : 0.5, cursor: input.trim() ? 'pointer' : 'not-allowed' }}>
                <Send size={16} />
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
