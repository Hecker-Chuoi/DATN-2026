-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: cơ cấu tổ chức nhiều workspace
-- ============================================================================
--
-- NGƯỜI DÙNG (8)
--   usera  Nguyễn Văn An    Chủ sở hữu workspace "Công ty"
--   userb  Trần Thị Bình    Trưởng nhóm Thiết kế · chủ workspace "Khởi nghiệp"
--   userc  Lê Minh Cường    Trưởng nhóm Lập trình
--   userd  Phạm Tiến Dũng   Thành viên nhóm Thiết kế
--   usere  Vũ Thị Giang     Thành viên nhóm Thiết kế
--   userf  Đỗ Quang Phúc    Thành viên nhóm Lập trình
--   userg  Bùi Thanh Quân   Thành viên nhóm Lập trình
--   userh  Hoàng Thu Hà     Chỉ xem (viewer) ở mọi nơi
--
-- CƠ CẤU
--   Workspace "Công ty"     (chủ: a)
--     ├── Nhóm "Thiết kế"   (trưởng nhóm: b · a, d, e, h)
--     │     ├── BRAND  Bộ nhận diện thương hiệu      Scrum
--     │     └── ASSET  Kho tài nguyên thiết kế       Kanban
--     └── Nhóm "Lập trình"  (trưởng nhóm: c · a, f, g, h)
--           ├── WEB    Cổng khách hàng               Scrum
--           └── API    Nền tảng API nội bộ           Kanban
--
--   Workspace "Khởi nghiệp" (chủ: b)
--     └── Nhóm "Sản phẩm"   (trưởng nhóm: b · a, c, h)
--           ├── MVP    Sản phẩm thử nghiệm           Scrum
--           └── SUP    Hỗ trợ người dùng             Kanban
--
--   → a, b, c, h mỗi người thuộc HAI workspace.
--
-- MỖI DỰ ÁN
--   Scrum  : 2 Sprint (Sprint 1 đang chạy, Sprint 2 dự kiến) + Backlog,
--            mỗi nhóm 3–4 công việc, kèm 2 Epic.
--   Kanban : không Sprint, 9 công việc trải trên 3 cột, kèm 2 Epic.
--
-- ----------------------------------------------------------------------------
-- ĐIỀU KIỆN TRƯỚC KHI CHẠY
-- ----------------------------------------------------------------------------
--   1. Flyway work-service đã chạy xong V1 → V5.
--   2. Tám tài khoản a…h đã có trong bảng `users`.
--      Chạy trước để tạo cả trong Keycloak (đăng nhập được, mật khẩu 123456):
--          node scripts/create-demo-users.mjs
--      Bỏ qua bước đó cũng được — script này sẽ tự tạo dòng `users` với
--      keycloak_id ngẫu nhiên. Dữ liệu hiển thị đúng nhưng KHÔNG đăng nhập được.
--   3. Chưa có workspace slug `cong-ty` / `khoi-nghiep`, chưa có dự án
--      BRAND / ASSET / WEB / API / MVP / SUP.
--
-- CHẠY
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-org.sql
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key IN ('BRAND','ASSET','WEB','API','MVP','SUP');
--   DELETE FROM teams WHERE name IN ('Thiết kế','Lập trình','Sản phẩm');
--   DELETE FROM workspaces WHERE slug IN ('cong-ty','khoi-nghiep');
--   (Khoá ngoại CASCADE kéo theo toàn bộ Sprint, công việc, vai trò, lịch sử.)
--   Tài khoản a…h giữ nguyên, chạy lại script này là dựng lại được.
--
-- Toàn bộ nằm trong một giao dịch: sai ở đâu là quay lui hết.
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Tám tài khoản
-- ────────────────────────────────────────────────────────────────────────────
-- Tạo dòng `users` còn thiếu. Nếu đã chạy create-demo-users.mjs thì tất cả đã có
-- sẵn kèm keycloak_id thật, bước này không làm gì.
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
SELECT gen_random_uuid(), gen_random_uuid()::text, 'user' || t.uname, 'user' || t.uname || '@datn.local',
       t.first_name, t.last_name, 'ACTIVE', now() - interval '50 days', now()
FROM (VALUES
    ('a', 'An',    'Nguyễn Văn'),
    ('b', 'Bình',  'Trần Thị'),
    ('c', 'Cường', 'Lê Minh'),
    ('d', 'Dũng',  'Phạm Tiến'),
    ('e', 'Giang', 'Vũ Thị'),
    ('f', 'Phúc',  'Đỗ Quang'),
    ('g', 'Quân',  'Bùi Thanh'),
    ('h', 'Hà',    'Hoàng Thu')
) AS t(uname, first_name, last_name)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username = 'user' || t.uname);

