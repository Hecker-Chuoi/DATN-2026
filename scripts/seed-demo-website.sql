-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: "Xây dựng website bán hàng trực tuyến"
--             (Tổng quan tiến độ, Giai đoạn, Vận tốc, Đóng góp, Nguy cơ chậm tiến độ)
-- ============================================================================
--
-- Ý ĐỒ
--   Workspace riêng "Demo · Website bán hàng" (slug demo-website-ban-hang), chỉ 2 dự án:
--
--   Mã   Dự án                                  Kiểu    Lịch           Ghi chú
--   WBH  Xây dựng website bán hàng trực tuyến   Scrum   H−33 → H+26    DỰ ÁN CHÍNH, đo theo điểm
--   RMC  Chiến dịch ra mắt cửa hàng trực tuyến  Kanban  H−20 → H+26    dự án phụ, đếm số việc
--
--   WBH có 4 giai đoạn (mỗi giai đoạn 2 tuần):
--     GĐ1 Nền tảng & Danh mục   H−33 → H−20  ĐÃ HOÀN THÀNH  12/13 việc, 46/49 điểm (1 việc chuyển sang GĐ2)
--     GĐ2 Giỏ hàng & Tài khoản  H−19 → H−6   ĐÃ HOÀN THÀNH  11/12 việc, 42/47 điểm (1 việc chuyển sang GĐ3)
--     GĐ3 Thanh toán & Đơn hàng H−5  → H+8   ĐANG CHẠY      3/13 việc xong (12/58 điểm)
--     GĐ4 Quản trị & Ra mắt     H+9  → H+22  DỰ KIẾN
--   → Vận tốc: 46 và 42 điểm. Tổng dự án: đạt ≈ 59% (100/168 điểm), kỳ vọng ≈ 55%
--     theo lịch, không việc nào quá hạn → "Đúng tiến độ".
--
-- NHÓM 10 THÀNH VIÊN (workspace và dự án WBH)
--   Bí danh  Tài khoản    Vai trò                      Vào nhóm  Lịch sử hoàn thành (42 ngày)  Nguy cơ dự kiến
--   lead     :owner       Trưởng dự án (OWNER/ADMIN)   từ đầu    3 việc · 7 điểm               An toàn
--   an       user1        Backend chính (ADMIN ws)     từ đầu    5 việc · 23 điểm              An toàn
--   binh     user2        Backend                      từ đầu    3 việc · 16 điểm              An toàn, sát ngưỡng (VNPay hạn H+4)
--   chi      demo.chi     Frontend                     từ đầu    4 việc · 18 điểm              An toàn
--   dung     demo.dung    DevOps                       từ đầu    4 việc · 12 điểm              An toàn
--   em       demo.em      Kiểm thử                     từ đầu    3 việc · 11 điểm              Cần theo dõi
--   giang    demo.giang   Thiết kế UI/UX               từ đầu    3 việc · 10 điểm              An toàn
--   hai      demo.hai     Frontend — vào giữa GĐ2      H−13      CHỈ 1 VIỆC · 3 điểm           Cần theo dõi (5 điểm hạn H+6)
--   khanh    demo.khanh   Backend — THÀNH VIÊN MỚI     H−2       CHƯA CÓ                        Nguy cơ cao (13 điểm trong ~6 ngày)
--   linh     demo.linh    Kiểm thử — THÀNH VIÊN MỚI    H−1       CHƯA CÓ                        An toàn (3 điểm)
--
--   · hai / khanh / linh chưa đủ 3 việc có điểm đã xong → phân tích dùng năng lực mặc định
--     (1 điểm/ngày) và ghi rõ "Chưa đủ lịch sử hoàn thành". hai có đúng 1 việc trong
--     Sổ ghi công + snapshot đóng góp GĐ2; khanh, linh không có dòng lịch sử nào
--     (không changelog, không Sổ ghi công, không nằm trong snapshot GĐ1/GĐ2).
--   · Sổ ghi công: 2 việc trễ hạn bị trừ điểm (Chi trễ 2 ngày −20%, Bình trễ 1 ngày −10%).
--   · Việc chuyển trạng thái sang Hoàn thành do trưởng dự án duyệt (quy tắc "Tạm hoàn thành").
--   · RMC chỉ có lead, an, giang, chi; 4/8 việc xong.
--
--   Mức nguy cơ phụ thuộc số ngày làm việc (T2–T6) từ hôm nay tới hạn nên có thể lệch
--   một bậc tuỳ thứ trong tuần chạy script.
--
-- THỜI GIAN
--   Mọi ngày tháng tính tương đối theo hôm nay (H, giờ Asia/Ho_Chi_Minh): chạy hôm nào
--   cũng ra đúng bảng trên. Số liệu trôi dần theo ngày (sau ~2 ngày GĐ3 còn ≤ 7 ngày sẽ
--   bật luật 11); muốn về trạng thái chuẩn thì xoá rồi chạy lại.
--
-- ĐĂNG NHẬP
--   :owner (mặc định `tien`) phải ĐÃ có trong bảng users (đã đăng nhập ít nhất 1 lần).
--   Cả 10 người đăng nhập được (mật khẩu 123456) sau khi chạy
--   `node infrastructure/prod/demo/create-tien-do-users.mjs` (trước hoặc sau seed này đều
--   được: script tạo tài khoản Keycloak giữ đúng keycloak_id đang có trong bảng users).
--   Script dùng lại tài khoản đã có (của seed-demo-tien-do.sql), thiếu thì tạo mới.
--
-- ĐIỀU KIỆN
--   Flyway work-service đã chạy tới V22 (progress_tracking). Chưa có workspace slug
--   demo-website-ban-hang, chưa có dự án WBH / RMC. Không phụ thuộc các seed demo khác.
--
-- CHẠY (từ thư mục gốc repo)
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-website.sql
--   PowerShell: Get-Content scripts/seed-demo-website.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
--   Đổi chủ:  ... -v owner=ten_dang_nhap_khac ...
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key IN ('WBH','RMC');
--   DELETE FROM workspaces WHERE slug = 'demo-website-ban-hang';
--   DROP SEQUENCE IF EXISTS work_item_seq_wbh, work_item_seq_rmc;
--   (CASCADE kéo theo giai đoạn, công việc, vai trò, lịch sử, Sổ ghi công, thành viên.
--    Các tài khoản trong bảng users giữ lại; chạy lại script sẽ dùng lại.)
--
-- Toàn bộ nằm trong một giao dịch: sai ở đâu là quay lui hết.
-- ============================================================================

