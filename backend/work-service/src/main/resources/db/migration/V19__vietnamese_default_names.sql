-- Việt hóa tên trạng thái, cột bảng và bước chuyển mặc định bằng tiếng Anh.
-- Chỉ đổi đúng các tên hệ thống đã seed; bỏ qua nếu dự án đã có trạng thái trùng tên tiếng Việt.
CREATE TEMP TABLE name_vi (en text PRIMARY KEY, vi text NOT NULL) ON COMMIT DROP;
INSERT INTO name_vi VALUES
    ('to do', 'Cần làm'),
    ('backlog & to do', 'Cần làm'),
    ('in progress', 'Đang thực hiện'),
    ('code review', 'Rà soát mã'),
    ('testing / qa', 'Kiểm thử'),
    ('done', 'Hoàn thành');

UPDATE statuses s
SET name = n.vi
FROM name_vi n
WHERE lower(s.name) = n.en
  AND NOT EXISTS (
      SELECT 1 FROM statuses o
      WHERE o.id <> s.id
        AND o.project_id IS NOT DISTINCT FROM s.project_id
        AND lower(o.name) = lower(n.vi)
  );

UPDATE board_columns c
SET name = n.vi
FROM name_vi n
WHERE lower(c.name) = n.en;

UPDATE workflow_transitions SET name = 'Bắt đầu làm' WHERE name = 'Start Work';
UPDATE workflow_transitions SET name = 'Hoàn thành' WHERE name = 'Complete Work';
UPDATE workflow_transitions SET name = 'Mở lại' WHERE name = 'Reopen';
