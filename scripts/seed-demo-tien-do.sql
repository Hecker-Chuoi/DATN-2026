-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: Quản lý tiến độ (tab Tổng quan, thẻ dự án)
-- ============================================================================
--
-- Ý ĐỒ
--   Một workspace riêng "Demo · Quản lý tiến độ" gồm 7 dự án, mỗi dự án được
--   dựng để rơi đúng vào một tình trạng của bảng luật BR-H. Mở danh sách dự án là
--   thấy đủ huy hiệu; lọc "Chậm tiến độ" ra đúng 2 dự án.
--
--   MỌI NGÀY THÁNG TÍNH TƯƠNG ĐỐI theo "hôm nay" (H, giờ Asia/Ho_Chi_Minh), nên
--   chạy script hôm nào thì tình trạng cũng như bảng dưới. Số liệu sẽ "trôi" dần
--   theo thời gian; muốn trở lại trạng thái chuẩn thì xoá đi chạy lại.
--
--   Mã   Dự án                         Kiểu        Lịch          Kỳ vọng  Đạt     Tình trạng     Luật quyết định
--   QTC  Quán Trà Chanh Phố            Chu kỳ      H−40 → H+20   66%      57%     Có rủi ro      8: việc ưu tiên Cao quá hạn
--                                                                                                (+ luật 9, luật 11: GĐ2 còn 2 ngày mới 66%)
--   WEB  Website bán hàng trực tuyến   Chu kỳ/điểm H−30 → H+30   50%      59%     Đúng tiến độ   12 (đo theo điểm: 60/101)
--   MUA  Mùa vụ xoài VietGAP 2026      Chu kỳ      H−60 → H+30   66%      30%     Chậm tiến độ   4: chậm 36 điểm %
--                                                                                                (+ luật 6: Đợt 2 quá hạn 5 ngày, luật 8, 9)
--   CSK  Vận hành quán & CSKH          Liên tục    H−45 → (trống) —      41%     Chậm tiến độ   5: 3/7 việc mở đã quá hạn
--                                                                                                (ghi chú: chưa đặt ngày kết thúc)
--   SKN  Sự kiện khai trương CN2       Liên tục    H−25 → H−2    —        100%    Đã hoàn thành  2 (1 việc đã hủy không tính)
--   MKT  Chiến dịch Marketing Tết 2027 Liên tục    H−6  → H+54   10%      20%     Đúng tiến độ   12 (ghi chú: nhiều việc chưa có hạn)
--   TD   Kế hoạch tuyển dụng 2027      Liên tục    H    → H+60   —        —       Chưa có dữ liệu 1 (dự án trống → màn hình rỗng)
--
--   Những điểm khác minh hoạ được:
--   · QTC: GĐ1 đã hoàn tất có snapshot (6/7 → "số liệu lúc hoàn tất"), 1 việc
--     "Sẽ không làm", việc con không cộng vào %, Kho việc còn 1 việc.
--   · WEB: 2 chu kỳ đã đóng có snapshot → biểu đồ Vận tốc có dữ liệu; đo theo điểm.
--   · MUA: Đợt 2 đang chạy đã quá ngày kết thúc (trạng thái "Quá hạn").
--   · Ô "Quá hạn" / "Sắp đến hạn" bấm được để mở Bảng đã lọc.
--
-- NGƯỜI THAM GIA
--   Chủ workspace và trưởng mọi dự án là tài khoản :owner (mặc định `tien`) —
--   phải ĐÃ TỒN TẠI trong bảng users (tức là đã đăng nhập ít nhất một lần).
--   Sáu thành viên demo: user1 (An, ADMIN workspace), user2 (Bình), demo.chi,
--   demo.dung, demo.em, demo.giang (người chỉ xem - VIEWER).
--   user1 / user2 ĐĂNG NHẬP ĐƯỢC (mật khẩu 123456) nếu chạy
--   `node scripts/create-tien-do-users.mjs` TRƯỚC script này (hoặc sau, với CSDL đã
--   seed: script giữ nguyên keycloak_id nên dữ liệu vẫn khớp). Bốn người demo.* còn
--   lại chỉ có trong bảng users với keycloak_id ngẫu nhiên: hiện tên, nhận việc,
--   nhưng KHÔNG đăng nhập được.
--
-- ĐIỀU KIỆN
--   1. Flyway work-service đã chạy tới V9 (progress_tracking).
--   2. Chưa có workspace slug `demo-tien-do`, chưa có dự án QTC/WEB/MUA/CSK/SKN/MKT/TD.
--
-- CHẠY (từ thư mục gốc repo)
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-tien-do.sql
--   Đổi chủ:  ... -v owner=ten_dang_nhap_khac ...
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key IN ('QTC','WEB','MUA','CSK','SKN','MKT','TD');
--   DELETE FROM workspaces WHERE slug = 'demo-tien-do';
--   DROP SEQUENCE IF EXISTS work_item_seq_qtc, work_item_seq_web, work_item_seq_mua,
--       work_item_seq_csk, work_item_seq_skn, work_item_seq_mkt, work_item_seq_td;
--   (Khoá ngoại CASCADE kéo theo chu kỳ, công việc, vai trò, lịch sử, thành viên.
--    Sáu tài khoản user1, user2, demo.* giữ lại; chạy lại script sẽ dùng lại.)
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

-- Mốc giờ trong ngày theo giờ Việt Nam, trả về timestamptz.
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
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug = 'demo-tien-do') THEN
        RAISE EXCEPTION 'Workspace demo-tien-do đã tồn tại. Xem mục XOÁ ĐI LÀM LẠI ở đầu file.';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key IN ('QTC','WEB','MUA','CSK','SKN','MKT','TD')) THEN
        RAISE EXCEPTION 'Đã có dự án mang mã QTC/WEB/MUA/CSK/SKN/MKT/TD.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'projects' AND column_name = 'progress_unit') THEN
        RAISE EXCEPTION 'Thiếu cột projects.progress_unit — hãy chạy work-service để Flyway áp V9 trước.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Người tham gia
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
SELECT gen_random_uuid(), gen_random_uuid()::text, d.username, d.username || '@datn.local',
       d.first_name, d.last_name, 'ACTIVE', now() - interval '90 days', now()