\if :{?owner}
\else
\set owner tien
\endif

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 0 — Hôm nay và kiểm tra điều kiện
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_h ON COMMIT DROP AS
SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS h;

CREATE FUNCTION pg_temp.at_vn(d date, t time) RETURNS timestamptz
LANGUAGE sql IMMUTABLE AS $$ SELECT (d + t) AT TIME ZONE 'Asia/Ho_Chi_Minh' $$;

CREATE TEMP TABLE seed_owner ON COMMIT DROP AS
SELECT u.id AS user_id, u.keycloak_id::uuid AS sub, u.username
FROM users u WHERE u.username = :'owner';

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_owner) <> 1 THEN
        RAISE EXCEPTION 'Không tìm thấy tài khoản chủ trong bảng users (biến owner). Hãy đăng nhập tài khoản đó một lần hoặc chạy với -v owner=...';
    END IF;
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug = 'demo-website-ban-hang') THEN
        RAISE EXCEPTION 'Workspace demo-website-ban-hang đã tồn tại. Xem mục XOÁ ĐI LÀM LẠI ở đầu file.';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key IN ('WBH','RMC')) THEN
        RAISE EXCEPTION 'Đã có dự án mang mã WBH hoặc RMC.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'projects' AND column_name = 'progress_unit')
       OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'work_items' AND column_name = 'in_backlog') THEN
        RAISE EXCEPTION 'Thiếu cột progress_unit / in_backlog — hãy chạy work-service để Flyway áp tới V22 trước.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Người tham gia
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
SELECT gen_random_uuid(), gen_random_uuid()::text, d.username, d.username || '@datn.local',
       d.first_name, d.last_name, 'ACTIVE', now() - make_interval(days => d.age), now()
FROM (VALUES
    ('user1',      'An',    'Nguyễn Văn', 90),
    ('user2',      'Bình',  'Trần Thị',   90),
    ('demo.chi',   'Chi',   'Lê Minh',    90),
    ('demo.dung',  'Dũng',  'Phạm Quốc',  90),
    ('demo.em',    'Em',    'Hoàng Thu',  90),
    ('demo.giang', 'Giang', 'Vũ Hương',   90),
    ('demo.hai',   'Hải',   'Đỗ Minh',    14),
    ('demo.khanh', 'Khánh', 'Bùi Gia',     3),
    ('demo.linh',  'Linh',  'Ngô Thùy',    2)
) AS d(username, first_name, last_name, age)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username = d.username);

-- uname: bí danh dùng ở các bảng bên dưới. join_off: ngày vào dự án WBH so với H.
-- in_rmc: có tham gia dự án phụ RMC hay không.
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT 'lead'::text AS uname, o.user_id, o.sub, 'OWNER'::text AS ws_role, 'ADMINISTRATOR'::text AS proj_role,
       -33 AS join_off, TRUE AS in_rmc
FROM seed_owner o
UNION ALL
SELECT m.uname, u.id, u.keycloak_id::uuid, m.ws_role, 'MEMBER', m.join_off, m.in_rmc
FROM (VALUES
    ('user1',      'an',    'ADMIN',  -33, TRUE),
    ('user2',      'binh',  'MEMBER', -33, FALSE),
    ('demo.chi',   'chi',   'MEMBER', -33, TRUE),
    ('demo.dung',  'dung',  'MEMBER', -33, FALSE),
    ('demo.em',    'em',    'MEMBER', -33, FALSE),
    ('demo.giang', 'giang', 'MEMBER', -33, TRUE),
    ('demo.hai',   'hai',   'MEMBER', -13, FALSE),
    ('demo.khanh', 'khanh', 'MEMBER',  -2, FALSE),
    ('demo.linh',  'linh',  'MEMBER',  -1, FALSE)
) AS m(username, uname, ws_role, join_off, in_rmc)
JOIN users u ON u.username = m.username;

DO $$
BEGIN
    IF (SELECT count(DISTINCT sub) FROM seed_u) <> 10 THEN
        RAISE EXCEPTION 'Nhóm demo phải có đúng 10 người khác nhau (chủ trùng một tài khoản demo?).';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Workspace
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_ws ON COMMIT DROP AS SELECT gen_random_uuid() AS ws_id;

INSERT INTO workspaces (id, name, slug, description, created_by, created_at, updated_at)
SELECT w.ws_id, 'Demo · Website bán hàng', 'demo-website-ban-hang',
       'Nhóm 10 người xây dựng website bán hàng trực tuyến và chuẩn bị chiến dịch ra mắt.',
       o.sub, pg_temp.at_vn(h.h - 40, '08:00'), now()
FROM seed_ws w, seed_owner o, seed_h h;

-- Thành viên cũ vào workspace từ H−40; người mới vào đúng ngày được thêm vào dự án.
INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.sub, u.ws_role,
       CASE WHEN u.uname = 'lead' THEN NULL ELSE o.sub END,
       pg_temp.at_vn(h.h + CASE WHEN u.join_off <= -33 THEN -40 ELSE u.join_off END, '08:00')
FROM seed_ws w, seed_u u, seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Dự án và cấu hình mặc định (giống ProjectServiceImpl.initProjectEcosystem)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_proj ON COMMIT DROP AS
SELECT p.*,
       gen_random_uuid() AS project_id,
       gen_random_uuid() AS type_epic, gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
       gen_random_uuid() AS st_todo,   gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
       gen_random_uuid() AS wf_id,     gen_random_uuid() AS scheme_id, gen_random_uuid() AS board_id,
       gen_random_uuid() AS col_todo,  gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
       gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer
FROM (VALUES
    ('WBH', 'Xây dựng website bán hàng trực tuyến', 'SOFTWARE_SCRUM',  -33, 26,
     'Website thương mại điện tử: danh mục sản phẩm, giỏ hàng, thanh toán VNPay, quản lý đơn hàng và trang quản trị.'),
    ('RMC', 'Chiến dịch ra mắt cửa hàng trực tuyến', 'SOFTWARE_KANBAN', -20, 26,
     'Chuẩn bị nội dung, kênh truyền thông và quảng cáo cho ngày ra mắt website.')
) AS p(pkey, pname, ptype, s_off, e_off, pdesc);

