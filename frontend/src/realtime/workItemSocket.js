import { Client, ReconnectionTimeMode } from '@stomp/stompjs';
import { isTokenExpired, notificationApi, userTokenStore } from '../api.js';

/**
 * Kênh realtime của work-service: ws(s)://<host>/work/ws-work.
 *  - /topic/work-items/{id}: server gửi tín hiệu { kind: 'COMMENT' | 'TASK', type, commentId, rootCommentId, actorId }.
 *  - /topic/projects/{id}/chat: phòng trao đổi của dự án, tín hiệu { kind: 'CHAT', type, messageId, actorId }.
 * Component nhận tín hiệu rồi tự tải lại qua REST. (Thông báo cá nhân đi kênh khác: notifications/notificationSocket.js.)
 *
 * Một kết nối dùng chung cho mọi kênh: mở khi có người đăng ký đầu tiên, đóng khi không còn ai; tự nối lại
 * (3 giây → 30 giây) và đăng ký lại các kênh.
 *
 *   const off = subscribeWorkItem(itemId, { onSignal, onStatus });
 *   const off = subscribeProjectChat(projectId, { onSignal, onStatus });
 */

let client = null;
let connected = false;
const subs = new Map(); // key -> { destination, onSignal, onStatus, handle }
let nextKey = 1;

function setStatus(value) {
  connected = value;
  subs.forEach((s) => s.onStatus?.(value));
}

function attach(entry) {
  if (!client || !connected) return;
  entry.handle = client.subscribe(entry.destination, (frame) => {
    try {
      entry.onSignal?.(JSON.parse(frame.body));
    } catch {
      // bỏ qua thông điệp hỏng
    }
  });
}

function ensureClient() {
  if (client) return;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  client = new Client({
    brokerURL: `${proto}://${window.location.host}/work/ws-work`,
    reconnectDelay: 3000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: 30000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    beforeConnect: async () => {
      let token = userTokenStore.get();
      if (!token || isTokenExpired(token)) {
        try {
          await notificationApi.counts(); // để interceptor của api.js tự làm mới token
        } catch {
          // interceptor đã xử lý
        }
        token = userTokenStore.get();
      }
      client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    },
    onConnect: () => {
      setStatus(true);
      subs.forEach(attach);
    },
    onWebSocketClose: () => setStatus(false),
    onStompError: () => setStatus(false),
  });
  client.activate();
}

function subscribeTopic(destination, { onSignal, onStatus } = {}) {
  const key = nextKey++;
  const entry = { destination, onSignal, onStatus, handle: null };
  subs.set(key, entry);
  ensureClient();
  onStatus?.(connected);
  attach(entry);
  return () => {
    const e = subs.get(key);
    subs.delete(key);
    try {
      e?.handle?.unsubscribe();
    } catch {
      // kết nối đã đóng
    }
    if (subs.size === 0 && client) {
      const c = client;
      client = null;
      connected = false;
      c.deactivate();
    }
  };
}

export function subscribeWorkItem(itemId, handlers) {
  return subscribeTopic(`/topic/work-items/${itemId}`, handlers);
}

/** Phòng trao đổi của dự án; cần quyền xem dự án (server từ chối đăng ký nếu không). */
export function subscribeProjectChat(projectId, handlers) {
  return subscribeTopic(`/topic/projects/${projectId}/chat`, handlers);
}