FROM (VALUES
    ('user1',      'An',    'Nguyễn Văn'),
    ('user2',      'Bình',  'Trần Thị'),
    ('demo.chi',   'Chi',   'Lê Minh'),
    ('demo.dung',  'Dũng',  'Phạm Quốc'),
    ('demo.em',    'Em',    'Hoàng Thu'),
    ('demo.giang', 'Giang', 'Vũ Hương')
) AS d(username, first_name, last_name)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username = d.username);

-- uname là bí danh dùng trong các bảng dữ liệu bên dưới; 'lead' = tài khoản chủ.
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT 'lead' AS uname, o.user_id, o.sub, 'OWNER' AS ws_role, 'ADMINISTRATOR' AS proj_role FROM seed_owner o
UNION ALL
SELECT CASE u.username WHEN 'user1' THEN 'an' WHEN 'user2' THEN 'binh' ELSE substring(u.username from 6) END,
       u.id, u.keycloak_id::uuid,
       CASE u.username WHEN 'user1' THEN 'ADMIN' WHEN 'demo.giang' THEN 'GUEST' ELSE 'MEMBER' END,
       CASE u.username WHEN 'demo.giang' THEN 'VIEWER' ELSE 'MEMBER' END
FROM users u
WHERE u.username IN ('user1','user2','demo.chi','demo.dung','demo.em','demo.giang');

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Workspace
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_ws ON COMMIT DROP AS SELECT gen_random_uuid() AS ws_id;

INSERT INTO workspaces (id, name, slug, description, created_by, created_at, updated_at)
SELECT w.ws_id, 'Demo · Quản lý tiến độ', 'demo-tien-do',
       'Bảy dự án minh hoạ đủ các tình trạng tiến độ: đúng tiến độ, có rủi ro, chậm, hoàn thành, chưa có dữ liệu.',
       o.sub, now() - interval '60 days', now()
FROM seed_ws w, seed_owner o;

-- workspace-service (V6) lưu Keycloak sub, không phải users.id của identity.
INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.sub, u.ws_role,
       CASE WHEN u.uname = 'lead' THEN NULL ELSE o.sub END,
       now() - interval '60 days'
FROM seed_ws w, seed_u u, seed_owner o;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Dự án và cấu hình mặc định (giống ProjectServiceImpl.createProject)
-- ────────────────────────────────────────────────────────────────────────────
-- s_off / e_off: ngày bắt đầu / kết thúc so với H (âm = quá khứ). unit NULL = mặc định theo loại.
CREATE TEMP TABLE seed_proj ON COMMIT DROP AS
SELECT p.*,
       gen_random_uuid() AS project_id,
       gen_random_uuid() AS type_epic, gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
       gen_random_uuid() AS st_todo,   gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
       gen_random_uuid() AS wf_id,     gen_random_uuid() AS scheme_id, gen_random_uuid() AS board_id,
       gen_random_uuid() AS col_todo,  gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
       gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer
FROM (VALUES
    ('QTC', 'Quán Trà Chanh Phố',            'SOFTWARE_SCRUM',  -40,  20, 'ITEM_COUNT',
     'Mở quán trà chanh tại phố cổ: pháp lý, thi công, tuyển dụng và khai trương theo 3 giai đoạn.'),
    ('WEB', 'Website bán hàng trực tuyến',   'SOFTWARE_SCRUM',  -30,  30, NULL,
     'Cửa hàng trực tuyến cho chuỗi trà chanh: danh mục, giỏ hàng, thanh toán và quản trị.'),
    ('MUA', 'Mùa vụ xoài VietGAP 2026',      'SOFTWARE_SCRUM',  -60,  30, 'ITEM_COUNT',
     'Chăm sóc vườn xoài 5 ha theo chuẩn VietGAP, chia 3 đợt từ phục hồi cây tới xuất bán.'),
    ('CSK', 'Vận hành quán & CSKH',          'SOFTWARE_KANBAN', -45, NULL, NULL,
     'Việc vận hành hằng ngày sau khai trương: bảo trì, nhập hàng, xử lý phản hồi khách.'),
    ('SKN', 'Sự kiện khai trương chi nhánh 2', 'SOFTWARE_KANBAN', -25, -2, NULL,
     'Tổ chức lễ khai trương chi nhánh Hoàn Kiếm.'),
    ('MKT', 'Chiến dịch Marketing Tết 2027', 'SOFTWARE_KANBAN',  -6,  54, NULL,
     'Nội dung, quảng cáo và hợp tác KOL cho mùa Tết.'),
    ('TD',  'Kế hoạch tuyển dụng 2027',      'SOFTWARE_KANBAN',   0,  60, NULL,
     'Dự án vừa lập, chưa có công việc nào.')
) AS p(pkey, pname, ptype, s_off, e_off, unit, pdesc);