INSERT INTO projects (id, workspace_id, name, key, description, lead_user_id, default_assignee_type,
                      project_type, is_template, start_date, end_date, progress_unit,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, p.pname, p.pkey, p.pdesc, o.sub, 'PROJECT_LEADER',
       p.ptype, FALSE, h.h + p.s_off, h.h + p.e_off, NULL,
       o.sub, pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_proj p, seed_ws w, seed_owner o, seed_h h;

INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'A large body of work that can be broken down into smaller tasks',
       'bookmark', '#904EE2', 1, FALSE, TRUE, now() FROM seed_proj p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'A small piece of work that needs to be done',
       'check-square', '#4BADE8', 0, FALSE, TRUE, now() FROM seed_proj p
UNION ALL
SELECT p.type_sub, p.project_id, 'Sub-task', 'SUBTASK', 'A sub-component of a parent task',
       'corner-down-right', '#4BADE8', -1, TRUE, TRUE, now() FROM seed_proj p;

-- TÊN trạng thái là giá trị ghi vào changelog ở BƯỚC 6 — Burndown / CFD tra theo tên.
INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'Cần làm', 'TODO', 'Công việc chưa bắt đầu', '#4BADE8', now() FROM seed_proj p
UNION ALL
SELECT p.st_prog, p.project_id, 'Đang thực hiện', 'IN_PROGRESS', 'Công việc đang làm', '#F5A623', now() FROM seed_proj p
UNION ALL
SELECT p.st_done, p.project_id, 'Hoàn thành', 'DONE', 'Công việc đã xong và được xác nhận', '#27AE60', now() FROM seed_proj p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Workflow', 'Default Agile Workflow for ' || p.pname, TRUE, now(), now()
FROM seed_proj p;

INSERT INTO workflow_transitions (id, workflow_id, from_status_id, to_status_id, name)
SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_prog, 'Bắt đầu làm' FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_done, 'Hoàn thành' FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_done, p.st_todo, 'Mở lại'     FROM seed_proj p;

INSERT INTO workflow_schemes (id, project_id, name, created_at)
SELECT p.scheme_id, p.project_id, p.pname || ' Workflow Scheme', now() FROM seed_proj p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_proj p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board',
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 'KANBAN' ELSE 'SCRUM' END, now(), now()
FROM seed_proj p;

INSERT INTO board_columns (id, board_id, name, column_order, created_at)
SELECT p.col_todo, p.board_id, 'Cần làm',        0, now() FROM seed_proj p
UNION ALL SELECT p.col_prog, p.board_id, 'Đang thực hiện', 1, now() FROM seed_proj p
UNION ALL SELECT p.col_done, p.board_id, 'Hoàn thành',     2, now() FROM seed_proj p;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT p.col_todo, p.st_todo FROM seed_proj p
UNION ALL SELECT p.col_prog, p.st_prog FROM seed_proj p
UNION ALL SELECT p.col_done, p.st_done FROM seed_proj p;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Vai trò và quyền trong dự án
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO project_roles (id, project_id, name, description, created_at)
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Project administrator with full control', now() FROM seed_proj p
UNION ALL
SELECT p.role_member, p.project_id, 'MEMBER', 'Project member with work item management abilities', now() FROM seed_proj p
UNION ALL
SELECT p.role_viewer, p.project_id, 'VIEWER', 'Read-only access to the project', now() FROM seed_proj p;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_admin, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_ADMIN','PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_DELETE',
                  'ISSUE_TRANSITION','ISSUE_ASSIGN','SPRINT_MANAGE','RELEASE_MANAGE',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN','COMMENT_DELETE_ALL',
                  'ATTACHMENT_DELETE_OWN','ATTACHMENT_DELETE_ALL']) AS k;

-- Thành viên không có ISSUE_ASSIGN (V18).
INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_member, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_TRANSITION',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_viewer, 'PROJECT_VIEW' FROM seed_proj p;

-- Ngày vào dự án: WBH theo join_off; RMC từ ngày dự án bắt đầu.
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE u.proj_role WHEN 'ADMINISTRATOR' THEN p.role_admin ELSE p.role_member END,
       pg_temp.at_vn(h.h + CASE WHEN p.pkey = 'WBH' THEN u.join_off ELSE p.s_off END, '08:00')
FROM seed_proj p, seed_u u, seed_h h
WHERE p.pkey = 'WBH' OR u.in_rmc;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Giai đoạn, hạng mục lớn và công việc
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_sprint ON COMMIT DROP AS
SELECT gen_random_uuid() AS sprint_id, s.*
FROM (VALUES
    ('WBH', 1, 'Giai đoạn 1: Nền tảng & Danh mục sản phẩm', 'Dựng nền tảng, khách xem và lọc được sản phẩm.',      'CLOSED', -33, -20),
    ('WBH', 2, 'Giai đoạn 2: Giỏ hàng & Tài khoản',         'Khách đăng nhập, thêm vào giỏ và dùng mã giảm giá.',   'CLOSED', -19,  -6),
    ('WBH', 3, 'Giai đoạn 3: Thanh toán & Đơn hàng',        'Thanh toán VNPay, tạo và theo dõi đơn hàng.',          'ACTIVE',  -5,   8),
    ('WBH', 4, 'Giai đoạn 4: Quản trị & Ra mắt',            'Trang quản trị, báo cáo, kiểm thử chấp nhận và ra mắt.', 'FUTURE',  9,  22)
) AS s(pkey, slot, sname, goal, state, s_off, e_off);

INSERT INTO sprints (id, project_id, name, goal, state, start_date, end_date, completed_date,
                     version, created_at, updated_at)
SELECT s.sprint_id, p.project_id, s.sname, s.goal, s.state,
       pg_temp.at_vn(h.h + s.s_off, '09:00'),
       pg_temp.at_vn(h.h + s.e_off, '18:00'),
       CASE WHEN s.state = 'CLOSED' THEN pg_temp.at_vn(h.h + s.e_off, '18:00') END,
       0, pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_sprint s JOIN seed_proj p ON p.pkey = s.pkey, seed_h h;