-- Hai loại ID, KHÔNG được lẫn (bẫy lớn nhất của hệ thống):
--   user_id = users.id          → workspaces, workspace_members
--   sub     = users.keycloak_id → MỌI bảng của work-service
-- Username trong Keycloak va bang users la 'usera'..'userh' (realm bat toi
-- thieu 3 ky tu). Ben trong file nay van dung khoa ngan 'a'..'h' cho de doc.
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT substring(u.username from 5) AS uname, u.id AS user_id, u.keycloak_id::uuid AS sub
FROM users u
WHERE u.username IN ('usera','userb','userc','userd','usere','userf','userg','userh');

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_u) <> 8 THEN
        RAISE EXCEPTION 'Thiếu tài khoản demo: chỉ tìm thấy % / 8 trong bảng users.',
            (SELECT count(*) FROM seed_u);
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key IN ('BRAND','ASSET','WEB','API','MVP','SUP')) THEN
        RAISE EXCEPTION 'Đã có dự án demo. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug IN ('cong-ty','khoi-nghiep')) THEN
        RAISE EXCEPTION 'Đã có workspace demo. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Hai workspace
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_ws ON COMMIT DROP AS
SELECT gen_random_uuid() AS ws_id, w.*
FROM (VALUES
    ('CT', 'Công ty',     'cong-ty',     'a', 'Workspace chính của công ty: thiết kế và lập trình.'),
    ('KN', 'Khởi nghiệp', 'khoi-nghiep', 'b', 'Workspace phụ cho sản phẩm khởi nghiệp riêng.')
) AS w(wkey, wname, slug, owner_uname, descr);

INSERT INTO workspaces (id, name, slug, description, created_by, created_at, updated_at)
SELECT w.ws_id, w.wname, w.slug, w.descr, u.user_id, now() - interval '50 days', now()
FROM seed_ws w JOIN seed_u u ON u.uname = w.owner_uname;

-- Thành viên workspace. Thang bậc OWNER > ADMIN > MEMBER > GUEST.
-- h là GUEST: xem được nhưng không tạo được nhóm hay dự án.
CREATE TEMP TABLE seed_wsm ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('CT', 'a', 'OWNER'),  ('CT', 'b', 'ADMIN'),  ('CT', 'c', 'ADMIN'),
    ('CT', 'd', 'MEMBER'), ('CT', 'e', 'MEMBER'), ('CT', 'f', 'MEMBER'),
    ('CT', 'g', 'MEMBER'), ('CT', 'h', 'GUEST'),
    ('KN', 'b', 'OWNER'),  ('KN', 'a', 'MEMBER'), ('KN', 'c', 'MEMBER'),
    ('KN', 'h', 'GUEST')
) AS m(wkey, uname, role);

INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.user_id, m.role,
       CASE WHEN m.role = 'OWNER' THEN NULL ELSE owner.user_id END,
       now() - interval '48 days'
FROM seed_wsm m
JOIN seed_ws w ON w.wkey = m.wkey
JOIN seed_u  u ON u.uname = m.uname
JOIN seed_u  owner ON owner.uname = w.owner_uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Ba nhóm
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_team ON COMMIT DROP AS
SELECT gen_random_uuid() AS team_id, t.*
FROM (VALUES
    ('TK', 'CT', 'Thiết kế',  'b', 'Nhóm thiết kế thương hiệu và tài nguyên hình ảnh.'),
    ('LT', 'CT', 'Lập trình', 'c', 'Nhóm phát triển phần mềm.'),
    ('SP', 'KN', 'Sản phẩm',  'b', 'Nhóm làm sản phẩm khởi nghiệp.')
) AS t(tkey, wkey, tname, owner_uname, descr);

INSERT INTO teams (id, workspace_id, name, description, owner_id, created_at, updated_at)
SELECT t.team_id, w.ws_id, t.tname, t.descr, u.sub, now() - interval '45 days', now()
FROM seed_team t
JOIN seed_ws w ON w.wkey = t.wkey
JOIN seed_u  u ON u.uname = t.owner_uname;

-- Vai trò nhóm quyết định vai trò trong MỌI dự án của nhóm đó
-- (LEADER → ADMINISTRATOR, VIEWER → VIEWER, còn lại → MEMBER).
--
-- a được để là LEADER ở hai nhóm của "Công ty" để đăng nhập bằng a là thấy và
-- quản trị được toàn bộ. Muốn minh hoạ đúng luật "chủ workspace KHÔNG tự động
-- thấy dự án bên trong" thì xoá hai dòng ('TK','a',…) và ('LT','a',…).
CREATE TEMP TABLE seed_tm ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('TK', 'b', 'LEADER'), ('TK', 'a', 'LEADER'),
    ('TK', 'd', 'MEMBER'), ('TK', 'e', 'MEMBER'), ('TK', 'h', 'VIEWER'),

    ('LT', 'c', 'LEADER'), ('LT', 'a', 'LEADER'),
    ('LT', 'f', 'MEMBER'), ('LT', 'g', 'MEMBER'), ('LT', 'h', 'VIEWER'),

    ('SP', 'b', 'LEADER'),
    ('SP', 'a', 'MEMBER'), ('SP', 'c', 'MEMBER'), ('SP', 'h', 'VIEWER')
) AS m(tkey, uname, role);

