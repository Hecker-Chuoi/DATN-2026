-- ============================================================================
-- DATN-2026: WORKSPACE SERVICE
-- Flyway Migration: V7__workspace_invitation_by_email.sql
-- Description: Mời theo email cho người CHƯA có tài khoản.
--   - invitee_user_id cho phép NULL: lời mời "chờ đăng ký", chỉ biết email.
--   - invitee_email: email được mời (lưu chữ thường). Khi người đó đăng ký rồi chấp nhận,
--     service gán invitee_user_id = Keycloak sub của họ.
--   - expires_at: hạn của lời mời theo email (NULL = không hết hạn, dùng cho lời mời cũ).
-- ============================================================================

ALTER TABLE workspace_invitations ALTER COLUMN invitee_user_id DROP NOT NULL;

ALTER TABLE workspace_invitations ADD COLUMN IF NOT EXISTS invitee_email VARCHAR(255);
ALTER TABLE workspace_invitations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;

-- Một lời mời phải biết người nhận: hoặc đã có tài khoản (user id), hoặc mới có email.
ALTER TABLE workspace_invitations
    ADD CONSTRAINT chk_ws_invitations_invitee
        CHECK (invitee_user_id IS NOT NULL OR invitee_email IS NOT NULL);

-- Mỗi email chỉ có một lời mời đang chờ cho cùng một workspace.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ws_invitations_pending_email
    ON workspace_invitations(workspace_id, lower(invitee_email))
    WHERE status = 'PENDING' AND invitee_email IS NOT NULL;

-- Tra lời mời chờ theo email khi người dùng mở trang lời mời.
CREATE INDEX IF NOT EXISTS idx_ws_invitations_email_status
    ON workspace_invitations(lower(invitee_email), status)
    WHERE invitee_email IS NOT NULL;