CREATE TEMP TABLE seed_epic ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, e.*
FROM (VALUES
    ('WBH', 1, 'Nền tảng & Hạ tầng'),
    ('WBH', 2, 'Danh mục & Tìm kiếm'),
    ('WBH', 3, 'Giỏ hàng & Tài khoản'),
    ('WBH', 4, 'Thanh toán & Đơn hàng'),
    ('WBH', 5, 'Quản trị & Ra mắt'),
    ('RMC', 1, 'Nội dung & Thương hiệu'),
    ('RMC', 2, 'Quảng cáo & Ra mắt')
) AS e(pkey, slot, summary);

-- Cột: pkey, ord, parent_ord (≠ NULL → công việc con), epic, giai đoạn hiện tại,
--      from_slot (giai đoạn cũ đã chuyển việc này sang khi hoàn tất), tiêu đề,
--      nhóm (TODO | IN_PROGRESS | DONE), ưu tiên, điểm, hạn (ngày so với H),
--      act (DONE: số ngày trước khi hoàn thành; IN_PROGRESS: số ngày từ lúc bắt đầu làm),
--      người làm, c_off (tạo trước H bao nhiêu ngày; NULL = ngày bắt đầu dự án),
--      ước lượng / còn lại (giờ) cho việc đã ghi nhận thời gian.
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.*
FROM (VALUES
    -- WBH · Giai đoạn 1 (đã hoàn thành: 12 việc / 46 điểm; việc 13 chuyển sang GĐ2)
    ('WBH',  1, NULL::int, 1, 1, NULL::int, 'Lập kế hoạch dự án và backlog ban đầu',      'DONE', 'HIGH',   3::numeric, -31, 32, 'lead',  NULL::int, NULL::int, NULL::int),
    ('WBH',  2, NULL, 1, 1, NULL, 'Khởi tạo mã nguồn và quy trình CI/CD',                 'DONE', 'HIGH',   5, -30, 30, 'dung',  NULL, NULL, NULL),
    ('WBH',  3, NULL, 1, 1, NULL, 'Thiết lập môi trường Docker cho nhóm',                 'DONE', 'MEDIUM', 2, -28, 29, 'dung',  NULL, NULL, NULL),
    ('WBH',  4, NULL, 2, 1, NULL, 'Thiết kế CSDL sản phẩm',                               'DONE', 'HIGH',   5, -28, 29, 'an',    NULL, NULL, NULL),
    ('WBH',  5, NULL, 1, 1, NULL, 'Thiết kế logo và bộ nhận diện',                        'DONE', 'MEDIUM', 2, -29, 30, 'giang', NULL, NULL, NULL),
    ('WBH',  6, NULL, 2, 1, NULL, 'Thiết kế giao diện trang chủ (UI kit)',                'DONE', 'MEDIUM', 5, -26, 27, 'giang', NULL, NULL, NULL),
    ('WBH',  7, NULL, 2, 1, NULL, 'API danh mục sản phẩm',                                'DONE', 'HIGH',   5, -25, 25, 'an',    NULL, NULL, NULL),
    ('WBH',  8, NULL, 2, 1, NULL, 'Trang danh sách sản phẩm',                             'DONE', 'MEDIUM', 5, -23, 23, 'chi',   NULL, NULL, NULL),
    ('WBH',  9, NULL, 2, 1, NULL, 'Bộ lọc theo giá và thương hiệu',                       'DONE', 'MEDIUM', 3, -23, 21, 'chi',   NULL, NULL, NULL),  -- trễ 2 ngày
    ('WBH', 10, NULL, 3, 1, NULL, 'API đăng ký và đăng nhập khách hàng',                  'DONE', 'HIGH',   5, -22, 22, 'binh',  NULL, NULL, NULL),
    ('WBH', 11, NULL, 2, 1, NULL, 'Viết kịch bản kiểm thử danh mục',                      'DONE', 'MEDIUM', 3, -21, 21, 'em',    NULL, NULL, NULL),
    ('WBH', 12, NULL, 3, 1, NULL, 'Kiểm thử đăng ký và đăng nhập',                        'DONE', 'MEDIUM', 3, -20, 20, 'em',    NULL, NULL, NULL),
    -- WBH · Giai đoạn 2 (đã hoàn thành: 11 việc / 42 điểm; việc 24 chuyển sang GĐ3)
    ('WBH', 13, NULL, 2, 2, 1,    'Tìm kiếm sản phẩm theo từ khoá',                       'DONE', 'MEDIUM', 3, -14, 15, 'binh',  NULL, NULL, NULL),
    ('WBH', 14, NULL, 4, 2, NULL, 'Phân tích yêu cầu thanh toán và vận chuyển',           'DONE', 'MEDIUM', 2, -17, 17, 'lead',  NULL, NULL, NULL),
    ('WBH', 15, NULL, 2, 2, NULL, 'Trang chi tiết sản phẩm',                              'DONE', 'MEDIUM', 5, -15, 16, 'chi',   NULL, NULL, NULL),
    ('WBH', 16, NULL, 3, 2, NULL, 'Thiết kế giao diện giỏ hàng và thanh toán',            'DONE', 'MEDIUM', 3, -14, 14, 'giang', NULL, NULL, NULL),
    ('WBH', 17, NULL, 3, 2, NULL, 'Giỏ hàng lưu theo phiên',                              'DONE', 'HIGH',   8, -12, 11, 'binh',  NULL, NULL, NULL),  -- trễ 1 ngày
    ('WBH', 18, NULL, 1, 2, NULL, 'Sao lưu CSDL tự động hằng ngày',                       'DONE', 'MEDIUM', 3, -10, 10, 'dung',  NULL, NULL, NULL),
    ('WBH', 19, NULL, 3, 2, NULL, 'Quản lý tồn kho',                                      'DONE', 'HIGH',   5,  -9, 10, 'an',    NULL, NULL, NULL),
    ('WBH', 20, NULL, 3, 2, NULL, 'Trang tài khoản khách hàng',                           'DONE', 'MEDIUM', 3,  -8,  8, 'hai',   12,   NULL, NULL),  -- việc DUY NHẤT của Hải
    ('WBH', 21, NULL, 3, 2, NULL, 'Mã giảm giá',                                          'DONE', 'MEDIUM', 3,  -7,  7, 'an',    NULL, NULL, NULL),
    ('WBH', 22, NULL, 3, 2, NULL, 'Kiểm thử giỏ hàng và mã giảm giá',                     'DONE', 'MEDIUM', 5,  -6,  7, 'em',    NULL, NULL, NULL),
    ('WBH', 23, NULL, 1, 2, NULL, 'Cấu hình HTTPS và tên miền staging',                   'DONE', 'LOW',    2,  -9,  9, 'dung',  NULL, NULL, NULL),
    -- WBH · Giai đoạn 3 (đang chạy)
    ('WBH', 24, NULL, 2, 3, 2,    'Đánh giá sản phẩm bằng sao',                           'IN_PROGRESS', 'MEDIUM', 5,  4, 3, 'chi',   NULL, 10, 2),
    ('WBH', 25, NULL, 4, 3, NULL, 'Tích hợp cổng thanh toán VNPay',                       'IN_PROGRESS', 'HIGH',   8,  4, 4, 'binh',  NULL, 16, 4),
    ('WBH', 26,   25, 4, 3, NULL, 'Tạo chữ ký và kiểm tra HMAC',                          'DONE',        'HIGH',   NULL, 2, 2, 'binh', NULL, NULL, NULL),
    ('WBH', 27,   25, 4, 3, NULL, 'Xử lý IPN callback từ VNPay',                          'TODO',        'HIGH',   NULL, 4, NULL, 'binh', NULL, NULL, NULL),
    ('WBH', 28, NULL, 4, 3, NULL, 'Trang thanh toán một bước',                            'DONE',        'HIGH',   5,  0, 2, 'chi',   NULL, NULL, NULL),
    ('WBH', 29, NULL, 4, 3, NULL, 'API tạo đơn hàng',                                     'DONE',        'HIGH',   5,  1, 1, 'an',    NULL, NULL, NULL),
    ('WBH', 30, NULL, 1, 3, NULL, 'Cập nhật tài liệu đặc tả yêu cầu',                     'DONE',        'LOW',    2, -2, 3, 'lead',  NULL, NULL, NULL),
    ('WBH', 31, NULL, 4, 3, NULL, 'Email xác nhận đơn hàng',                              'IN_PROGRESS', 'MEDIUM', 3,  6, 1, 'an',    NULL, NULL, NULL),
    ('WBH', 32, NULL, 5, 3, NULL, 'Thiết kế giao diện trang quản trị',                    'IN_PROGRESS', 'MEDIUM', 5,  5, 2, 'giang', NULL, 12, 2),
    ('WBH', 33, NULL, 4, 3, NULL, 'Theo dõi trạng thái đơn hàng',                         'TODO',        'MEDIUM', 5,  6, NULL, 'hai',   NULL, NULL, NULL),
    ('WBH', 34, NULL, 4, 3, NULL, 'Trang lịch sử đơn hàng của khách',                     'TODO',        'MEDIUM', 5,  5, NULL, 'khanh', 7,    NULL, NULL),
    ('WBH', 35, NULL, 4, 3, NULL, 'API huỷ đơn và hoàn tiền',                             'TODO',        'HIGH',   8,  8, NULL, 'khanh', 7,    NULL, NULL),
    ('WBH', 36, NULL, 4, 3, NULL, 'Kiểm thử thanh toán đầu-cuối',                         'TODO',        'MEDIUM', 3,  7, NULL, 'linh',  7,    NULL, NULL),
    ('WBH', 37, NULL, 1, 3, NULL, 'Giám sát và ghi log hệ thống',                         'TODO',        'MEDIUM', 2,  8, NULL, 'dung',  NULL, NULL, NULL),
    ('WBH', 38, NULL, 4, 3, NULL, 'Kiểm thử VNPay sandbox',                               'TODO',        'MEDIUM', 2,  6, NULL, 'em',    NULL, NULL, NULL),
    -- WBH · Giai đoạn 4 (dự kiến)
    ('WBH', 39, NULL, 5, 4, NULL, 'Trang quản trị đơn hàng',                              'TODO',        'HIGH',   5, 20, NULL, 'an',    NULL, NULL, NULL),
    ('WBH', 40, NULL, 5, 4, NULL, 'Báo cáo doanh thu theo ngày',                          'TODO',        'MEDIUM', 3, 22, NULL, 'dung',  NULL, NULL, NULL),
    ('WBH', 41, NULL, 5, 4, NULL, 'Phân quyền nhân viên cửa hàng',                        'TODO',        'MEDIUM', 3, 20, NULL, 'binh',  NULL, NULL, NULL),
    ('WBH', 42, NULL, 5, 4, NULL, 'Tối ưu SEO và tốc độ tải trang',                       'TODO',        'MEDIUM', 3, 22, NULL, 'chi',   NULL, NULL, NULL),
    ('WBH', 43, NULL, 5, 4, NULL, 'Kiểm thử chấp nhận (UAT)',                             'TODO',        'HIGH',   3, 22, NULL, 'em',    NULL, NULL, NULL),
    ('WBH', 44, NULL, 5, 4, NULL, 'Ra mắt chính thức website',                            'TODO',        'HIGHEST', 2, 26, NULL, 'lead', NULL, NULL, NULL),
    -- WBH · Kho việc
    ('WBH', 45, NULL, 2, NULL, NULL, 'Hỗ trợ giao diện tiếng Anh',                        'TODO',        'LOW',    3, NULL, NULL, NULL,  10,   NULL, NULL),

    -- RMC · Kanban, đo theo số việc: 4/8 xong
    ('RMC',  1, NULL, 1, NULL, NULL, 'Xây dựng kế hoạch truyền thông ra mắt',             'DONE',        'HIGH',   NULL, -14, 15, 'lead',  NULL, NULL, NULL),
    ('RMC',  2, NULL, 1, NULL, NULL, 'Chụp ảnh sản phẩm cho website',                     'DONE',        'MEDIUM', NULL,  -9, 10, 'giang', NULL, NULL, NULL),
    ('RMC',  3, NULL, 1, NULL, NULL, 'Viết mô tả cho 50 sản phẩm đầu tiên',               'DONE',        'MEDIUM', NULL,  -5,  6, 'chi',   NULL, NULL, NULL),
    ('RMC',  4, NULL, 2, NULL, NULL, 'Lập fanpage và kênh Zalo OA',                       'DONE',        'MEDIUM', NULL,  -3,  4, 'giang', NULL, NULL, NULL),
    ('RMC',  5, NULL, 2, NULL, NULL, 'Thiết kế banner quảng cáo ra mắt',                  'IN_PROGRESS', 'MEDIUM', NULL,   5,  2, 'giang', NULL, NULL, NULL),
    ('RMC',  6, NULL, 2, NULL, NULL, 'Chuẩn bị mã giảm giá cho khách đầu tiên',           'IN_PROGRESS', 'MEDIUM', NULL,   9,  1, 'an',    NULL, NULL, NULL),
    ('RMC',  7, NULL, 2, NULL, NULL, 'Chạy quảng cáo Facebook giai đoạn 1',               'TODO',        'MEDIUM', NULL,  20, NULL, 'lead', NULL, NULL, NULL),
    ('RMC',  8, NULL, 2, NULL, NULL, 'Tổ chức livestream ngày ra mắt',                    'TODO',        'HIGH',   NULL,  26, NULL, 'lead', NULL, NULL, NULL)
) AS i(pkey, ord, parent_ord, epic_slot, sprint_slot, from_slot, summary, cat, prio, pts,
       due_off, act_off, asg, c_off, orig_h, rem_h);