INSERT INTO team_members (id, team_id, user_id, role, joined_at)
SELECT gen_random_uuid(), t.team_id, u.sub, m.role, now() - interval '45 days'
FROM seed_tm m
JOIN seed_team t ON t.tkey = m.tkey
JOIN seed_u    u ON u.uname = m.uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Sáu dự án và hệ sinh thái đi kèm
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_proj ON COMMIT DROP AS
SELECT
    p.pkey, p.tkey, p.pname, p.ptype, p.pdesc, p.lead_uname,
    gen_random_uuid() AS project_id,
    gen_random_uuid() AS type_epic,  gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
    gen_random_uuid() AS st_todo,    gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
    gen_random_uuid() AS wf_id,      gen_random_uuid() AS scheme_id,
    gen_random_uuid() AS board_id,
    gen_random_uuid() AS col_todo,   gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
    gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer
FROM (VALUES
    ('BRAND', 'TK', 'Bộ nhận diện thương hiệu', 'SOFTWARE_SCRUM',  'b', 'Logo, bảng màu, typography và ấn phẩm truyền thông.'),
    ('ASSET', 'TK', 'Kho tài nguyên thiết kế',  'SOFTWARE_KANBAN', 'b', 'Quản lý kho ảnh và quy trình duyệt tài nguyên.'),
    ('WEB',   'LT', 'Cổng khách hàng',          'SOFTWARE_SCRUM',  'c', 'Cổng web cho khách hàng: xác thực và trang quản trị.'),
    ('API',   'LT', 'Nền tảng API nội bộ',      'SOFTWARE_KANBAN', 'c', 'Cổng API dùng chung và hệ thống giám sát.'),
    ('MVP',   'SP', 'Sản phẩm thử nghiệm',      'SOFTWARE_SCRUM',  'b', 'Luồng dùng thử và thu thập phản hồi người dùng.'),
    ('SUP',   'SP', 'Hỗ trợ người dùng',        'SOFTWARE_KANBAN', 'b', 'Xử lý yêu cầu hỗ trợ và biên soạn tài liệu.')
) AS p(pkey, tkey, pname, ptype, lead_uname, pdesc);

