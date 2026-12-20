-- ============================================================================
-- DATN-2026 — Nhân bản 4 dự án demo cũ vào workspace "Demo · Nhắn tin nội bộ"
-- ============================================================================
--
-- Ý ĐỒ
--   Sao chép NGUYÊN TRẠNG (không reset như ProjectCloneEngine) 4 dự án của các seed trước sang
--   workspace demo-nhan-tin-noi-bo (seed-demo-nhan-tin.sql). Bản gốc giữ nguyên ở workspace cũ.
--
--     Gốc  →  Bản sao   Dự án                                   Workspace gốc
--     NCO  →  NCO2      Ứng dụng đặt lịch phòng khám            demo-tien-do
--     WEB  →  WEB2      Website bán hàng trực tuyến             demo-tien-do
--     WBH  →  WBH2      Xây dựng website bán hàng trực tuyến    demo-website-ban-hang
--     RMC  →  RMC2      Chiến dịch ra mắt cửa hàng trực tuyến   demo-website-ban-hang
--
--   Sao chép đủ: cấu hình (loại việc, trạng thái, workflow, bảng, vai trò, quyền, thành viên),
--   giai đoạn, công việc (giữ trạng thái, người làm, hạn, điểm, ngày xong), lịch sử thay đổi,
--   bình luận, liên kết, Sổ ghi công, yêu cầu "Tạm hoàn thành", snapshot giai đoạn và đóng góp.
--   Mọi ID được cấp mới và nối lại khoá ngoại; ID người dùng (Keycloak sub) giữ nguyên.
--   Ngày tháng giữ nguyên nên tình trạng tiến độ / nguy cơ của bản sao giống bản gốc.
--   Không sao chép: tệp đính kèm, liên kết GitHub, thông báo, hội thoại AI.
--
-- ĐIỀU KIỆN
--   Đã chạy seed-demo-tien-do.sql, seed-demo-website.sql (hoặc có sẵn NCO) và seed-demo-nhan-tin.sql.
--   Thành viên của 4 dự án đều thuộc nhóm 10 người của workspace nhắn tin (script kiểm tra).
--
-- CHẠY (từ thư mục gốc repo)
--   PowerShell: Get-Content scripts/clone-demo-projects-nhan-tin.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key IN ('NCO2','WEB2','WBH2','RMC2');
--   DROP SEQUENCE IF EXISTS work_item_seq_nco2, work_item_seq_web2, work_item_seq_wbh2, work_item_seq_rmc2;
-- ============================================================================

BEGIN;

CREATE TEMP TABLE cl_pair ON COMMIT DROP AS
SELECT p.id AS old_project, gen_random_uuid() AS new_project, p.key AS old_key, x.new_key
FROM (VALUES ('NCO','NCO2'), ('WEB','WEB2'), ('WBH','WBH2'), ('RMC','RMC2')) AS x(old_key, new_key)
JOIN projects p ON p.key = x.old_key AND p.deleted_at IS NULL;

CREATE TEMP TABLE cl_ws ON COMMIT DROP AS
SELECT id AS ws_id FROM workspaces WHERE slug = 'demo-nhan-tin-noi-bo';

DO $$
BEGIN
    IF (SELECT count(*) FROM cl_pair) <> 4 THEN
        RAISE EXCEPTION 'Thiếu dự án nguồn: cần đủ NCO, WEB, WBH, RMC.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM cl_ws) THEN
        RAISE EXCEPTION 'Chưa có workspace demo-nhan-tin-noi-bo — chạy scripts/seed-demo-nhan-tin.sql trước.';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key IN (SELECT new_key FROM cl_pair)) THEN
        RAISE EXCEPTION 'Đã có dự án NCO2/WEB2/WBH2/RMC2. Xem mục XOÁ ĐI LÀM LẠI.';
    END IF;
    -- Thành viên dự án phải là thành viên workspace đích, nếu không sẽ không mở được dự án.
    IF EXISTS (SELECT 1 FROM role_assignments ra
               WHERE ra.project_id IN (SELECT old_project FROM cl_pair)
                 AND ra.user_id NOT IN (SELECT user_id FROM workspace_members
                                        WHERE workspace_id = (SELECT ws_id FROM cl_ws))) THEN
        RAISE EXCEPTION 'Có thành viên dự án nguồn không thuộc workspace demo-nhan-tin-noi-bo.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- Phạm vi sao chép: bảng (theo thứ tự khoá ngoại) và điều kiện chọn dòng NGUỒN.
