# Tổng hợp lỗi kiểm thử E2E (DATN-2026)

| Mã ca | Mô tả | Mức độ | RUN gặp lần đầu | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| TC-F05-21 | Truy cập trực tiếp `http://localhost:5173/workspaces` bị Vite dev proxy nuốt route sang Gateway trả `404 No static resource workspaces.` (do `frontend/vite.config.js` cấu hình `'/work'` và `'/workspace'` thiếu dấu `/` cuối) | Trung bình | RUN_20261201-2325 | Đã khắc phục | Kiểm tra lại ở `RUN_20261202-0136`: `/workspaces` trả 200 và redirect đúng |
| TC-F17-10 | MEMBER dự án (`member01`, có quyền `ISSUE_TRANSITION`) kéo thẻ trên Board bị FE chặn tại `InteractiveBoard.jsx:78` với toast `"Bạn không có quyền chuyển trạng thái công việc."` do `ProjectBoardPage.jsx:24` đọc `canTransitionIssue` từ Outlet context nhưng `useProjectPermission.js` và `ProjectDetailPage.jsx:54,155` không cung cấp `canTransitionIssue` (luôn `undefined`) | Cao | RUN_20261201-2325 | Đã khắc phục | Kiểm tra lại ở `RUN_20261202-0136`: `member01` kéo thẻ trực tiếp trên Board trả 200 OK |
