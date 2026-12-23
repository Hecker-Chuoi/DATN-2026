-- ============================================================================
-- DATN-2026 — Cập nhật lại ngày cho dự án demo CHAT (seed-demo-nhan-tin.sql)
--             để trình diễn vào NGÀY MAI (mặc định: 23/12/2026)
-- ============================================================================
--
-- Ý ĐỒ
--   Dịch toàn bộ mốc ngày của dự án CHAT (và workspace demo-nhan-tin-noi-bo) đang có
--   sẵn trong DB — KHÔNG xoá hay tạo lại dữ liệu, KHÔNG đụng tới các dự án khác
--   (kể cả NCO2, WEB2, WBH2, RMC2 nếu có trong cùng workspace).
--
--   Tự động tính độ lệch `delta` dựa trên `projects.start_date` hiện tại so với ngày
--   bắt đầu mục tiêu, nên chạy được bất kể CHAT đang ở mốc gốc (03/08/2026) hay đã
--   từng dịch ngày trước đó. Có tính chất idempotent (chạy lại cùng ngày không lệch thêm).
--
--   Với ngày demo mặc định 23/12/2026 (Thứ Tư):
--     · d_shift = 23/12/2026 − 05/12/2026 = +18 ngày so với mốc gốc
--     · Dự án CHAT: 21/08/2026 → 18/02/2027
--     · GĐ1–GĐ4 (đã đóng): 21/08→18/09, 19/09→18/10, 19/10→18/11, 19/11→18/12
--     · GĐ5 (đang chạy):   19/12/2026 → 18/01/2027 (việc đã xong kết thúc ≤ 22/12/2026)
--     · GĐ6 (dự kiến):     19/01/2027 → 18/02/2027
--     · 21 việc đang mở ở GĐ5 được tính lại hạn theo đúng số ngày làm việc (T2–T6) kể từ
--       23/12/2026 → năng lực và chỉ số DPR khớp chính xác thiết kế gốc.
--     · Việc quá hạn: An (21/12), Hải (22/12), Chưa giao (22/12).
--
-- CÁCH CHẠY (SQL thuần PostgreSQL — chạy được ở pgAdmin, DBeaver và psql)
--   pgAdmin:    mở file và bấm Execute trực tiếp.
--   PowerShell: Get-Content scripts/update-dates-demo-nhan-tin.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
--   bash:       docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/update-dates-demo-nhan-tin.sql
--   Đổi ngày:   chạy `SET seed.target_date = '2026-12-24';` ngay trước script.
--
-- Toàn bộ phần UPDATE nằm trong một giao dịch: sai ở đâu sẽ quay lui hết.
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 0 — Hàm tiện ích và xác định độ lệch ngày
-- ────────────────────────────────────────────────────────────────────────────
-- Số ngày làm việc (T2–T6) trong [a, b], tính cả hai đầu (giống MemberWorkloadAnalyzer.workingDays).
CREATE FUNCTION pg_temp.wdays(a date, b date) RETURNS int
LANGUAGE sql IMMUTABLE AS $$
    SELECT count(*)::int FROM generate_series(a, b, interval '1 day') g(d)
    WHERE extract(isodow FROM g.d) < 6
$$;

-- Ngày sớm nhất d ≥ h sao cho từ h tới d có đúng n ngày làm việc (n ≥ 1).
CREATE FUNCTION pg_temp.wd_due(h date, n int) RETURNS date
LANGUAGE sql IMMUTABLE AS $$
    SELECT min(g.d)::date FROM generate_series(h, h + 60, interval '1 day') g(d)
    WHERE extract(isodow FROM g.d) < 6 AND pg_temp.wdays(h, g.d::date) = n
$$;