INSERT INTO projects (id, workspace_id, name, key, description, lead_user_id, default_assignee_type,
                      project_type, is_template, start_date, end_date, progress_unit,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, p.pname, p.pkey, p.pdesc, o.sub, 'PROJECT_LEADER',
       p.ptype, FALSE, h.h + p.s_off, h.h + p.e_off, p.unit,
       o.sub, pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_proj p, seed_ws w, seed_owner o, seed_h h;

INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'Hạng mục lớn bao quát nhiều công việc (Epic)',
       'Zap', '#9333EA', 1, FALSE, TRUE, now() FROM seed_proj p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'Công việc tiêu chuẩn (Standard task or action item)',
       'CheckSquare', '#3B82F6', 0, FALSE, TRUE, now() FROM seed_proj p
UNION ALL
SELECT p.type_sub, p.project_id, 'Subtask', 'SUBTASK', 'Công việc con phụ thuộc (Sub-element of a parent task)',
       'GitCommit', '#06B6D4', -1, TRUE, TRUE, now() FROM seed_proj p;

-- TÊN trạng thái là giá trị ghi vào changelog ở BƯỚC 6 — replayer tra theo tên.
INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'To Do', 'TODO', 'Initial backlog state', '#64748B', now() FROM seed_proj p
UNION ALL
SELECT p.st_prog, p.project_id, 'In Progress', 'IN_PROGRESS', 'Work actively ongoing', '#3B82F6', now() FROM seed_proj p
UNION ALL
SELECT p.st_done, p.project_id, 'Done', 'DONE', 'Task completed', '#10B981', now() FROM seed_proj p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Default Workflow',
       'Standard 3-state agile workflow for ' || p.pname, TRUE, now(), now()
FROM seed_proj p;

INSERT INTO workflow_transitions (id, workflow_id, from_status_id, to_status_id, name)
SELECT gen_random_uuid(), p.wf_id, NULL,      p.st_todo, 'Create'        FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_prog, 'Start Work'    FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_done, 'Complete'      FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_done, p.st_prog, 'Reopen'        FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_todo, 'Stop Progress' FROM seed_proj p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_done, 'Quick Done'    FROM seed_proj p;

INSERT INTO workflow_schemes (id, project_id, name, description, created_at)
SELECT p.scheme_id, p.project_id, p.pname || ' Workflow Scheme',
       'Default scheme mapping all work item types to the default workflow', now()
FROM seed_proj p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_proj p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board',
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 'KANBAN' ELSE 'SCRUM' END, now(), now()
FROM seed_proj p;

INSERT INTO board_columns (id, board_id, name, column_order, min_wip_limit, max_wip_limit, created_at)
SELECT p.col_todo, p.board_id, 'TO DO', 0, NULL::int, NULL::int, now() FROM seed_proj p
UNION ALL
SELECT p.col_prog, p.board_id, 'IN PROGRESS', 1, NULL::int,
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 4 ELSE NULL END, now() FROM seed_proj p
UNION ALL
SELECT p.col_done, p.board_id, 'DONE', 2, NULL::int, NULL::int, now() FROM seed_proj p;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT p.col_todo, p.st_todo FROM seed_proj p
UNION ALL SELECT p.col_prog, p.st_prog FROM seed_proj p
UNION ALL SELECT p.col_done, p.st_done FROM seed_proj p;

INSERT INTO board_swimlanes (id, board_id, name, strategy, swimlane_order)
SELECT gen_random_uuid(), p.board_id, 'Theo Epic', 'BY_EPIC', 0
FROM seed_proj p WHERE p.ptype = 'SOFTWARE_KANBAN';

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Vai trò và quyền trong dự án
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO project_roles (id, project_id, name, description, created_at)
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Toàn quyền trong dự án',       now() FROM seed_proj p
UNION ALL
SELECT p.role_member, p.project_id, 'MEMBER',        'Thành viên thực thi công việc', now() FROM seed_proj p
UNION ALL
SELECT p.role_viewer, p.project_id, 'VIEWER',        'Chỉ xem và bình luận',          now() FROM seed_proj p;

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

-- Không có role_assignment thì hasPermission() từ chối (fail-closed).
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE u.proj_role WHEN 'ADMINISTRATOR' THEN p.role_admin
                        WHEN 'VIEWER' THEN p.role_viewer
                        ELSE p.role_member END,
       pg_temp.at_vn(h.h + p.s_off, '08:00')
FROM seed_proj p, seed_u u, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Chu kỳ, hạng mục lớn và công việc
-- ────────────────────────────────────────────────────────────────────────────
-- moved_items / moved_pts: số việc dở đã chuyển sang chu kỳ sau khi hoàn tất (ghi vào snapshot).
CREATE TEMP TABLE seed_sprint ON COMMIT DROP AS
SELECT gen_random_uuid() AS sprint_id, s.*
FROM (VALUES
    ('QTC', 1, 'Giai đoạn 1: Pháp lý & Mặt bằng',      'Có mặt bằng, giấy phép và concept thương hiệu.', 'CLOSED', -40, -20, 1, 0),
    ('QTC', 2, 'Giai đoạn 2: Thi công & Thiết bị',     'Hoàn thiện quầy bar, máy móc và menu.',          'ACTIVE', -20,   2, 0, 0),
    ('QTC', 3, 'Giai đoạn 3: Tuyển dụng & Khai trương', 'Đủ nhân sự, chạy thử và khai trương.',          'FUTURE',   2,  20, 0, 0),
    ('WEB', 1, 'Chu kỳ 1 — Danh mục sản phẩm',          'Khách xem và lọc được sản phẩm.',                'CLOSED', -30, -17, 1, 5),
    ('WEB', 2, 'Chu kỳ 2 — Giỏ hàng',                   'Thêm vào giỏ, mã giảm giá, tồn kho.',            'CLOSED', -17,  -4, 1, 5),
    ('WEB', 3, 'Chu kỳ 3 — Thanh toán',                 'Thanh toán trực tuyến và theo dõi đơn.',         'ACTIVE',  -4,  10, 0, 0),
    ('WEB', 4, 'Chu kỳ 4 — Quản trị & Báo cáo',         'Báo cáo, phân quyền và đánh giá sản phẩm.',      'FUTURE',  10,  24, 0, 0),
    ('MUA', 1, 'Đợt 1: Phục hồi cây & Tỉa cành',        'Cây phục hồi sau thu hoạch, tán thông thoáng.',  'CLOSED', -60, -35, 2, 0),
    ('MUA', 2, 'Đợt 2: Kích hoa & Nuôi quả non',        'Ra hoa đồng loạt, giữ quả non an toàn.',         'ACTIVE', -35,  -5, 0, 0),
    ('MUA', 3, 'Đợt 3: Bao trái, Thu hái & Xuất bán',   'Thu hoạch đạt chuẩn và bán hết lô đầu.',         'FUTURE',   1,  30, 0, 0)
) AS s(pkey, slot, sname, goal, state, s_off, e_off, moved_items, moved_pts);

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
    ('QTC', 1, 'Pháp lý & Mặt bằng',    'TODO'),
    ('QTC', 2, 'Thi công & Thiết bị',   'TODO'),
    ('QTC', 3, 'Nhân sự & Khai trương', 'TODO'),
    ('WEB', 1, 'Danh mục & Tìm kiếm',   'TODO'),
    ('WEB', 2, 'Giỏ hàng & Thanh toán', 'TODO'),
    ('WEB', 3, 'Quản trị & Báo cáo',    'TODO'),
    ('MUA', 1, 'Chăm sóc cây',          'TODO'),
    ('MUA', 2, 'Phòng trừ sâu bệnh',    'TODO'),
    ('MUA', 3, 'Thu hoạch & Tiêu thụ',  'TODO'),
    ('CSK', 1, 'Vận hành quán',         'TODO'),
    ('CSK', 2, 'Chăm sóc khách hàng',   'TODO'),
    ('SKN', 1, 'Chuẩn bị sự kiện',      'DONE'),
    ('MKT', 1, 'Nội dung',              'TODO'),
    ('MKT', 2, 'Quảng cáo',             'TODO')
) AS e(pkey, slot, summary, ecat);

