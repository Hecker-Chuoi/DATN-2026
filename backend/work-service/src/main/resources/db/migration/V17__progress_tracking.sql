-- ============================================================================
-- DATN-2026: WORK SERVICE
-- Flyway Migration: V17__progress_tracking.sql
-- Description: Quản lý tiến độ (P1).
--   - projects.progress_unit: đơn vị đo tiến độ; NULL = mặc định theo loại dự án (BR-PG09).
--   - Index phục vụ đếm việc quá hạn / sắp đến hạn theo dự án.
-- ============================================================================

ALTER TABLE projects ADD COLUMN IF NOT EXISTS progress_unit VARCHAR(30);

CREATE INDEX IF NOT EXISTS idx_work_items_project_due
    ON work_items(project_id, due_date) WHERE deleted_at IS NULL;