CREATE TEMP TABLE upd_ctx ON COMMIT DROP AS
SELECT p.id AS project_id,
       p.workspace_id,
       p.start_date AS cur_start,
       t.target_h,
       (t.target_h - DATE '2026-12-05') AS target_shift,
       DATE '2026-08-03' + (t.target_h - DATE '2026-12-05') AS target_start,
       (DATE '2026-08-03' + (t.target_h - DATE '2026-12-05')) - p.start_date AS delta
FROM projects p
CROSS JOIN (
    SELECT COALESCE(NULLIF(current_setting('seed.target_date', true), ''), '2026-12-23')::date AS target_h
) t
WHERE p.key = 'CHAT' AND p.deleted_at IS NULL;

DO $$
BEGIN
    IF (SELECT count(*) FROM upd_ctx) <> 1 THEN
        RAISE EXCEPTION 'Không tìm thấy dự án CHAT (chưa xoá). Hãy chạy scripts/seed-demo-nhan-tin.sql trước.';
    END IF;
    IF (SELECT cur_start FROM upd_ctx) IS NULL THEN
        RAISE EXCEPTION 'Dự án CHAT thiếu start_date nên không thể tính độ lệch ngày.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Dịch ngày workspace, thành viên và dự án CHAT
-- ────────────────────────────────────────────────────────────────────────────
UPDATE workspaces w
SET created_at = w.created_at + make_interval(days => c.delta),
    updated_at = now()
FROM upd_ctx c
WHERE w.id = c.workspace_id
  AND w.slug = 'demo-nhan-tin-noi-bo'
  AND c.delta <> 0;

UPDATE workspace_members wm
SET joined_at = wm.joined_at + make_interval(days => c.delta)
FROM workspaces w, upd_ctx c
WHERE wm.workspace_id = w.id
  AND w.id = c.workspace_id
  AND w.slug = 'demo-nhan-tin-noi-bo'
  AND c.delta <> 0;

UPDATE projects p
SET start_date = p.start_date + c.delta,
    end_date   = p.end_date + c.delta,
    created_at = p.created_at + make_interval(days => c.delta),
    updated_at = now()
FROM upd_ctx c
WHERE p.id = c.project_id
  AND c.delta <> 0;

UPDATE role_assignments ra
SET assigned_at = ra.assigned_at + make_interval(days => c.delta)
FROM upd_ctx c
WHERE ra.project_id = c.project_id
  AND c.delta <> 0;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Dịch ngày giai đoạn (sprint)
-- ────────────────────────────────────────────────────────────────────────────
UPDATE sprints s
SET start_date     = s.start_date + make_interval(days => c.delta),
    end_date       = s.end_date + make_interval(days => c.delta),
    completed_date = s.completed_date + make_interval(days => c.delta),
    created_at     = s.created_at + make_interval(days => c.delta),
    updated_at     = now()
FROM upd_ctx c
WHERE s.project_id = c.project_id
  AND c.delta <> 0;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Dịch ngày công việc, liên kết, bình luận, lịch sử và Sổ ghi công
-- ────────────────────────────────────────────────────────────────────────────
UPDATE work_items wi
SET due_date    = wi.due_date + c.delta,
    resolved_at = wi.resolved_at + make_interval(days => c.delta),
    created_at  = wi.created_at + make_interval(days => c.delta),
    updated_at  = now()
FROM upd_ctx c
WHERE wi.project_id = c.project_id
  AND c.delta <> 0;

