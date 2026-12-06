import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Cổng gateway mặc định 8081 (dùng chung của nhóm). Máy cá nhân đổi qua .env.local (gitignored):
//   VITE_GATEWAY_URL=http://127.0.0.1:9991
//   VITE_KEYCLOAK_URL=http://localhost:9998
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const gateway = env.VITE_GATEWAY_URL || 'http://127.0.0.1:8081'
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Proxy /identity/**, /work/**, /workspace/**, /ai/** và /notification/** tới API Gateway khi dev
      // (tránh CORS, giống reverse-proxy production).
      proxy: {
        // Có dấu "/" cuối để không nuốt route giao diện /workspaces (mở trực tiếp / F5 bị 404 từ Gateway)
        '/identity/': { target: gateway, changeOrigin: true },
        // ws: true cho WebSocket bình luận realtime /work/ws-work
        '/work/': { target: gateway, changeOrigin: true, ws: true },
        '/workspace/': { target: gateway, changeOrigin: true },
        '/ai/': { target: gateway, changeOrigin: true },
        // Có dấu "/" cuối để không nuốt route giao diện /notifications; ws: true cho WebSocket /notification/ws
        '/notification/': { target: gateway, changeOrigin: true, ws: true },
      },
    },
  }
})