-- Cột: pkey, ord, parent_ord (≠ NULL → công việc con), epic, chu kỳ, tiêu đề,
--      nhóm (TODO | IN_PROGRESS | DONE | CANCELED = Done + "Sẽ không làm"), ưu tiên, điểm,
--      hạn (ngày so với H), act (số ngày trước khi chuyển trạng thái lần cuối),
--      người làm, c_off (số ngày trước khi tạo; NULL = ngày bắt đầu dự án).
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.*
FROM (VALUES
    -- QTC · Giai đoạn 1 (đã hoàn tất: 6 xong, 1 việc dở đã chuyển sang GĐ2)
    ('QTC',  1, NULL::int, 1, 1, 'Khảo sát và chốt mặt bằng phố cổ',             'DONE',        'MEDIUM',  NULL::numeric, -36, 37, 'an',   NULL::int),
    ('QTC',  2, NULL, 1, 1, 'Ký hợp đồng thuê mặt bằng 3 năm',                    'DONE',        'HIGH',    NULL, -33, 34, 'lead', NULL),
    ('QTC',  3, NULL, 1, 1, 'Đăng ký hộ kinh doanh',                              'DONE',        'HIGH',    NULL, -28, 29, 'binh', NULL),
    ('QTC',  4, NULL, 1, 1, 'Thiết kế concept nhận diện thương hiệu',             'DONE',        'MEDIUM',  NULL, -25, 26, 'chi',  NULL),
    ('QTC',  5, NULL, 1, 1, 'Lên bản vẽ bố trí quầy bar và chỗ ngồi',             'DONE',        'MEDIUM',  NULL, -23, 23, 'chi',  NULL),
    ('QTC',  6, NULL, 1, 1, 'Chốt ngân sách đầu tư ban đầu',                      'DONE',        'HIGH',    NULL, -21, 21, 'lead', NULL),
    -- QTC · Giai đoạn 2 (đang chạy, còn 2 ngày: 6/9 xong, 1 việc đã hủy)
    ('QTC',  7, NULL, 1, 2, 'Nộp hồ sơ ĐKKD và Giấy chứng nhận ATTP',             'IN_PROGRESS', 'HIGH',    NULL,  -3,  6, 'binh', NULL),
    ('QTC',  8, NULL, 2, 2, 'Thi công điện nước quầy bar',                        'DONE',        'HIGH',    NULL, -12, 13, 'dung', NULL),
    ('QTC',  9, NULL, 2, 2, 'Lắp đặt nội thất và bàn ghế',                        'DONE',        'MEDIUM',  NULL,  -8,  9, 'dung', NULL),
    ('QTC', 10, NULL, 2, 2, 'Mua máy pha chế và tủ mát',                          'DONE',        'HIGH',    NULL, -10, 11, 'an',   NULL),
    ('QTC', 11, NULL, 2, 2, 'Lắp biển hiệu và đèn trang trí',                     'DONE',        'LOW',     NULL,  -3,  4, 'dung', NULL),
    ('QTC', 12, NULL, 2, 2, 'Chốt nhà cung cấp chanh và trà',                     'DONE',        'MEDIUM',  NULL,  -5,  6, 'an',   NULL),
    ('QTC', 13, NULL, 2, 2, 'Thử công thức 12 món đồ uống',                       'DONE',        'MEDIUM',  NULL,  -1,  2, 'em',   NULL),
    ('QTC', 14, NULL, 2, 2, 'Thiết kế và in menu',                                'IN_PROGRESS', 'MEDIUM',  NULL,   1,  3, 'chi',  NULL),
    ('QTC', 15, NULL, 2, 2, 'Lắp camera và hệ thống bán hàng (POS)',              'TODO',        'MEDIUM',  NULL,   2, NULL, 'dung', NULL),
    ('QTC', 16, NULL, 2, 2, 'Làm quầy bánh ngọt đi kèm',                          'CANCELED',    'LOW',     NULL,   2,  5, 'em',   NULL),
    ('QTC', 17,   14, 2, 2, 'Chụp ảnh món cho menu',                              'DONE',        'MEDIUM',  NULL,   0,  4, 'em',   NULL),
    ('QTC', 18,   14, 2, 2, 'Duyệt bản in thử menu',                              'TODO',        'MEDIUM',  NULL,   1, NULL, 'chi',  NULL),
    -- QTC · Giai đoạn 3 (dự kiến)
    ('QTC', 19, NULL, 3, 3, 'Tuyển 4 nhân viên pha chế',                          'TODO',        'HIGH',    NULL,   6, NULL, 'lead', NULL),
    ('QTC', 20, NULL, 3, 3, 'Đào tạo quy trình phục vụ',                          'TODO',        'MEDIUM',  NULL,  12, NULL, 'em',   NULL),
    ('QTC', 21, NULL, 3, 3, 'Chạy thử 3 ngày mời bạn bè',                         'TODO',        'MEDIUM',  NULL,  16, NULL, 'an',   NULL),
    ('QTC', 22, NULL, 3, 3, 'Chạy quảng cáo khai trương',                         'TODO',        'MEDIUM',  NULL,  17, NULL, 'chi',  NULL),
    ('QTC', 23, NULL, 3, 3, 'Tổ chức lễ khai trương',                             'TODO',        'HIGH',    NULL,  20, NULL, 'lead', NULL),
    -- QTC · Kho việc
    ('QTC', 24, NULL, 3, NULL, 'Đăng ký bán trên ứng dụng giao đồ ăn',            'TODO',        'LOW',     NULL, NULL, NULL, NULL, 3),

    -- WEB · Chu kỳ 1, 2 (đã hoàn tất)
    ('WEB',  1, NULL, 1, 1, 'Thiết kế CSDL sản phẩm',                             'DONE',        'MEDIUM',  3, -28, 27, 'an',   NULL),
    ('WEB',  2, NULL, 1, 1, 'API danh mục sản phẩm',                              'DONE',        'MEDIUM',  5, -25, 24, 'an',   NULL),
    ('WEB',  3, NULL, 1, 1, 'Trang danh sách sản phẩm',                           'DONE',        'MEDIUM',  5, -22, 22, 'chi',  NULL),
    ('WEB',  4, NULL, 1, 1, 'Bộ lọc theo giá và thương hiệu',                     'DONE',        'MEDIUM',  3, -20, 20, 'chi',  NULL),
    ('WEB',  5, NULL, 3, 1, 'Đăng nhập trang quản trị',                           'DONE',        'HIGH',    5, -18, 18, 'binh', NULL),
    ('WEB',  6, NULL, 1, 2, 'Tìm kiếm toàn văn',                                  'DONE',        'MEDIUM',  5, -14, 14, 'an',   NULL),
    ('WEB',  7, NULL, 2, 2, 'Giỏ hàng lưu theo phiên',                            'DONE',        'HIGH',    8, -11, 11, 'binh', NULL),
    ('WEB',  8, NULL, 2, 2, 'Trang chi tiết sản phẩm',                            'DONE',        'MEDIUM',  3,  -9,  9, 'chi',  NULL),
    ('WEB',  9, NULL, 3, 2, 'Quản lý tồn kho',                                    'DONE',        'MEDIUM',  5,  -7,  7, 'dung', NULL),
    ('WEB', 10, NULL, 2, 2, 'Mã giảm giá',                                        'DONE',        'LOW',     2,  -5,  5, 'binh', NULL),
    -- WEB · Chu kỳ 3 (đang chạy: 16/31 điểm)
    ('WEB', 11, NULL, 2, 3, 'Tích hợp cổng thanh toán VNPay',                     'DONE',        'HIGH',    8,   3,  2, 'binh', NULL),
    ('WEB', 12, NULL, 2, 3, 'Trang thanh toán một bước',                          'DONE',        'MEDIUM',  5,   4,  1, 'chi',  NULL),
    ('WEB', 13, NULL, 2, 3, 'Email xác nhận đơn hàng',                            'DONE',        'MEDIUM',  3,   3,  3, 'em',   NULL),
    ('WEB', 14, NULL, 3, 3, 'Báo cáo doanh thu theo ngày',                        'IN_PROGRESS', 'MEDIUM',  5,   6,  2, 'dung', NULL),
    ('WEB', 15, NULL, 2, 3, 'Theo dõi trạng thái đơn hàng',                       'IN_PROGRESS', 'MEDIUM',  3,   8,  1, 'an',   NULL),
    ('WEB', 16, NULL, 3, 3, 'Phân quyền nhân viên kho',                           'TODO',        'MEDIUM',  2,   9, NULL, 'em',   NULL),
    ('WEB', 17, NULL, 1, 3, 'Gợi ý sản phẩm liên quan',                           'TODO',        'LOW',     5,  10, NULL, 'an',   NULL),
    ('WEB', 18,   14, 3, 3, 'Truy vấn tổng hợp doanh thu',                        'DONE',        'MEDIUM',  NULL, 4, 1, 'dung', NULL),
    ('WEB', 19,   14, 3, 3, 'Vẽ biểu đồ doanh thu',                               'TODO',        'MEDIUM',  NULL, 6, NULL, 'dung', NULL),
    -- WEB · Chu kỳ 4 (dự kiến) và Kho việc
    ('WEB', 20, NULL, 3, 4, 'Xuất báo cáo Excel',                                 'TODO',        'MEDIUM',  5, NULL, NULL, 'dung', NULL),
    ('WEB', 21, NULL, 2, 4, 'Thanh toán trả góp',                                 'TODO',        'MEDIUM',  3, NULL, NULL, 'binh', NULL),
    ('WEB', 22, NULL, 1, 4, 'Đánh giá và bình luận sản phẩm',                     'TODO',        'MEDIUM',  8, NULL, NULL, 'chi',  NULL),
    ('WEB', 23, NULL, 3, 4, 'Nhật ký thao tác quản trị',                          'TODO',        'LOW',     5, NULL, NULL, 'em',   NULL),
    ('WEB', 24, NULL, 1, NULL, 'Hỗ trợ tiếng Anh',                                'TODO',        'LOW',     3, NULL, NULL, NULL,   NULL),
    ('WEB', 25, NULL, NULL, NULL, 'Chế độ tối cho trang quản trị',                'TODO',        'LOWEST',  2, NULL, NULL, NULL,   2),

    -- MUA · Đợt 1 (đã hoàn tất: 4 xong, 2 việc dở đã chuyển đi)
    ('MUA',  1, NULL, 1, 1, 'Tỉa cành tạo tán sau thu hoạch',                     'DONE',        'MEDIUM',  NULL, -54, 55, 'an',   NULL),
    ('MUA',  2, NULL, 1, 1, 'Bón phân hữu cơ phục hồi cây',                       'DONE',        'MEDIUM',  NULL, -50, 50, 'dung', NULL),
    ('MUA',  3, NULL, 2, 1, 'Quét vôi gốc và vệ sinh vườn',                       'DONE',        'LOW',     NULL, -45, 45, 'dung', NULL),
    ('MUA',  4, NULL, 1, 1, 'Lắp hệ thống tưới nhỏ giọt khu A',                   'DONE',        'HIGH',    NULL, -38, 38, 'an',   NULL),
    -- MUA · Đợt 2 (đang chạy, đã quá ngày kết thúc 5 ngày)
    ('MUA',  5, NULL, 1, 2, 'Xử lý ra hoa đồng loạt khu A',                       'DONE',        'HIGH',    NULL, -26, 25, 'an',   NULL),
    ('MUA',  6, NULL, 1, 2, 'Bón phân kali nuôi quả non',                         'DONE',        'MEDIUM',  NULL, -15, 15, 'dung', NULL),
    ('MUA',  7, NULL, 2, 2, 'Phun thuốc phòng thán thư đợt 1',                    'IN_PROGRESS', 'HIGH',    NULL, -10, 12, 'binh', NULL),
    ('MUA',  8, NULL, 2, 2, 'Đặt bẫy ruồi vàng đục quả',                          'IN_PROGRESS', 'MEDIUM',  NULL,  -6,  8, 'dung', NULL),
    ('MUA',  9, NULL, 1, 2, 'Xử lý ra hoa khu B',                                 'TODO',        'HIGH',    NULL,   3, NULL, 'an',   NULL),
    ('MUA', 10, NULL, 2, 2, 'Ghi nhật ký phun thuốc theo VietGAP',                'TODO',        'MEDIUM',  NULL,   5, NULL, 'binh', NULL),
    ('MUA', 11, NULL, 1, 2, 'Tỉa bớt quả non',                                    'TODO',        'MEDIUM',  NULL,   7, NULL, 'dung', NULL),
    ('MUA', 12, NULL, 3, 2, 'Lấy mẫu đất kiểm tra định kỳ',                       'TODO',        'LOW',     NULL, NULL, NULL, NULL, NULL),
    -- MUA · Đợt 3 (dự kiến) và Kho việc
    ('MUA', 13, NULL, 3, 3, 'Bao trái chống sâu bệnh',                            'TODO',        'MEDIUM',  NULL,  12, NULL, 'an',   NULL),
    ('MUA', 14, NULL, 3, 3, 'Thuê nhân công thu hái',                             'TODO',        'MEDIUM',  NULL,  20, NULL, 'binh', NULL),
    ('MUA', 15, NULL, 3, 3, 'Phân loại và đóng thùng',                            'TODO',        'MEDIUM',  NULL,  25, NULL, 'dung', NULL),
    ('MUA', 16, NULL, 3, 3, 'Ký hợp đồng bao tiêu với thương lái',                'TODO',        'HIGH',    NULL,  15, NULL, 'binh', NULL),
    ('MUA', 17, NULL, 3, 3, 'Làm hồ sơ chứng nhận VietGAP',                       'TODO',        'MEDIUM',  NULL,  28, NULL, 'em',   NULL),
    ('MUA', 18, NULL, 3, 3, 'Xuất bán lô đầu tiên',                               'TODO',        'HIGH',    NULL,  30, NULL, 'binh', NULL),
    ('MUA', 19, NULL, 2, NULL, 'Thử nghiệm chế phẩm sinh học',                    'TODO',        'LOW',     NULL, NULL, NULL, NULL,  NULL),
    ('MUA', 20, NULL, NULL, NULL, 'Sửa kho chứa phân bón',                        'TODO',        'LOW',     NULL, NULL, NULL, NULL,  NULL),

    -- CSK · Kanban, chưa đặt ngày kết thúc (3/7 việc mở đã quá hạn)
    ('CSK',  1, NULL, 1, NULL, 'Kiểm kê nguyên liệu tuần 1',                      'DONE',        'MEDIUM',  NULL, -30, 30, 'an',   NULL),
    ('CSK',  2, NULL, 1, NULL, 'Bảo trì định kỳ máy pha chế',                     'DONE',        'MEDIUM',  NULL, -20, 20, 'dung', NULL),
    ('CSK',  3, NULL, 2, NULL, 'Phản hồi đánh giá Google tháng 10',               'DONE',        'MEDIUM',  NULL, -10, 10, 'chi',  NULL),
    ('CSK',  4, NULL, 1, NULL, 'Thanh toán tiền điện tháng 10',                   'DONE',        'HIGH',    NULL,  -5,  5, 'binh', NULL),
    ('CSK',  5, NULL, 2, NULL, 'Lập chương trình khách hàng thân thiết',          'DONE',        'MEDIUM',  NULL,  -2,  3, 'chi',  NULL),
    ('CSK',  6, NULL, 1, NULL, 'Sửa máy lạnh bị chảy nước',                       'IN_PROGRESS', 'HIGH',    NULL,  -4,  5, 'dung', 8),
    ('CSK',  7, NULL, 2, NULL, 'Xử lý khiếu nại giao hàng trễ',                   'IN_PROGRESS', 'MEDIUM',  NULL,  -2,  3, 'chi',  5),
    ('CSK',  8, NULL, 1, NULL, 'Đặt thêm ly nhựa in logo',                        'TODO',        'MEDIUM',  NULL,  -1, NULL, 'an',   6),
    ('CSK',  9, NULL, 1, NULL, 'Kiểm kê nguyên liệu tuần 5',                      'TODO',        'MEDIUM',  NULL,   2, NULL, 'an',   2),
    ('CSK', 10, NULL, 2, NULL, 'Khảo sát mức độ hài lòng tháng 11',               'TODO',        'MEDIUM',  NULL,   6, NULL, 'chi',  1),
    ('CSK', 11, NULL, 1, NULL, 'Thay bóng đèn khu ngoài trời',                    'TODO',        'LOW',     NULL, NULL, NULL, NULL, 4),
    ('CSK', 12, NULL, 2, NULL, 'Cập nhật giờ mở cửa trên Google Maps',            'TODO',        'LOW',     NULL, NULL, NULL, 'em',   1),

    -- SKN · Kanban, đã xong hết (1 việc "Sẽ không làm")
    ('SKN',  1, NULL, 1, NULL, 'Chốt kịch bản chương trình',                      'DONE',        'HIGH',    NULL, -20, 20, 'lead', NULL),
    ('SKN',  2, NULL, 1, NULL, 'Đặt in backdrop và standee',                      'DONE',        'MEDIUM',  NULL, -15, 15, 'chi',  NULL),
    ('SKN',  3, NULL, 1, NULL, 'Mời khách VIP và đối tác',                        'DONE',        'HIGH',    NULL, -12, 12, 'lead', NULL),
    ('SKN',  4, NULL, 1, NULL, 'Thuê âm thanh ánh sáng',                          'DONE',        'MEDIUM',  NULL,  -9,  9, 'dung', NULL),
    ('SKN',  5, NULL, 1, NULL, 'Chuẩn bị quà tặng 200 khách đầu tiên',            'DONE',        'MEDIUM',  NULL,  -6,  6, 'em',   NULL),
    ('SKN',  6, NULL, 1, NULL, 'Livestream lễ khai trương trên fanpage',          'DONE',        'MEDIUM',  NULL,  -3,  3, 'chi',  NULL),
    ('SKN',  7, NULL, 1, NULL, 'Tổng kết chi phí sự kiện',                        'DONE',        'MEDIUM',  NULL,  -1,  1, 'binh', NULL),
    ('SKN',  8, NULL, 1, NULL, 'Thuê ban nhạc acoustic',                          'CANCELED',    'LOW',     NULL, -10, 10, 'dung', NULL),

    -- MKT · Kanban, mới chạy 6 ngày, đa số việc chưa có hạn chót
    ('MKT',  1, NULL, 1, NULL, 'Lên ý tưởng chủ đề Tết',                          'DONE',        'HIGH',    NULL,  -3,  4, 'chi',  NULL),
    ('MKT',  2, NULL, 1, NULL, 'Chụp bộ ảnh sản phẩm mùa Tết',                    'DONE',        'MEDIUM',  NULL,  -1,  1, 'em',   NULL),
    ('MKT',  3, NULL, 1, NULL, 'Viết 10 bài đăng fanpage',                        'IN_PROGRESS', 'MEDIUM',  NULL, NULL,  2, 'chi',  NULL),
    ('MKT',  4, NULL, 2, NULL, 'Thiết kế banner quảng cáo',                       'IN_PROGRESS', 'MEDIUM',  NULL,   5,  1, 'em',   NULL),
    ('MKT',  5, NULL, 2, NULL, 'Chạy quảng cáo Facebook giai đoạn 1',             'TODO',        'MEDIUM',  NULL, NULL, NULL, 'binh', NULL),
    ('MKT',  6, NULL, 2, NULL, 'Hợp tác với 3 KOL ẩm thực',                       'TODO',        'HIGH',    NULL, NULL, NULL, 'lead', NULL),
    ('MKT',  7, NULL, 1, NULL, 'Quay video hậu trường pha chế',                   'TODO',        'MEDIUM',  NULL, NULL, NULL, 'em',   NULL),
    ('MKT',  8, NULL, 2, NULL, 'In voucher lì xì',                                'TODO',        'LOW',     NULL, NULL, NULL, NULL,   NULL),
    ('MKT',  9, NULL, 1, NULL, 'Đăng ký gian hàng hội chợ Tết',                   'TODO',        'MEDIUM',  NULL, NULL, NULL, NULL,   2),
    ('MKT', 10, NULL, 2, NULL, 'Đo lường hiệu quả chiến dịch',                    'TODO',        'LOW',     NULL, NULL, NULL, NULL,   NULL)
) AS i(pkey, ord, parent_ord, epic_slot, sprint_slot, summary, cat, prio, pts, due_off, act_off, asg, c_off);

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