-- Tính lại hạn của 21 việc đang mở ở GĐ5 theo đúng số ngày làm việc (T2–T6) từ target_h
-- (chạy cả khi delta = 0 để đảm bảo idempotent nếu trước đó hạn rơi vào cuối tuần).
CREATE TEMP TABLE upd_due_rel (summary text, due_rel int) ON COMMIT DROP;
INSERT INTO upd_due_rel (summary, due_rel) VALUES
    ('Lọc tìm kiếm theo người gửi và thời gian',                         8),
    ('Lưu nháp tin nhắn trên máy chủ',                                  16),
    ('Cuộc gọi thoại 1-1 qua WebRTC (signaling)',                        4),
    ('Máy chủ TURN/STUN cho cuộc gọi',                                   6),
    ('Lịch sử cuộc gọi',                                                19),
    ('API tải tệp dung lượng lớn (chia nhỏ, tải tiếp khi lỗi)',          5),
    ('Kiểm tra quyền truy cập tệp theo nhóm',                           19),
    ('Giao diện cuộc gọi thoại trên web',                                6),
    ('Ghi âm và phát tin nhắn thoại trên web',                          12),
    ('Tối ưu tốc độ tải khung chat',                                    19),
    ('Lỗi: tìm kiếm trên di động không ra kết quả có dấu tiếng Việt',    3),
    ('Cuộc gọi thoại trên di động',                                     13),
    ('Triển khai máy chủ TURN trên hạ tầng nội bộ',                      8),
    ('Kiểm thử tải cuộc gọi đồng thời',                                 16),
    ('Thiết kế giao diện trang quản trị',                                6),
    ('Cập nhật bộ biểu tượng cho bản phát hành',                        13),
    ('Kiểm thử tìm kiếm có dấu tiếng Việt',                              2),
    ('Kiểm thử cuộc gọi thoại 1-1',                                     10),
    ('Kiểm thử tin nhắn thoại',                                         10),
    ('Kiểm thử bảo mật tệp đính kèm',                                   16),
    ('Chuẩn bị tài liệu hướng dẫn sử dụng',                             14);

UPDATE work_items wi
SET due_date   = pg_temp.wd_due(c.target_h, r.due_rel),
    updated_at = now()
FROM upd_ctx c, upd_due_rel r
WHERE wi.project_id = c.project_id
  AND wi.summary = r.summary
  AND wi.resolution IS NULL
  AND wi.deleted_at IS NULL;

UPDATE work_item_links l
SET created_at = l.created_at + make_interval(days => c.delta)
FROM upd_ctx c
WHERE c.delta <> 0
  AND (l.source_item_id IN (SELECT id FROM work_items WHERE project_id = c.project_id)
    OR l.target_item_id IN (SELECT id FROM work_items WHERE project_id = c.project_id));

UPDATE work_item_comments cm
SET created_at = cm.created_at + make_interval(days => c.delta),
    updated_at = cm.updated_at + make_interval(days => c.delta)
FROM upd_ctx c, work_items wi
WHERE cm.work_item_id = wi.id
  AND wi.project_id = c.project_id
  AND c.delta <> 0;

UPDATE work_item_changelogs cl
SET changed_at = cl.changed_at + make_interval(days => c.delta)
FROM upd_ctx c, work_items wi
WHERE cl.work_item_id = wi.id
  AND wi.project_id = c.project_id
  AND c.delta <> 0;

UPDATE contribution_ledger_entries le
SET created_at = le.created_at + make_interval(days => c.delta)
FROM upd_ctx c
WHERE le.project_id = c.project_id
  AND c.delta <> 0;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Cập nhật snapshot giai đoạn đã đóng (bao gồm ngày trong JSONB)