-- Mã công việc: hạng mục lớn trước, rồi công việc theo thứ tự ord.
CREATE TEMP TABLE seed_seq ON COMMIT DROP AS
SELECT pkey, item_id, seq,
       '0|' || lpad((seq * 100)::text, 6, '0') || ':' AS rank
FROM (
    SELECT pkey, item_id, row_number() OVER (PARTITION BY pkey ORDER BY kind, ord) AS seq
    FROM (
        SELECT pkey, item_id, 0 AS kind, slot AS ord FROM seed_epic
        UNION ALL
        SELECT pkey, item_id, 1 AS kind, ord FROM seed_item
    ) z
) y;

-- Hạng mục lớn của dự án Scrum nằm trong Kho việc (không lên bảng giai đoạn).
INSERT INTO work_items (id, project_id, type_id, status_id, code, summary, priority,
                        reporter_id, assignee_id, rank, version, in_backlog, created_at, updated_at)
SELECT e.item_id, p.project_id, p.type_epic, p.st_todo,
       p.pkey || '-' || q.seq, e.summary, 'MEDIUM',
       o.sub, o.sub, q.rank, 0, p.ptype = 'SOFTWARE_SCRUM',
       pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_epic e
JOIN seed_proj p ON p.pkey = e.pkey
JOIN seed_seq  q ON q.item_id = e.item_id,
     seed_owner o, seed_h h;