INSERT INTO work_items (id, project_id, type_id, status_id, code, summary, priority, resolution,
                        reporter_id, assignee_id, rank, version, resolved_at, created_at, updated_at)
SELECT e.item_id, p.project_id, p.type_epic,
       CASE e.ecat WHEN 'DONE' THEN p.st_done ELSE p.st_todo END,
       p.pkey || '-' || q.seq, e.summary, 'MEDIUM',
       CASE e.ecat WHEN 'DONE' THEN 'DONE' END,
       o.sub, o.sub, q.rank, 0,
       CASE e.ecat WHEN 'DONE' THEN pg_temp.at_vn(h.h - 1, '17:00') END,
       pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_epic e
JOIN seed_proj p ON p.pkey = e.pkey
JOIN seed_seq  q ON q.item_id = e.item_id,
     seed_owner o, seed_h h;

-- Công việc con đi theo chu kỳ của công việc cha (BR-G05); cha được chèn cùng câu lệnh
-- nên khoá ngoại parent_id được kiểm tra ở cuối câu.
INSERT INTO work_items (id, project_id, type_id, status_id, parent_id, sprint_id, code, summary,
                        priority, resolution, reporter_id, assignee_id, story_points, rank, version,
                        due_date, resolved_at, created_at, updated_at)