-- ────────────────────────────────────────────────────────────────────────────
UPDATE sprint_report_snapshots r
SET closed_at = s.completed_date,
    snapshot_data = jsonb_set(
        jsonb_set(
            jsonb_set(
                jsonb_set(
                    r.snapshot_data,
                    '{startDate}',
                    to_jsonb(to_char(s.start_date AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS'))
                ),
                '{endDate}',
                to_jsonb(to_char(s.end_date AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS'))
            ),
            '{completedDate}',
            to_jsonb(to_char(s.completed_date AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS'))
        ),
        '{closedAt}',
        to_jsonb(to_char(s.completed_date AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI:SS'))
    )
FROM sprints s, upd_ctx c
WHERE r.sprint_id = s.id
  AND s.project_id = c.project_id
  AND c.delta <> 0;

UPDATE sprint_contribution_snapshots scs
SET frozen_at = scs.frozen_at + make_interval(days => c.delta)
FROM upd_ctx c
WHERE scs.project_id = c.project_id
  AND c.delta <> 0;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh sau khi cập nhật (đánh giá theo ngày demo mục tiêu)
-- ────────────────────────────────────────────────────────────────────────────
-- === Lịch các giai đoạn CHAT sau khi cập nhật ===
SELECT s.name,
       s.state,
       (s.start_date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS bat_dau,
       (s.end_date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date   AS ket_thuc,
       (s.completed_date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay_dong
FROM sprints s
JOIN projects p ON p.id = s.project_id AND p.key = 'CHAT' AND p.deleted_at IS NULL
ORDER BY s.start_date;

-- === Nguy cơ từng việc đang mở tại ngày demo mục tiêu (mặc định 23/12/2026) ===
WITH h AS (
    SELECT COALESCE(NULLIF(current_setting('seed.target_date', true), ''), '2026-12-23')::date AS h,
           p.start_date AS p_start
    FROM projects p
    WHERE p.key = 'CHAT' AND p.deleted_at IS NULL
),
rows AS (
    SELECT wi.code, wi.summary, wi.assignee_id, wi.story_points AS sp, wi.due_date, s.category,
           wi.resolved_at, u.username
    FROM work_items wi
    JOIN projects p ON p.id = wi.project_id AND p.key = 'CHAT' AND p.deleted_at IS NULL
    JOIN work_item_types t ON t.id = wi.type_id AND t.hierarchy_level = 0
    JOIN statuses s ON s.id = wi.status_id
    LEFT JOIN users u ON u.keycloak_id::uuid = wi.assignee_id
    WHERE wi.deleted_at IS NULL
),
cap AS (
    SELECT r.assignee_id,
           count(*) FILTER (WHERE ok)               AS n,
           COALESCE(sum(r.sp) FILTER (WHERE ok), 0) AS pts,
           (SELECT count(*) FROM generate_series(GREATEST(h.h - 42, h.p_start), h.h - 1, interval '1 day') g(d)
             WHERE extract(isodow FROM g.d) < 6)    AS days
    FROM rows r, h,
         LATERAL (SELECT r.category = 'DONE' AND r.sp > 0 AND r.resolved_at IS NOT NULL
                     AND (r.resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN GREATEST(h.h - 42, h.p_start) AND h.h - 1 AS ok) x
    WHERE r.assignee_id IS NOT NULL
    GROUP BY r.assignee_id, h.h, h.p_start
),
c AS (SELECT assignee_id, CASE WHEN n >= 3 AND pts > 0 THEN pts / days ELSE 1.0 END AS ppd, n FROM cap),
open AS (SELECT r.* FROM rows r WHERE r.category <> 'DONE' AND r.assignee_id IS NOT NULL)
SELECT o.username, o.code, left(o.summary, 42) AS viec, o.category, o.sp, o.due_date,
       round(c.ppd, 2) AS nang_luc,
       CASE WHEN o.due_date IS NOT NULL AND o.sp IS NOT NULL AND o.due_date >= h.h THEN
            round((SELECT sum(x.sp) FROM open x WHERE x.assignee_id = o.assignee_id AND x.sp IS NOT NULL
                     AND x.due_date IS NOT NULL AND x.due_date <= o.due_date)
                  / (c.ppd * GREATEST(1, (SELECT count(*) FROM generate_series(h.h, o.due_date, interval '1 day') g(d)
                                          WHERE extract(isodow FROM g.d) < 6))), 2) END AS dpr,
       CASE WHEN o.due_date < h.h THEN 'QUÁ HẠN'
            WHEN o.due_date IS NULL THEN 'CHƯA CÓ HẠN'
            WHEN o.sp IS NULL THEN 'CHƯA ƯỚC LƯỢNG' END AS ghi_chu
FROM open o JOIN c ON c.assignee_id = o.assignee_id, h
ORDER BY o.username, o.due_date NULLS LAST;