-- Công việc con đi theo giai đoạn của công việc cha; cha được chèn cùng câu lệnh
-- nên khoá ngoại parent_id được kiểm tra ở cuối câu.
INSERT INTO work_items (id, project_id, type_id, status_id, parent_id, sprint_id, code, summary,
                        priority, resolution, reporter_id, assignee_id, story_points,
                        original_estimate_seconds, remaining_estimate_seconds, time_spent_seconds,
                        rank, version, due_date, resolved_at, in_backlog, created_at, updated_at)
SELECT i.item_id, p.project_id,
       CASE WHEN i.parent_ord IS NULL THEN p.type_task ELSE p.type_sub END,
       CASE i.cat WHEN 'TODO' THEN p.st_todo WHEN 'IN_PROGRESS' THEN p.st_prog ELSE p.st_done END,
       COALESCE(par.item_id, ep.item_id),
       COALESCE(s.sprint_id, ps.sprint_id),
       p.pkey || '-' || q.seq, i.summary, i.prio,
       CASE i.cat WHEN 'DONE' THEN 'DONE' END,
       o.sub, asg.sub, i.pts,
       COALESCE(i.orig_h * 3600, 0), COALESCE(i.rem_h * 3600, 0), COALESCE((i.orig_h - i.rem_h) * 3600, 0),
       q.rank,
       CASE i.cat WHEN 'TODO' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,
       h.h + i.due_off,
       CASE WHEN i.cat = 'DONE' THEN pg_temp.at_vn(h.h - i.act_off, '15:00') END,
       p.ptype = 'SOFTWARE_SCRUM' AND i.sprint_slot IS NULL AND i.parent_ord IS NULL,
       pg_temp.at_vn(CASE WHEN i.c_off IS NULL THEN h.h + p.s_off ELSE h.h - i.c_off END, '08:30'),
       now()
FROM seed_item i
JOIN seed_proj p ON p.pkey = i.pkey
JOIN seed_seq  q ON q.item_id = i.item_id
LEFT JOIN seed_item   par ON par.pkey = i.pkey AND par.ord = i.parent_ord
LEFT JOIN seed_epic   ep  ON ep.pkey  = i.pkey AND ep.slot = i.epic_slot AND i.parent_ord IS NULL
LEFT JOIN seed_sprint s   ON s.pkey   = i.pkey AND s.slot  = i.sprint_slot AND i.parent_ord IS NULL
LEFT JOIN seed_sprint ps  ON ps.pkey  = par.pkey AND ps.slot = par.sprint_slot
LEFT JOIN seed_u      asg ON asg.uname = i.asg,
     seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Lịch sử chuyển trạng thái
-- ────────────────────────────────────────────────────────────────────────────
-- Burndown / CFD tái dựng dòng thời gian từ bảng này (tra trạng thái theo TÊN).
-- Bắt đầu làm: người làm, 2 ngày trước khi xong (không sớm hơn ngày tạo việc).
-- Hoàn thành: trưởng dự án duyệt (chỉ PROJECT_ADMIN đưa được việc vào nhóm DONE).
CREATE TEMP TABLE seed_tl ON COMMIT DROP AS
SELECT i.item_id, i.pkey, i.cat, i.asg, asg.sub AS asg_sub,
       CASE WHEN i.cat = 'DONE' THEN h.h - i.act_off END AS done_day,
       CASE WHEN i.cat = 'IN_PROGRESS' THEN h.h - i.act_off
            WHEN i.cat = 'DONE' THEN GREATEST(h.h - i.act_off - 2,
                 CASE WHEN i.c_off IS NULL THEN h.h + p.s_off ELSE h.h - i.c_off END) END AS start_day