INSERT INTO projects (id, workspace_id, team_id, name, key, description, lead_user_id,
                      default_assignee_type, project_type, is_template, start_date,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, t.team_id, p.pname, p.pkey, p.pdesc, u.sub,
       'PROJECT_LEADER', p.ptype, FALSE, (now() - interval '40 days')::date,
       u.sub, now() - interval '40 days', now()
FROM seed_proj p
JOIN seed_team t ON t.tkey = p.tkey
JOIN seed_ws   w ON w.wkey = t.wkey
JOIN seed_u    u ON u.uname = p.lead_uname;

-- Loại công việc
INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'Hạng mục lớn bao quát nhiều công việc (Epic)',
       'Zap', '#9333EA', 1, FALSE, TRUE, now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'Công việc tiêu chuẩn (Standard task or action item)',
       'CheckSquare', '#3B82F6', 0, FALSE, TRUE, now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.type_sub, p.project_id, 'Subtask', 'SUBTASK', 'Công việc con phụ thuộc (Sub-element of a parent task)',
       'GitCommit', '#06B6D4', -1, TRUE, TRUE, now() - interval '40 days' FROM seed_proj p;

-- Trạng thái (thuộc về từng dự án kể từ V3). TÊN ở đây chính là giá trị ghi vào
-- changelog ở BƯỚC 7 — replayer tra theo tên, không theo UUID.
INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'To Do', 'TODO', 'Initial backlog state', '#64748B',
       now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.st_prog, p.project_id, 'In Progress', 'IN_PROGRESS', 'Work actively ongoing', '#3B82F6',
       now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.st_done, p.project_id, 'Done', 'DONE', 'Task completed', '#10B981',
       now() - interval '40 days' FROM seed_proj p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Default Workflow',
       'Standard 3-state agile workflow for ' || p.pname, TRUE,
       now() - interval '40 days', now() - interval '40 days'
FROM seed_proj p;

INSERT INTO workflow_transitions (id, workflow_id, from_status_id, to_status_id, name)
SELECT gen_random_uuid(), p.wf_id, NULL,        p.st_todo, 'Create'        FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_prog, 'Start Work'    FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_done, 'Complete'      FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_done, p.st_prog, 'Reopen'        FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_todo, 'Stop Progress' FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_done, 'Quick Done'    FROM seed_proj p;

INSERT INTO workflow_schemes (id, project_id, name, description, created_at)
SELECT p.scheme_id, p.project_id, p.pname || ' Workflow Scheme',
       'Default scheme mapping all work item types to the default workflow',
       now() - interval '40 days'
FROM seed_proj p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_proj p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board',
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 'KANBAN' ELSE 'SCRUM' END,
       now() - interval '40 days', now()
FROM seed_proj p;

-- Bảng Kanban được đặt giới hạn WIP tối đa 4 ở cột giữa để có cái minh hoạ.
INSERT INTO board_columns (id, board_id, name, column_order, min_wip_limit, max_wip_limit, created_at)
SELECT p.col_todo, p.board_id, 'TO DO', 0, NULL::int, NULL::int, now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.col_prog, p.board_id, 'IN PROGRESS', 1, NULL::int,
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 4 ELSE NULL END,
       now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.col_done, p.board_id, 'DONE', 2, NULL::int, NULL::int, now() - interval '40 days' FROM seed_proj p;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT p.col_todo, p.st_todo FROM seed_proj p
UNION ALL SELECT p.col_prog, p.st_prog FROM seed_proj p
UNION ALL SELECT p.col_done, p.st_done FROM seed_proj p;

INSERT INTO board_swimlanes (id, board_id, name, strategy, swimlane_order)
SELECT gen_random_uuid(), p.board_id, 'Theo Epic', 'BY_EPIC', 0
FROM seed_proj p WHERE p.ptype = 'SOFTWARE_KANBAN';

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Vai trò và quyền trong dự án
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO project_roles (id, project_id, name, description, created_at)
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Toàn quyền trong dự án',       now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.role_member, p.project_id, 'MEMBER',        'Thành viên thực thi công việc', now() - interval '40 days' FROM seed_proj p
UNION ALL
SELECT p.role_viewer, p.project_id, 'VIEWER',        'Chỉ xem và bình luận',          now() - interval '40 days' FROM seed_proj p;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_admin, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_ADMIN','PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_DELETE',
                  'ISSUE_TRANSITION','ISSUE_ASSIGN','SPRINT_MANAGE','RELEASE_MANAGE',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN','COMMENT_DELETE_ALL',
                  'ATTACHMENT_DELETE_OWN','ATTACHMENT_DELETE_ALL']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_member, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_TRANSITION','ISSUE_ASSIGN',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN',
                  'ATTACHMENT_DELETE_OWN']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_viewer, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_VIEW','COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN']) AS k;

-- Quy đổi vai trò nhóm sang vai trò dự án, đúng như syncTeamMembersToProject().
-- Không có dòng này thì hasPermission() từ chối tất cả (fail-closed).
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE tm.role
           WHEN 'LEADER' THEN p.role_admin
           WHEN 'VIEWER' THEN p.role_viewer
           ELSE p.role_member
       END,
       now() - interval '40 days'
FROM seed_proj p
JOIN seed_tm tm ON tm.tkey = p.tkey
JOIN seed_u  u  ON u.uname = tm.uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Sprint, Epic và công việc
-- ────────────────────────────────────────────────────────────────────────────
-- Chỉ dự án Scrum mới có Sprint. Sprint 1 đang chạy, Sprint 2 dự kiến.
CREATE TEMP TABLE seed_sprint ON COMMIT DROP AS
SELECT gen_random_uuid() AS sprint_id, s.*,
       now() - make_interval(days => s.d_start) AS start_at,
       now() - make_interval(days => s.d_end)   AS end_at,
       -- Cửa sổ rải mốc thời gian: Sprint đang chạy chỉ tính phần đã trôi qua.
       LEAST(now() - make_interval(days => s.d_end), now()) AS window_end
FROM (VALUES
    ('BRAND', 1, 'Sprint 1 — Logo và màu sắc',     'Chốt logo, bảng màu và typography.',       'ACTIVE',  5,  -9),
    ('BRAND', 2, 'Sprint 2 — Ấn phẩm',             'Hoàn thiện bộ ấn phẩm truyền thông.',      'FUTURE', -10, -24),
    ('WEB',   1, 'Sprint 1 — Xác thực',            'Hoàn thiện luồng đăng nhập và bảo mật.',   'ACTIVE',  6,  -8),
    ('WEB',   2, 'Sprint 2 — Trang quản trị',      'Dựng bảng điều khiển cho quản trị viên.',  'FUTURE', -9,  -23),
    ('MVP',   1, 'Sprint 1 — Luồng dùng thử',      'Khách đăng ký và dùng thử được sản phẩm.', 'ACTIVE',  4,  -10),
    ('MVP',   2, 'Sprint 2 — Thu thập phản hồi',   'Đo lường và lắng nghe người dùng thử.',    'FUTURE', -11, -25)
) AS s(pkey, slot, sname, goal, state, d_start, d_end);