-- :P = danh sách dự án nguồn, :W = công việc nguồn.
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE cl_scope (ord int, tbl text, cond text) ON COMMIT DROP;
INSERT INTO cl_scope VALUES
    ( 1, 'projects',                      'id IN :P'),
    ( 2, 'work_item_types',               'project_id IN :P'),
    ( 3, 'statuses',                      'project_id IN :P'),
    ( 4, 'workflows',                     'project_id IN :P'),
    ( 5, 'workflow_transitions',          'workflow_id IN (SELECT id FROM workflows WHERE project_id IN :P)'),
    ( 6, 'workflow_schemes',              'project_id IN :P'),
    ( 7, 'workflow_scheme_mappings',      'scheme_id IN (SELECT id FROM workflow_schemes WHERE project_id IN :P)'),
    ( 8, 'boards',                        'project_id IN :P'),
    ( 9, 'board_columns',                 'board_id IN (SELECT id FROM boards WHERE project_id IN :P)'),
    (10, 'board_column_statuses',         'column_id IN (SELECT c.id FROM board_columns c JOIN boards b ON b.id = c.board_id WHERE b.project_id IN :P)'),
    (11, 'board_swimlanes',               'board_id IN (SELECT id FROM boards WHERE project_id IN :P)'),
    (12, 'project_roles',                 'project_id IN :P'),
    (13, 'permission_scheme_entries',     'project_id IN :P'),
    (14, 'role_assignments',              'project_id IN :P'),
    (15, 'sprints',                       'project_id IN :P'),
    (16, 'work_items',                    'project_id IN :P'),
    (17, 'work_item_changelogs',          'work_item_id IN :W'),
    (18, 'work_item_comments',            'work_item_id IN :W'),
    (19, 'work_item_links',               'source_item_id IN :W AND target_item_id IN :W'),
    (20, 'contribution_ledger_entries',   'project_id IN :P'),
    (21, 'work_item_completion_requests', 'project_id IN :P'),
    (22, 'sprint_report_snapshots',       'sprint_id IN (SELECT id FROM sprints WHERE project_id IN :P)'),
    (23, 'sprint_contribution_snapshots', 'project_id IN :P');

UPDATE cl_scope SET cond = replace(replace(cond,
    ':P', '(SELECT old_project FROM cl_pair)'),
    ':W', '(SELECT id FROM work_items WHERE project_id IN (SELECT old_project FROM cl_pair))');

-- Bảng ánh xạ ID cũ → mới cho mọi dòng có cột id. Dự án dùng ID đã cấp sẵn ở cl_pair.
CREATE TEMP TABLE cl_map (o uuid PRIMARY KEY, n uuid NOT NULL) ON COMMIT DROP;
INSERT INTO cl_map SELECT old_project, new_project FROM cl_pair;

DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT s.* FROM cl_scope s
             WHERE s.tbl <> 'projects'
               AND EXISTS (SELECT 1 FROM information_schema.columns c
                           WHERE c.table_schema = 'public' AND c.table_name = s.tbl AND c.column_name = 'id')
    LOOP
        EXECUTE format('INSERT INTO cl_map SELECT id, gen_random_uuid() FROM %I WHERE %s', r.tbl, r.cond);
    END LOOP;
END $$;

