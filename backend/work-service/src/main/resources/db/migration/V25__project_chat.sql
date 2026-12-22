-- ============================================================================
-- DATN-2026: WORK SERVICE
-- Flyway Migration: V25__project_chat.sql
-- Description: Phòng trao đổi (chat) realtime của từng dự án.
--   - project_chat_messages: mỗi dự án đúng một phòng chung; tin nhắn giữ vĩnh viễn, xoá mềm bằng deleted_at.
--     body lưu nguyên văn kèm thẻ nhắc: "@[Tên](keycloak-sub)" (người) và "#[MÃ-CÔNG-VIỆC](id)" (công việc).
--   - project_chat_reads: mốc đã đọc của từng người để đếm tin chưa đọc.
--   sender_id / user_id là Keycloak sub (như mọi bảng nghiệp vụ khác).
-- ============================================================================

CREATE TABLE IF NOT EXISTS project_chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    edited_at TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_project_chat_project_time
    ON project_chat_messages(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS project_chat_reads (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    last_read_at TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (project_id, user_id)
);