FROM seed_item i
JOIN seed_proj p ON p.pkey = i.pkey
LEFT JOIN seed_u asg ON asg.uname = i.asg,
     seed_h h;

INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), t.item_id, 'STATUS', 'Cần làm', 'Đang thực hiện',
       COALESCE(t.asg_sub, o.sub), pg_temp.at_vn(t.start_day, '10:00')
FROM seed_tl t, seed_owner o
WHERE t.cat <> 'TODO';

INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), t.item_id, 'STATUS', 'Đang thực hiện', 'Hoàn thành',
       o.sub, pg_temp.at_vn(t.done_day, '15:00')
FROM seed_tl t, seed_owner o
WHERE t.cat = 'DONE';

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 7 — Sổ ghi công (giống ContributionReportServiceImpl.handleWorkItemStatusTransition)
-- ────────────────────────────────────────────────────────────────────────────
-- Mỗi việc đã xong có người làm → 1 dòng COMPLETED. Điểm = story points (việc cha có
-- việc con được 0 điểm); trễ hạn trừ 10%/ngày, tối đa 50%.
INSERT INTO contribution_ledger_entries (id, project_id, sprint_id, work_item_id, user_id, points,
                                         entry_type, note, actor_id, created_at)
SELECT gen_random_uuid(), w.project_id, w.sprint_id, w.id, w.assignee_id,
       CASE WHEN x.late_days > 0
            THEN round(x.base * (100 - LEAST(50, x.late_days * 10)) / 100.0, 1)
            ELSE x.base END,
       'COMPLETED',
       CASE WHEN x.late_days > 0
            THEN 'Trễ ' || x.late_days || ' ngày (-' || LEAST(50, x.late_days * 10) || '%)'
            ELSE 'Đúng hạn' END,
       o.sub, w.resolved_at