SELECT i.item_id, p.project_id,
       CASE WHEN i.parent_ord IS NULL THEN p.type_task ELSE p.type_sub END,
       CASE i.cat WHEN 'TODO' THEN p.st_todo WHEN 'IN_PROGRESS' THEN p.st_prog ELSE p.st_done END,
       COALESCE(par.item_id, ep.item_id),
       s.sprint_id,
       p.pkey || '-' || q.seq, i.summary, i.prio,
       CASE i.cat WHEN 'DONE' THEN 'DONE' WHEN 'CANCELED' THEN 'WONT_DO' END,
       o.sub, asg.sub, i.pts, q.rank,
       CASE i.cat WHEN 'TODO' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,
       h.h + i.due_off,
       CASE WHEN i.cat IN ('DONE','CANCELED') THEN pg_temp.at_vn(h.h - i.act_off, '15:00') END,
       pg_temp.at_vn(CASE WHEN i.c_off IS NULL THEN h.h + p.s_off ELSE h.h - i.c_off END, '08:30'),
       now()
FROM seed_item i
JOIN seed_proj p ON p.pkey = i.pkey
JOIN seed_seq  q ON q.item_id = i.item_id
LEFT JOIN seed_item   par ON par.pkey = i.pkey AND par.ord = i.parent_ord
LEFT JOIN seed_epic   ep  ON ep.pkey  = i.pkey AND ep.slot = i.epic_slot AND i.parent_ord IS NULL
LEFT JOIN seed_sprint s   ON s.pkey   = i.pkey AND s.slot  = i.sprint_slot
LEFT JOIN seed_u      asg ON asg.uname = i.asg,
     seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Lịch sử chuyển trạng thái