-- jsonb (snapshot_data, custom_fields...): thay mọi chuỗi UUID có trong bảng ánh xạ.
CREATE FUNCTION pg_temp.remap_json(j jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    t text;
    u text;
    nn uuid;
BEGIN
    IF j IS NULL THEN RETURN NULL; END IF;
    t := j::text;
    FOR u IN SELECT DISTINCT m[1] FROM regexp_matches(t,
             '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'g') AS m
    LOOP
        SELECT n INTO nn FROM cl_map WHERE o = u::uuid;
        IF FOUND THEN t := replace(t, u, nn::text); END IF;
    END LOOP;
    RETURN t::jsonb;
END $$;

-- Sao chép từng bảng: cột uuid → ID mới nếu có trong bảng ánh xạ (ID người dùng không có nên giữ nguyên),
-- cột jsonb → remap_json, riêng projects đổi mã và workspace.
DO $$
DECLARE
    r record;
    cols text;
    exprs text;
BEGIN
    FOR r IN SELECT * FROM cl_scope ORDER BY ord LOOP
        SELECT string_agg(format('%I', c.column_name), ', ' ORDER BY c.ordinal_position),
               string_agg(CASE
                   WHEN r.tbl = 'projects' AND c.column_name = 'key'
                        THEN '(SELECT new_key FROM cl_pair WHERE old_project = s.id)'
                   WHEN r.tbl = 'projects' AND c.column_name = 'workspace_id'
                        THEN '(SELECT ws_id FROM cl_ws)'
                   WHEN r.tbl = 'projects' AND c.column_name = 'updated_at'
                        THEN 'now()'
                   WHEN c.data_type = 'uuid'
                        THEN format('COALESCE((SELECT n FROM cl_map WHERE o = s.%1$I), s.%1$I)', c.column_name)
                   WHEN c.data_type = 'jsonb'
                        THEN format('pg_temp.remap_json(s.%I)', c.column_name)
                   ELSE format('s.%I', c.column_name) END,
                   ', ' ORDER BY c.ordinal_position)
          INTO cols, exprs
        FROM information_schema.columns c
        WHERE c.table_schema = 'public' AND c.table_name = r.tbl;

        EXECUTE format('INSERT INTO %I (%s) SELECT %s FROM %I s WHERE %s', r.tbl, cols, exprs, r.tbl, r.cond);
    END LOOP;
END $$;

-- Mã công việc và mã trong snapshot / bình luận theo tiền tố mới (WBH-12 → WBH2-12).
UPDATE work_items w
SET code = p.new_key || substr(w.code, length(p.old_key) + 1)
FROM cl_pair p
WHERE w.project_id = p.new_project AND w.code LIKE p.old_key || '-%';

UPDATE sprint_report_snapshots r
SET snapshot_data = regexp_replace(r.snapshot_data::text, '"' || p.old_key || '-([0-9]+)"',
                                   '"' || p.new_key || '-\1"', 'g')::jsonb
FROM sprints s, cl_pair p
WHERE s.id = r.sprint_id AND s.project_id = p.new_project;

UPDATE work_item_comments c
SET body = regexp_replace(c.body, '\m' || p.old_key || '-([0-9]+)', p.new_key || '-\1', 'g')
FROM work_items w, cl_pair p
WHERE w.id = c.work_item_id AND w.project_id = p.new_project;

-- Dãy sinh mã công việc cho dự án mới (AtomicKeySequenceGenerator).
DO $$
DECLARE r record;
BEGIN
    FOR r IN
        SELECT p.new_key,
               COALESCE(max(substr(w.code, length(p.new_key) + 2)::int), 0) AS used
        FROM cl_pair p LEFT JOIN work_items w ON w.project_id = p.new_project
        GROUP BY p.new_key
    LOOP
        EXECUTE format('CREATE SEQUENCE IF NOT EXISTS %I START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE',
                       'work_item_seq_' || lower(r.new_key));
        IF r.used > 0 THEN
            EXECUTE format('SELECT setval(%L, %s, true)', 'work_item_seq_' || lower(r.new_key), r.used);
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra: số dòng bản gốc và bản sao phải bằng nhau
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== So sánh bản gốc / bản sao ==='
SELECT o.key AS goc, n.key AS ban_sao, w.slug AS workspace,
       (SELECT count(*) FROM work_items x WHERE x.project_id = o.id) AS viec_goc,
       (SELECT count(*) FROM work_items x WHERE x.project_id = n.id) AS viec_sao,
       (SELECT count(*) FROM sprints x WHERE x.project_id = o.id) || '/' ||
       (SELECT count(*) FROM sprints x WHERE x.project_id = n.id) AS giai_doan,
       (SELECT count(*) FROM work_item_changelogs x JOIN work_items y ON y.id = x.work_item_id WHERE y.project_id = o.id) || '/' ||
       (SELECT count(*) FROM work_item_changelogs x JOIN work_items y ON y.id = x.work_item_id WHERE y.project_id = n.id) AS lich_su,
       (SELECT count(*) FROM contribution_ledger_entries x WHERE x.project_id = o.id) || '/' ||
       (SELECT count(*) FROM contribution_ledger_entries x WHERE x.project_id = n.id) AS so_ghi_cong,
       (SELECT count(*) FROM role_assignments x WHERE x.project_id = o.id) || '/' ||
       (SELECT count(*) FROM role_assignments x WHERE x.project_id = n.id) AS thanh_vien
FROM projects o
JOIN projects n ON n.key = o.key || '2'
JOIN workspaces w ON w.id = n.workspace_id
WHERE o.key IN ('NCO','WEB','WBH','RMC')
ORDER BY o.key;
