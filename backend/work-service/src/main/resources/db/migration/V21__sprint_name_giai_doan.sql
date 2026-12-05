-- Thống nhất cách gọi "Giai đoạn": đổi các tên mặc định "Sprint N" / "Chu kỳ N" (có hoặc không kèm mô tả).
UPDATE sprints
SET name = regexp_replace(name, '^(Sprint|Chu kỳ) ([0-9]+)(:|$)', 'Giai đoạn \2\3')
WHERE name ~ '^(Sprint|Chu kỳ) [0-9]+(:|$)';
