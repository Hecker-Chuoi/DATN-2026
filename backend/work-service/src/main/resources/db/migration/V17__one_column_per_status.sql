-- Mỗi trạng thái có một cột riêng trên bảng.

CREATE TEMP TABLE new_columns ON COMMIT DROP AS
-- Cột đang gộp nhiều trạng thái: trạng thái tạo sớm nhất giữ cột, các trạng thái còn lại tách ra
SELECT gen_random_uuid() AS column_id, x.board_id, x.status_id, x.name, x.column_order AS old_order, x.column_id AS from_column_id
FROM (
    SELECT c.board_id, c.id AS column_id, c.column_order, s.id AS status_id, s.name,
           row_number() OVER (PARTITION BY c.id ORDER BY s.created_at, s.name, s.id) AS rn
    FROM board_columns c
    JOIN board_column_statuses m ON m.column_id = c.id
    JOIN statuses s ON s.id = m.status_id
) x
WHERE x.rn > 1
UNION ALL
-- Trạng thái của dự án chưa nằm ở cột nào
SELECT gen_random_uuid(), b.id, s.id, s.name, 2147483647, NULL
FROM boards b
JOIN statuses s ON s.project_id = b.project_id
WHERE NOT EXISTS (
    SELECT 1 FROM board_column_statuses m
    JOIN board_columns c ON c.id = m.column_id
    WHERE c.board_id = b.id AND m.status_id = s.id
);

DELETE FROM board_column_statuses m
USING new_columns n
WHERE m.column_id = n.from_column_id AND m.status_id = n.status_id;

INSERT INTO board_columns (id, board_id, name, column_order, created_at)
SELECT column_id, board_id, left(name, 150), old_order, CURRENT_TIMESTAMP FROM new_columns;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT column_id, status_id FROM new_columns;

-- Đánh lại thứ tự cột theo nhóm trạng thái, chỉ trên các bảng vừa thêm cột
UPDATE board_columns c
SET column_order = r.position
FROM (
    SELECT col.id,
           row_number() OVER (
               PARTITION BY col.board_id
               ORDER BY min(CASE s.category WHEN 'TODO' THEN 0 WHEN 'IN_PROGRESS' THEN 1 WHEN 'DONE' THEN 2 ELSE 3 END),
                        col.column_order, min(s.created_at), col.name
           ) - 1 AS position
    FROM board_columns col
    LEFT JOIN board_column_statuses m ON m.column_id = col.id
    LEFT JOIN statuses s ON s.id = m.status_id
    WHERE col.board_id IN (SELECT board_id FROM new_columns)
    GROUP BY col.id, col.board_id, col.column_order, col.name
) r
WHERE c.id = r.id;