INSERT INTO sprints (id, project_id, name, goal, state, start_date, end_date, completed_date,
                     version, created_at, updated_at)
SELECT s.sprint_id, p.project_id, s.sname, s.goal, s.state, s.start_at, s.end_at,
       NULL, 0, LEAST(s.start_at, now()) - interval '2 days', now()
FROM seed_sprint s JOIN seed_proj p ON p.pkey = s.pkey;

CREATE TEMP TABLE seed_epic ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, e.*
FROM (VALUES
    ('BRAND', 1, 'Logo và màu sắc',        'Hệ thống nhận diện cốt lõi.'),
    ('BRAND', 2, 'Ấn phẩm truyền thông',   'Mẫu áp dụng nhận diện lên ấn phẩm.'),
    ('ASSET', 1, 'Thư viện ảnh',           'Kho ảnh dùng chung của công ty.'),
    ('ASSET', 2, 'Quy trình duyệt',        'Cách yêu cầu và duyệt tài nguyên mới.'),
    ('WEB',   1, 'Xác thực',               'Đăng nhập, mật khẩu và bảo mật tài khoản.'),
    ('WEB',   2, 'Trang quản trị',         'Khu vực dành cho quản trị viên.'),
    ('API',   1, 'Cổng API',               'Điểm vào chung cho mọi ứng dụng nội bộ.'),
    ('API',   2, 'Giám sát',               'Theo dõi sức khoẻ và hiệu năng dịch vụ.'),
    ('MVP',   1, 'Luồng dùng thử',         'Từ lúc biết tới sản phẩm đến khi dùng thử.'),
    ('MVP',   2, 'Thu thập phản hồi',      'Khảo sát và đo lường hành vi người dùng.'),
    ('SUP',   1, 'Yêu cầu hỗ trợ',         'Xử lý sự vụ gửi tới từ khách hàng.'),
    ('SUP',   2, 'Tài liệu',               'Tài liệu hướng dẫn và câu hỏi thường gặp.')
) AS e(pkey, slot, summary, descr);