FROM work_items w
JOIN seed_proj p ON p.project_id = w.project_id
CROSS JOIN LATERAL (
    SELECT CASE WHEN EXISTS (SELECT 1 FROM work_items c WHERE c.parent_id = w.id AND c.deleted_at IS NULL)
                THEN 0 ELSE COALESCE(w.story_points, 0) END AS base,
           GREATEST(0, (w.resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - w.due_date) AS late_days
) x,
     seed_owner o
WHERE w.resolution = 'DONE' AND w.assignee_id IS NOT NULL;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 8 — Snapshot của giai đoạn đã hoàn thành
-- ────────────────────────────────────────────────────────────────────────────
-- 8a. Báo cáo giai đoạn: Tổng quan đọc total_items / completed_items, Vận tốc đọc snapshot_data.
CREATE TEMP TABLE seed_snap ON COMMIT DROP AS
SELECT s.sprint_id, s.pkey, s.slot, s.sname, s.goal, s.s_off, s.e_off,
       count(*) FILTER (WHERE i.sprint_slot = s.slot AND i.cat = 'DONE')                       AS done_items,
       COALESCE(sum(i.pts) FILTER (WHERE i.sprint_slot = s.slot AND i.cat = 'DONE'), 0)        AS done_pts,
       count(*) FILTER (WHERE i.from_slot = s.slot)                                            AS moved_items,
       COALESCE(sum(i.pts) FILTER (WHERE i.from_slot = s.slot), 0)                             AS moved_pts,
       COALESCE(jsonb_agg(jsonb_build_object(
                    'id', i.item_id, 'code', s.pkey || '-' || q.seq, 'summary', i.summary,
                    'typeName', 'Task', 'statusName', 'Hoàn thành', 'statusCategory', 'DONE',
                    'storyPoints', i.pts, 'assigneeId', asg.sub) ORDER BY q.seq)
                FILTER (WHERE i.sprint_slot = s.slot AND i.cat = 'DONE'), '[]'::jsonb)          AS done_json,
       COALESCE(jsonb_agg(jsonb_build_object(
                    'id', i.item_id, 'code', s.pkey || '-' || q.seq, 'summary', i.summary,
                    'typeName', 'Task', 'statusName', 'Cần làm', 'statusCategory', 'TODO',
                    'storyPoints', i.pts, 'assigneeId', asg.sub) ORDER BY q.seq)
                FILTER (WHERE i.from_slot = s.slot), '[]'::jsonb)                               AS moved_json
FROM seed_sprint s
JOIN seed_item i ON i.pkey = s.pkey AND i.parent_ord IS NULL
                AND (i.sprint_slot = s.slot OR i.from_slot = s.slot)
JOIN seed_seq  q ON q.item_id = i.item_id
LEFT JOIN seed_u asg ON asg.uname = i.asg
WHERE s.state = 'CLOSED'
GROUP BY s.sprint_id, s.pkey, s.slot, s.sname, s.goal, s.s_off, s.e_off;

INSERT INTO sprint_report_snapshots (id, sprint_id, total_story_points, completed_story_points,
                                     incomplete_story_points, total_items, completed_items,
                                     snapshot_data, closed_by, closed_at)
SELECT gen_random_uuid(), sn.sprint_id,
       sn.done_pts + sn.moved_pts, sn.done_pts, sn.moved_pts,
       sn.done_items + sn.moved_items, sn.done_items,
       jsonb_build_object(
           'sprintId', sn.sprint_id, 'sprintName', sn.sname, 'goal', sn.goal,
           'startDate',     to_char((h.h + sn.s_off) + time '09:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'endDate',       to_char((h.h + sn.e_off) + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'completedDate', to_char((h.h + sn.e_off) + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'closedAt',      to_char((h.h + sn.e_off) + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'closedBy', o.sub,
           'committedStoryPoints', sn.done_pts + sn.moved_pts,
           'completedStoryPoints', sn.done_pts,
           'incompleteStoryPoints', sn.moved_pts,
           'totalItems', sn.done_items + sn.moved_items,
           'completedItems', sn.done_items,
           'incompleteItems', sn.moved_items,
           'velocityPoints', sn.done_pts,
           'excludeWeekends', true,
           'burndown', '[]'::jsonb,
           'completed', sn.done_json,
           'incomplete', sn.moved_json,
           'movedToSprintId', nxt.sprint_id,
           'movedToSprintName', nxt.sname),
       o.sub, pg_temp.at_vn(h.h + sn.e_off, '18:00')
FROM seed_snap sn
LEFT JOIN seed_sprint nxt ON nxt.pkey = sn.pkey AND nxt.slot = sn.slot + 1,
     seed_owner o, seed_h h;

-- 8b. Đóng băng đóng góp (giống freezeSprintContributionSnapshot): mọi thành viên đã
--     thuộc dự án lúc đóng giai đoạn, kể cả người 0 điểm. Khánh / Linh vào sau nên không có.
INSERT INTO sprint_contribution_snapshots (id, sprint_id, project_id, user_id, total_points,
                                           contribution_percentage, completed_tasks, discussion_count,
                                           bugs_reported, on_time_rate, reopened_count, frozen_at)
SELECT gen_random_uuid(), m.sprint_id, m.project_id, m.user_id, m.pts,
       CASE WHEN m.sprint_total > 0 AND m.pts > 0 THEN round(m.pts * 100 / m.sprint_total, 1) ELSE 0 END,
       m.done_cnt, 0, 0,
       CASE WHEN m.done_cnt > 0 THEN round(m.on_time * 100.0 / m.done_cnt, 1) ELSE 100 END,
       0, m.closed_at
FROM (
    SELECT s.sprint_id, p.project_id, ra.user_id, sp.completed_date AS closed_at,
           COALESCE(sum(l.points), 0)                                          AS pts,
           count(l.id)                                                         AS done_cnt,
           count(l.id) FILTER (WHERE l.note LIKE '%Đúng hạn%')                 AS on_time,
           sum(COALESCE(sum(l.points), 0)) OVER (PARTITION BY s.sprint_id)     AS sprint_total
    FROM seed_sprint s
    JOIN seed_proj p ON p.pkey = s.pkey
    JOIN sprints sp ON sp.id = s.sprint_id
    JOIN role_assignments ra ON ra.project_id = p.project_id AND ra.assigned_at <= sp.completed_date
    LEFT JOIN contribution_ledger_entries l ON l.sprint_id = s.sprint_id AND l.user_id = ra.user_id
    WHERE s.state = 'CLOSED'
    GROUP BY s.sprint_id, p.project_id, ra.user_id, sp.completed_date
) m;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 9 — Dãy sinh mã công việc
-- ────────────────────────────────────────────────────────────────────────────
-- AtomicKeySequenceGenerator dùng work_item_seq_<mã viết thường>; không đẩy lên thì
-- công việc tạo từ giao diện sẽ trùng mã.
DO $$
DECLARE
    r RECORD;
    seq_name text;
BEGIN
    FOR r IN
        SELECT p.pkey, COALESCE(max(q.seq), 0) AS used
        FROM seed_proj p LEFT JOIN seed_seq q ON q.pkey = p.pkey
        GROUP BY p.pkey
    LOOP
        seq_name := 'work_item_seq_' || lower(r.pkey);
        EXECUTE format('CREATE SEQUENCE IF NOT EXISTS %I START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE', seq_name);
        IF r.used > 0 THEN
            EXECUTE format('SELECT setval(%L, %s, true)', seq_name, r.used);
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh (so với bảng ở đầu file)
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== Tiến độ thô (chỉ công việc cấp 0) ==='
SELECT p.key AS ma, p.start_date AS bat_dau, p.end_date AS ket_thuc,
       count(*) FILTER (WHERE t.hierarchy_level = 0)                                   AS tong_viec,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND s.category = 'DONE')           AS xong,
       COALESCE(sum(wi.story_points) FILTER (WHERE t.hierarchy_level = 0), 0)          AS tong_diem,
       COALESCE(sum(wi.story_points) FILTER (WHERE t.hierarchy_level = 0 AND s.category = 'DONE'), 0) AS diem_xong,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND s.category <> 'DONE'
                          AND wi.due_date < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS qua_han
FROM projects p
JOIN work_items wi ON wi.project_id = p.id AND wi.deleted_at IS NULL
JOIN work_item_types t ON t.id = wi.type_id
JOIN statuses s ON s.id = wi.status_id
WHERE p.key IN ('WBH','RMC')
GROUP BY p.id, p.key, p.start_date, p.end_date
ORDER BY p.key DESC;

\echo ''
\echo '=== WBH: lịch sử từng thành viên (42 ngày) và việc đang mở ==='
SELECT u.username, ra.assigned_at::date AS vao_du_an,
       count(wi.id) FILTER (WHERE s.category = 'DONE' AND t.hierarchy_level = 0 AND wi.story_points > 0) AS viec_xong_co_diem,
       COALESCE(sum(wi.story_points) FILTER (WHERE s.category = 'DONE' AND t.hierarchy_level = 0), 0)  AS diem_xong,
       count(wi.id) FILTER (WHERE s.category <> 'DONE' AND t.hierarchy_level = 0)                       AS viec_mo,
       (SELECT count(*) FROM contribution_ledger_entries l WHERE l.project_id = p.id AND l.user_id = ra.user_id) AS so_ghi_cong,
       (SELECT count(*) FROM sprint_contribution_snapshots c WHERE c.project_id = p.id AND c.user_id = ra.user_id) AS snapshot_gd
FROM projects p
JOIN role_assignments ra ON ra.project_id = p.id
JOIN users u ON u.keycloak_id::uuid = ra.user_id
LEFT JOIN work_items wi ON wi.project_id = p.id AND wi.assignee_id = ra.user_id AND wi.deleted_at IS NULL
LEFT JOIN work_item_types t ON t.id = wi.type_id
LEFT JOIN statuses s ON s.id = wi.status_id
WHERE p.key = 'WBH'
GROUP BY p.id, u.username, ra.user_id, ra.assigned_at
ORDER BY ra.assigned_at, diem_xong DESC;
