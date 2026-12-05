-- Tách "không thuộc chu kỳ nào" khỏi "nằm trong Kho việc".
-- Việc đang không có chu kỳ trước đây đều hiển thị ở Kho việc nên giữ nguyên.
ALTER TABLE work_items ADD COLUMN IF NOT EXISTS in_backlog BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE work_items SET in_backlog = TRUE WHERE sprint_id IS NULL;