-- Công việc.
--   sprint_slot  : NULL = Backlog (dự án Kanban luôn NULL)
--   cat          : trạng thái cuối cùng — TODO / IN_PROGRESS / DONE
--   assignee     : username, NULL = chưa giao (việc ở Backlog thường chưa giao)
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.*
FROM (VALUES
    -- ═══ BRAND (Scrum) ═══════════════════════════════════════════════════
    ('BRAND', 1,    1, 'Phác thảo ba phương án logo',             5.0, 'DONE',        'd'),
    ('BRAND', 1,    1, 'Chốt bảng màu thương hiệu',               3.0, 'IN_PROGRESS', 'e'),
    ('BRAND', 1,    1, 'Thiết kế bộ typography',                  5.0, 'IN_PROGRESS', 'd'),
    ('BRAND', 1,    1, 'Viết hướng dẫn sử dụng logo',             3.0, 'TODO',        'e'),
    ('BRAND', 2,    2, 'Mẫu danh thiếp và tiêu đề thư',           3.0, 'TODO',        'd'),
    ('BRAND', 2,    2, 'Mẫu bài đăng mạng xã hội',                5.0, 'TODO',        'e'),
    ('BRAND', 2,    2, 'Mẫu slide thuyết trình',                  5.0, 'TODO',        'd'),
    ('BRAND', 2,    2, 'Bộ biểu tượng ứng dụng',                  8.0, 'TODO',        'e'),
    ('BRAND', NULL, 2, 'Thiết kế bao bì sản phẩm',                8.0, 'TODO',        NULL),
    ('BRAND', NULL, 1, 'Hướng dẫn dùng logo trên nền tối',        3.0, 'TODO',        NULL),
    ('BRAND', NULL, NULL, 'Bộ ảnh minh hoạ cho website',         13.0, 'TODO',        NULL),
    ('BRAND', NULL, NULL, 'Chuẩn hoá tên tệp tài nguyên',         2.0, 'TODO',        NULL),

    -- ═══ ASSET (Kanban) ══════════════════════════════════════════════════
    ('ASSET', NULL, 1, 'Dựng cấu trúc thư mục kho ảnh',           3.0, 'DONE',        'd'),
    ('ASSET', NULL, 1, 'Nhập 500 ảnh cũ vào kho',                 5.0, 'DONE',        'e'),
    ('ASSET', NULL, 1, 'Gắn thẻ phân loại cho ảnh',               5.0, 'IN_PROGRESS', 'd'),
    ('ASSET', NULL, 1, 'Nén ảnh dung lượng lớn',                  3.0, 'TODO',        'e'),
    ('ASSET', NULL, 2, 'Quy trình duyệt tài nguyên mới',          5.0, 'DONE',        'b'),
    ('ASSET', NULL, 2, 'Mẫu đơn yêu cầu thiết kế',                3.0, 'IN_PROGRESS', 'e'),
    ('ASSET', NULL, 2, 'Kiểm tra bản quyền ảnh tải về',           8.0, 'TODO',        'd'),
    ('ASSET', NULL, 1, 'Xoá tài nguyên trùng lặp',                3.0, 'TODO',        NULL),
    ('ASSET', NULL, 2, 'Hướng dẫn đặt tên tệp',                   2.0, 'TODO',        NULL),

    -- ═══ WEB (Scrum) ═════════════════════════════════════════════════════
    ('WEB',   1,    1, 'Đăng nhập bằng email',                    5.0, 'DONE',        'f'),
    ('WEB',   1,    1, 'Quên mật khẩu qua email',                 5.0, 'IN_PROGRESS', 'g'),
    ('WEB',   1,    1, 'Xác thực hai lớp',                        8.0, 'IN_PROGRESS', 'f'),
    ('WEB',   1,    1, 'Khoá tài khoản sau 5 lần sai',            3.0, 'TODO',        'g'),
    ('WEB',   2,    2, 'Bảng điều khiển quản trị',                8.0, 'TODO',        'f'),
    ('WEB',   2,    2, 'Quản lý người dùng',                      5.0, 'TODO',        'g'),
    ('WEB',   2,    2, 'Nhật ký hoạt động',                       5.0, 'TODO',        'f'),
    ('WEB',   2,    2, 'Phân quyền theo vai trò',                 8.0, 'TODO',        'g'),
    ('WEB',   NULL, 1, 'Đăng nhập bằng Google',                   5.0, 'TODO',        NULL),
    ('WEB',   NULL, NULL, 'Giao diện tối',                        3.0, 'TODO',        NULL),
    ('WEB',   NULL, 2, 'Xuất báo cáo PDF',                        8.0, 'TODO',        NULL),
    ('WEB',   NULL, NULL, 'Đa ngôn ngữ Việt - Anh',              13.0, 'TODO',        NULL),

    -- ═══ API (Kanban) ════════════════════════════════════════════════════
    ('API',   NULL, 1, 'Dựng cổng API chung',                     8.0, 'DONE',        'f'),
    ('API',   NULL, 1, 'Giới hạn tần suất gọi',                   5.0, 'DONE',        'g'),
    ('API',   NULL, 1, 'Khoá API cho từng ứng dụng',              5.0, 'IN_PROGRESS', 'f'),
    ('API',   NULL, 1, 'Tài liệu OpenAPI tự sinh',                3.0, 'TODO',        'g'),
    ('API',   NULL, 2, 'Thu thập log tập trung',                  8.0, 'DONE',        'f'),
    ('API',   NULL, 2, 'Cảnh báo khi tỷ lệ lỗi tăng',             5.0, 'IN_PROGRESS', 'g'),
    ('API',   NULL, 2, 'Bảng theo dõi độ trễ',                    5.0, 'TODO',        'f'),
    ('API',   NULL, 2, 'Kiểm tra sức khoẻ dịch vụ',               3.0, 'TODO',        NULL),
    ('API',   NULL, 1, 'Chuẩn hoá mã lỗi trả về',                 5.0, 'TODO',        NULL),

    -- ═══ MVP (Scrum) ═════════════════════════════════════════════════════
    ('MVP',   1,    1, 'Trang giới thiệu sản phẩm',               5.0, 'DONE',        'c'),
    ('MVP',   1,    1, 'Đăng ký dùng thử 14 ngày',                8.0, 'IN_PROGRESS', 'a'),
    ('MVP',   1,    1, 'Hướng dẫn sử dụng lần đầu',               5.0, 'TODO',        'c'),
    ('MVP',   2,    2, 'Khảo sát sau khi dùng thử',               3.0, 'TODO',        'a'),
    ('MVP',   2,    2, 'Nút gửi phản hồi nhanh',                  3.0, 'TODO',        'c'),
    ('MVP',   2,    2, 'Thống kê tỷ lệ chuyển đổi',               8.0, 'TODO',        'a'),
    ('MVP',   NULL, NULL, 'Tích hợp thanh toán thử nghiệm',      13.0, 'TODO',        NULL),
    ('MVP',   NULL, 1, 'Mời bạn bè nhận thêm ngày dùng thử',      5.0, 'TODO',        NULL),
    ('MVP',   NULL, NULL, 'Trang bảng giá',                       5.0, 'TODO',        NULL),

    -- ═══ SUP (Kanban) ════════════════════════════════════════════════════
    ('SUP',   NULL, 1, 'Khách không nhận được email kích hoạt',   3.0, 'DONE',        'c'),
    ('SUP',   NULL, 1, 'Lỗi hiển thị trên trình duyệt cũ',        5.0, 'DONE',        'a'),
    ('SUP',   NULL, 1, 'Yêu cầu khôi phục dữ liệu đã xoá',        8.0, 'IN_PROGRESS', 'c'),
    ('SUP',   NULL, 1, 'Khách hỏi về chính sách hoàn tiền',       2.0, 'TODO',        'a'),
    ('SUP',   NULL, 2, 'Viết câu hỏi thường gặp',                 5.0, 'DONE',        'c'),
    ('SUP',   NULL, 2, 'Hướng dẫn tích hợp cho nhà phát triển',   8.0, 'IN_PROGRESS', 'a'),
    ('SUP',   NULL, 2, 'Video hướng dẫn 3 phút',                  5.0, 'TODO',        'c'),
    ('SUP',   NULL, 2, 'Dịch tài liệu sang tiếng Anh',            8.0, 'TODO',        NULL),
    ('SUP',   NULL, 2, 'Gom câu hỏi lặp thành bài viết',          3.0, 'TODO',        NULL)
) AS i(pkey, sprint_slot, epic_slot, summary, pts, cat, assignee);