-- ────────────────────────────────────────────────────────────────────────────
-- Burndown / CFD tái dựng dòng thời gian từ bảng này (tra trạng thái theo TÊN).
-- Việc đã xong: bắt đầu làm 2 ngày trước khi xong.
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), i.item_id, 'STATUS', 'To Do', 'In Progress',
       COALESCE(asg.sub, o.sub),
       pg_temp.at_vn(h.h - i.act_off - CASE WHEN i.cat = 'IN_PROGRESS' THEN 0 ELSE 2 END, '10:00')
FROM seed_item i
LEFT JOIN seed_u asg ON asg.uname = i.asg,
     seed_owner o, seed_h h
WHERE i.cat <> 'TODO';

INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), i.item_id, 'STATUS', 'In Progress', 'Done',
       COALESCE(asg.sub, o.sub), pg_temp.at_vn(h.h - i.act_off, '15:00')
FROM seed_item i
LEFT JOIN seed_u asg ON asg.uname = i.asg,
     seed_owner o, seed_h h
WHERE i.cat IN ('DONE','CANCELED');

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 7 — Snapshot của chu kỳ đã hoàn tất
-- ────────────────────────────────────────────────────────────────────────────
-- Tổng quan đọc total_items / completed_items (BR-G11); Vận tốc đọc snapshot_data.
-- Burndown đông lạnh để rỗng (giống chu kỳ đóng trước khi có bộ tính Burndown).
CREATE TEMP TABLE seed_snap ON COMMIT DROP AS
SELECT s.sprint_id, s.pkey, s.slot, s.sname, s.goal, s.s_off, s.e_off, s.moved_items, s.moved_pts,
       count(i.*) FILTER (WHERE i.cat = 'DONE' AND i.parent_ord IS NULL)                         AS done_items,
       COALESCE(sum(i.pts) FILTER (WHERE i.cat = 'DONE' AND i.parent_ord IS NULL), 0)            AS done_pts,
       COALESCE(jsonb_agg(jsonb_build_object(
                    'id', i.item_id, 'code', s.pkey || '-' || q.seq, 'summary', i.summary,
                    'typeName', 'Task', 'statusName', 'Done', 'statusCategory', 'DONE',
                    'storyPoints', i.pts, 'assigneeId', asg.sub))
                FILTER (WHERE i.cat = 'DONE' AND i.parent_ord IS NULL), '[]'::jsonb)              AS done_json