-- Mã công việc (BRAND-1, BRAND-2…) và thứ hạng. Epic đứng trước.
CREATE TEMP TABLE seed_seq ON COMMIT DROP AS
SELECT pkey, item_id, seq,
       -- LexoRank: '0|' + 6 ký tự + ':' . Cách nhau 100 đơn vị để còn chèn vào giữa.
       '0|' || lpad((seq * 100)::text, 6, '0') || ':' AS rank
FROM (
    SELECT pkey, item_id,
           row_number() OVER (PARTITION BY pkey ORDER BY kind, ord) AS seq
    FROM (
        SELECT pkey, item_id, 0 AS kind, slot AS ord FROM seed_epic
        UNION ALL
        SELECT pkey, item_id, 1 AS kind,
               row_number() OVER (PARTITION BY pkey ORDER BY sprint_slot NULLS LAST, summary) AS ord
        FROM seed_item
    ) z
) y;

INSERT INTO work_items (id, project_id, type_id, status_id, code, summary, description,
                        priority, reporter_id, assignee_id, rank, version, created_at, updated_at)
SELECT e.item_id, p.project_id, p.type_epic, p.st_todo,
       p.pkey || '-' || q.seq, e.summary, e.descr,
       'MEDIUM', lead.sub, NULL, q.rank, 0,
       now() - interval '40 days', now()
FROM seed_epic e
JOIN seed_proj p ON p.pkey = e.pkey
JOIN seed_seq  q ON q.item_id = e.item_id
JOIN seed_u    lead ON lead.uname = p.lead_uname;

INSERT INTO work_items (id, project_id, type_id, status_id, parent_id, sprint_id,
                        code, summary, priority, reporter_id, assignee_id,
                        story_points, rank, version, resolved_at, created_at, updated_at)
SELECT i.item_id, p.project_id, p.type_task,
       CASE i.cat WHEN 'DONE' THEN p.st_done WHEN 'IN_PROGRESS' THEN p.st_prog ELSE p.st_todo END,
       ep.item_id,
       s.sprint_id,
       p.pkey || '-' || q.seq, i.summary,
       CASE WHEN i.pts >= 8 THEN 'HIGH' WHEN i.pts <= 3 THEN 'LOW' ELSE 'MEDIUM' END,
       lead.sub,
       asg.sub,
       i.pts, q.rank,
       CASE i.cat WHEN 'DONE' THEN 2 WHEN 'IN_PROGRESS' THEN 1 ELSE 0 END,
       CASE WHEN i.cat = 'DONE' THEN COALESCE(s.window_end, now() - interval '3 days') END,
       CASE WHEN s.sprint_id IS NULL THEN now() - interval '30 days'
            ELSE LEAST(s.start_at, now()) END,
       now()
FROM seed_item i
JOIN seed_proj p ON p.pkey = i.pkey
JOIN seed_seq  q ON q.item_id = i.item_id
JOIN seed_u    lead ON lead.uname = p.lead_uname
LEFT JOIN seed_epic   ep ON ep.pkey = i.pkey AND ep.slot = i.epic_slot
LEFT JOIN seed_sprint s  ON s.pkey  = i.pkey AND s.slot  = i.sprint_slot
LEFT JOIN seed_u      asg ON asg.uname = i.assignee;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 7 — Lịch sử thay đổi
-- ────────────────────────────────────────────────────────────────────────────
-- Burndown và biểu đồ dòng tích luỹ KHÔNG đọc trạng thái hiện tại mà tái dựng
-- dòng thời gian từ bảng này. Thiếu nó thì báo cáo trống trơn.
-- Replayer tra trạng thái theo TÊN, nên new_value là 'In Progress' / 'Done'.
CREATE TEMP TABLE seed_moment ON COMMIT DROP AS
SELECT i.item_id, i.cat, i.assignee,
       COALESCE(s.start_at,   now() - interval '30 days') AS w_start,
       COALESCE(s.window_end, now() - interval '1 day')   AS w_end,
       (0.15 + 0.55 * (row_number() OVER (PARTITION BY i.pkey, i.sprint_slot ORDER BY i.summary) - 1)::double precision
                    / GREATEST(count(*) OVER (PARTITION BY i.pkey, i.sprint_slot) - 1, 1)) AS frac
FROM seed_item i
LEFT JOIN seed_sprint s ON s.pkey = i.pkey AND s.slot = i.sprint_slot
WHERE i.cat <> 'TODO';

-- To Do → In Progress
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), m.item_id, 'STATUS', 'To Do', 'In Progress',
       COALESCE(asg.sub, lead.sub),
       m.w_start + (m.w_end - m.w_start) * m.frac::double precision
FROM seed_moment m
JOIN seed_item i ON i.item_id = m.item_id
JOIN seed_proj p ON p.pkey = i.pkey
JOIN seed_u lead ON lead.uname = p.lead_uname
LEFT JOIN seed_u asg ON asg.uname = m.assignee;

-- In Progress → Done
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), m.item_id, 'STATUS', 'In Progress', 'Done',
       COALESCE(asg.sub, lead.sub),
       m.w_start + (m.w_end - m.w_start) * LEAST(m.frac + 0.22, 0.98)::double precision
FROM seed_moment m
JOIN seed_item i ON i.item_id = m.item_id
JOIN seed_proj p ON p.pkey = i.pkey
JOIN seed_u lead ON lead.uname = p.lead_uname
LEFT JOIN seed_u asg ON asg.uname = m.assignee
WHERE m.cat = 'DONE';

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 8 — Dãy sinh mã công việc
-- ────────────────────────────────────────────────────────────────────────────
-- AtomicKeySequenceGenerator dùng sequence work_item_seq_<mã viết thường>.
-- Không đẩy sequence lên thì công việc tạo từ giao diện sẽ trùng mã.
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
        EXECUTE format('SELECT setval(%L, %s, true)', seq_name, r.used);
    END LOOP;
END $$;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== Workspace và thành viên ==='
SELECT w.name AS workspace, u.username, m.role
FROM workspaces w
JOIN workspace_members m ON m.workspace_id = w.id
JOIN users u ON u.id = m.user_id
WHERE w.slug IN ('cong-ty', 'khoi-nghiep')
ORDER BY w.name, CASE m.role WHEN 'OWNER' THEN 0 WHEN 'ADMIN' THEN 1 WHEN 'MEMBER' THEN 2 ELSE 3 END, u.username;

\echo ''
\echo '=== Nhóm và thành viên ==='
SELECT w.name AS workspace, t.name AS nhom, u.username, tm.role
FROM teams t
JOIN workspaces w ON w.id = t.workspace_id
JOIN team_members tm ON tm.team_id = t.id
JOIN users u ON u.keycloak_id::uuid = tm.user_id
WHERE w.slug IN ('cong-ty', 'khoi-nghiep')
ORDER BY w.name, t.name, CASE tm.role WHEN 'LEADER' THEN 0 WHEN 'MEMBER' THEN 1 ELSE 2 END, u.username;

\echo ''
\echo '=== Dự án ==='
SELECT w.name AS workspace, t.name AS nhom, p.key AS ma, p.name AS du_an,
       CASE WHEN p.project_type = 'SOFTWARE_KANBAN' THEN 'Kanban' ELSE 'Scrum' END AS kieu,
       (SELECT count(*) FROM sprints s WHERE s.project_id = p.id) AS sprint,
       (SELECT count(*) FROM work_items i WHERE i.project_id = p.id) AS cong_viec,
       (SELECT count(*) FROM work_items i WHERE i.project_id = p.id AND i.sprint_id IS NULL
                                            AND i.story_points IS NOT NULL) AS backlog
FROM projects p
JOIN teams t ON t.id = p.team_id
JOIN workspaces w ON w.id = p.workspace_id
WHERE p.key IN ('BRAND','ASSET','WEB','API','MVP','SUP')
ORDER BY w.name, t.name, p.key;