FROM seed_sprint s
LEFT JOIN seed_item i ON i.pkey = s.pkey AND i.sprint_slot = s.slot
LEFT JOIN seed_seq  q ON q.item_id = i.item_id
LEFT JOIN seed_u  asg ON asg.uname = i.asg
WHERE s.state = 'CLOSED'
GROUP BY s.sprint_id, s.pkey, s.slot, s.sname, s.goal, s.s_off, s.e_off, s.moved_items, s.moved_pts;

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
           'incomplete', '[]'::jsonb,
           'movedToSprintId', nxt.sprint_id,
           'movedToSprintName', nxt.sname),
       o.sub, pg_temp.at_vn(h.h + sn.e_off, '18:00')
FROM seed_snap sn
LEFT JOIN seed_sprint nxt ON nxt.pkey = sn.pkey AND nxt.slot = sn.slot + 1,
     seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 8 — Dãy sinh mã công việc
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
-- Kiểm tra nhanh: số liệu thô theo đúng cách đếm của ProgressCalculator
-- (chỉ công việc cấp 0, loại việc "Sẽ không làm"). So với bảng ở đầu file.
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== Tiến độ thô từng dự án demo ==='
SELECT p.key AS ma,
       p.start_date AS bat_dau, p.end_date AS ket_thuc,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND NOT (s.category = 'DONE' AND wi.resolution = 'WONT_DO')) AS tong,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND s.category = 'DONE' AND COALESCE(wi.resolution, 'DONE') <> 'WONT_DO') AS xong,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND wi.resolution = 'WONT_DO') AS da_huy,
       count(*) FILTER (WHERE t.hierarchy_level = 0 AND s.category <> 'DONE'
                          AND wi.due_date < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS qua_han_cap0,
       (SELECT count(*) FROM sprints sp WHERE sp.project_id = p.id) AS chu_ky
FROM projects p
LEFT JOIN work_items wi ON wi.project_id = p.id AND wi.deleted_at IS NULL
LEFT JOIN work_item_types t ON t.id = wi.type_id
LEFT JOIN statuses s ON s.id = wi.status_id
WHERE p.key IN ('QTC','WEB','MUA','CSK','SKN','MKT','TD')
GROUP BY p.id, p.key, p.start_date, p.end_date
ORDER BY array_position(ARRAY['QTC','WEB','MUA','CSK','SKN','MKT','TD'], p.key::text);
