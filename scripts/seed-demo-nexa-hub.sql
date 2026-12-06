-- ============================================================================
-- DATN-2026 — Phần bổ sung: workspace tổng hợp của user3
-- ============================================================================
--
-- Ý ĐỒ
--   Đạt (user3) muốn một nơi nhìn thấy toàn bộ nhân sự của cả ba workspace.
--   Workspace "Tổng hợp" chứa BẢN SAO của cả 12 nhóm, giữ nguyên trưởng nhóm và
--   thành viên của nhóm gốc, cộng một dự án rỗng cho mỗi nhóm.
--
-- VÌ SAO LÀ BẢN SAO, KHÔNG PHẢI DÙNG CHUNG
--   teams.workspace_id là NOT NULL và có khoá ngoại tới workspaces — một nhóm chỉ
--   thuộc đúng một workspace. Muốn "chứa tất cả các nhóm" thì chỉ có cách nhân bản.
--   Đổi lại: thành viên hai bên KHÔNG đồng bộ với nhau. Thêm người vào nhóm gốc
--   sẽ không tự xuất hiện ở bản sao.
--
-- VÌ SAO CẢ 20 NGƯỜI ĐỀU LÀ THÀNH VIÊN
--   TeamController.getTeamMembers TỰ XOÁ hàng team_members của người không phải
--   thành viên workspace. Đã chép nhóm thì phải chép luôn tư cách thành viên,
--   nếu không mở trang nhóm một lần là mất sạch dữ liệu.
--
-- CƠ CẤU
--   Tổng hợp (chủ: user3) — 20 thành viên
--     ├── Platform · Sản phẩm   (2)  → THNPSP      ├── Delivery · Sản phẩm  (2)  → THNDSP
--     ├── Platform · Lập trình  (3)  → THNPLT      ├── Delivery · Lập trình (13) → THNDLT
--     ├── Platform · Kiểm thử   (10) → THNPKT      ├── Delivery · Kiểm thử  (16) → THNDKT
--     ├── Platform · Hạ tầng    (8)  → THNPHT      ├── Delivery · Hạ tầng   (15) → THNDHT
--     ├── Mầm · Sản phẩm        (4)  → THMSP       ├── Mầm · Kiểm thử       (14) → THMKT
--     ├── Mầm · Lập trình       (3)  → THMLT       └── Mầm · Hạ tầng        (15) → THMHT
--   (số trong ngoặc là trưởng nhóm)
--
--   Vai trò workspace: 3 OWNER · 1, 2, 13 ADMIN · 4–18 MEMBER · 19, 20 GUEST.
--   Mười hai dự án đều là Kanban và CHƯA CÓ CÔNG VIỆC nào — bảng Scrum không có
--   Sprint thì vào là bế tắc, nên ở đây dùng Kanban cho cả 12.
--
-- ----------------------------------------------------------------------------
-- ĐIỀU KIỆN TRƯỚC KHI CHẠY
-- ----------------------------------------------------------------------------
--   1. Đã chạy scripts/create-nexa-users.mjs và scripts/seed-demo-nexa.sql.
--   2. Chưa có workspace slug `tong-hop`, chưa có dự án TH*.
--
-- CHẠY
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-nexa-hub.sql
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key LIKE 'TH%';
--   DELETE FROM teams WHERE workspace_id IN (SELECT id FROM workspaces WHERE slug = 'tong-hop');
--   DELETE FROM workspaces WHERE slug = 'tong-hop';
--   (Ba workspace gốc không bị đụng tới.)
-- ============================================================================

BEGIN;

CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT substring(u.username from 5) AS uname, u.id AS user_id, u.keycloak_id::uuid AS sub
FROM users u
WHERE u.username IN ('user1','user2','user3','user4','user5','user6','user7','user8','user9','user10',
                     'user11','user12','user13','user14','user15','user16','user17','user18','user19','user20');

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_u) <> 20 THEN
        RAISE EXCEPTION 'Thiếu tài khoản demo: chỉ tìm thấy % / 20. Chạy scripts/create-nexa-users.mjs trước.',
            (SELECT count(*) FROM seed_u);
    END IF;
    IF (SELECT count(*) FROM workspaces
        WHERE slug IN ('nexa-platform','nexa-delivery','mam-startup') AND deleted_at IS NULL) <> 3 THEN
        RAISE EXCEPTION 'Chưa có đủ ba workspace gốc. Chạy scripts/seed-demo-nexa.sql trước.';
    END IF;
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug = 'tong-hop') THEN
        RAISE EXCEPTION 'Đã có workspace tong-hop. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key LIKE 'TH%') THEN
        RAISE EXCEPTION 'Đã có dự án TH*. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Workspace và 20 thành viên
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_ws ON COMMIT DROP AS
SELECT gen_random_uuid() AS ws_id, 'TH'::text AS wkey, '3'::text AS owner_uname;

INSERT INTO workspaces (id, name, slug, description, created_by, created_at, updated_at)
SELECT w.ws_id, 'Tổng hợp', 'tong-hop',
       'Nơi Đạt nhìn toàn bộ nhân sự ba workspace trong một chỗ: bản sao của cả 12 nhóm.',
       u.user_id, now() - interval '20 days', now()
FROM seed_ws w JOIN seed_u u ON u.uname = w.owner_uname;

CREATE TEMP TABLE seed_wsm ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('3',  'OWNER'),
    ('1',  'ADMIN'),  ('2',  'ADMIN'),  ('13', 'ADMIN'),
    ('4',  'MEMBER'), ('5',  'MEMBER'), ('6',  'MEMBER'), ('7',  'MEMBER'),
    ('8',  'MEMBER'), ('9',  'MEMBER'), ('10', 'MEMBER'), ('11', 'MEMBER'),
    ('12', 'MEMBER'), ('14', 'MEMBER'), ('15', 'MEMBER'), ('16', 'MEMBER'),
    ('17', 'MEMBER'), ('18', 'MEMBER'),
    ('19', 'GUEST'),  ('20', 'GUEST')
) AS m(uname, role);

INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.user_id, m.role,
       CASE WHEN m.role = 'OWNER' THEN NULL ELSE owner.user_id END,
       now() - interval '19 days'
FROM seed_wsm m
CROSS JOIN seed_ws w
JOIN seed_u u     ON u.uname = m.uname
JOIN seed_u owner ON owner.uname = w.owner_uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Mười hai nhóm sao chép
-- ────────────────────────────────────────────────────────────────────────────
-- Tên nhóm mang tiền tố nguồn để phân biệt với nhóm gốc cùng tên.
CREATE TEMP TABLE seed_team ON COMMIT DROP AS
SELECT gen_random_uuid() AS team_id, t.*
FROM (VALUES
    ('H_NP_SP', 'Platform · Sản phẩm',  '2',  'Bản sao nhóm Sản phẩm của Nexa Platform.'),
    ('H_NP_LT', 'Platform · Lập trình', '3',  'Bản sao nhóm Lập trình của Nexa Platform.'),
    ('H_NP_KT', 'Platform · Kiểm thử',  '10', 'Bản sao nhóm Kiểm thử của Nexa Platform.'),
    ('H_NP_HT', 'Platform · Hạ tầng',   '8',  'Bản sao nhóm Hạ tầng của Nexa Platform.'),

    ('H_ND_SP', 'Delivery · Sản phẩm',  '2',  'Bản sao nhóm Sản phẩm của Nexa Delivery.'),
    ('H_ND_LT', 'Delivery · Lập trình', '13', 'Bản sao nhóm Lập trình của Nexa Delivery.'),
    ('H_ND_KT', 'Delivery · Kiểm thử',  '16', 'Bản sao nhóm Kiểm thử của Nexa Delivery.'),
    ('H_ND_HT', 'Delivery · Hạ tầng',   '15', 'Bản sao nhóm Hạ tầng của Nexa Delivery.'),

    ('H_M_SP',  'Mầm · Sản phẩm',       '4',  'Bản sao nhóm Sản phẩm của startup Mầm.'),
    ('H_M_LT',  'Mầm · Lập trình',      '3',  'Bản sao nhóm Lập trình của startup Mầm.'),
    ('H_M_KT',  'Mầm · Kiểm thử',       '14', 'Bản sao nhóm Kiểm thử của startup Mầm.'),
    ('H_M_HT',  'Mầm · Hạ tầng',        '15', 'Bản sao nhóm Hạ tầng của startup Mầm.')
) AS t(tkey, tname, owner_uname, descr);

INSERT INTO teams (id, workspace_id, name, description, owner_id, created_at, updated_at)
SELECT t.team_id, w.ws_id, t.tname, t.descr, u.sub, now() - interval '19 days', now()
FROM seed_team t
CROSS JOIN seed_ws w
JOIN seed_u u ON u.uname = t.owner_uname;

-- Thành viên giữ nguyên như nhóm gốc. user20 cố tình KHÔNG có mặt ở ba nhóm
-- chép từ Mầm — đúng như bên gốc, anh ta không thuộc startup.
CREATE TEMP TABLE seed_tm ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('H_NP_SP', '2',  'LEADER'), ('H_NP_SP', '6',  'MEMBER'), ('H_NP_SP', '11', 'MEMBER'),
    ('H_NP_SP', '12', 'MEMBER'), ('H_NP_SP', '19', 'VIEWER'), ('H_NP_SP', '20', 'VIEWER'),

    ('H_NP_LT', '3',  'LEADER'), ('H_NP_LT', '4',  'MEMBER'), ('H_NP_LT', '5',  'MEMBER'),
    ('H_NP_LT', '19', 'VIEWER'), ('H_NP_LT', '20', 'VIEWER'),

    ('H_NP_KT', '10', 'LEADER'), ('H_NP_KT', '6',  'MEMBER'), ('H_NP_KT', '7',  'MEMBER'),
    ('H_NP_KT', '19', 'VIEWER'), ('H_NP_KT', '20', 'VIEWER'),

    ('H_NP_HT', '8',  'LEADER'), ('H_NP_HT', '9',  'MEMBER'), ('H_NP_HT', '4',  'MEMBER'),
    ('H_NP_HT', '19', 'VIEWER'), ('H_NP_HT', '20', 'VIEWER'),

    ('H_ND_SP', '2',  'LEADER'), ('H_ND_SP', '17', 'MEMBER'),
    ('H_ND_SP', '19', 'VIEWER'), ('H_ND_SP', '20', 'VIEWER'),

    ('H_ND_LT', '13', 'LEADER'), ('H_ND_LT', '14', 'MEMBER'), ('H_ND_LT', '15', 'MEMBER'),
    ('H_ND_LT', '19', 'VIEWER'), ('H_ND_LT', '20', 'VIEWER'),

    ('H_ND_KT', '16', 'LEADER'), ('H_ND_KT', '14', 'MEMBER'),
    ('H_ND_KT', '19', 'VIEWER'), ('H_ND_KT', '20', 'VIEWER'),

    ('H_ND_HT', '15', 'LEADER'), ('H_ND_HT', '18', 'MEMBER'),
    ('H_ND_HT', '19', 'VIEWER'), ('H_ND_HT', '20', 'VIEWER'),

    ('H_M_SP',  '4',  'LEADER'), ('H_M_SP',  '5',  'MEMBER'), ('H_M_SP',  '19', 'VIEWER'),
    ('H_M_LT',  '3',  'LEADER'), ('H_M_LT',  '5',  'MEMBER'), ('H_M_LT',  '19', 'VIEWER'),
    ('H_M_KT',  '14', 'LEADER'), ('H_M_KT',  '19', 'VIEWER'),
    ('H_M_HT',  '15', 'LEADER'), ('H_M_HT',  '14', 'MEMBER'), ('H_M_HT',  '19', 'VIEWER')
) AS m(tkey, uname, role);

INSERT INTO team_members (id, team_id, user_id, role, joined_at)
SELECT gen_random_uuid(), t.team_id, u.sub, m.role, now() - interval '19 days'
FROM seed_tm m
JOIN seed_team t ON t.tkey = m.tkey
JOIN seed_u    u ON u.uname = m.uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Mười hai dự án rỗng và hệ sinh thái đi kèm
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_proj ON COMMIT DROP AS
SELECT
    p.pkey, p.tkey, p.pname, p.lead_uname,
    gen_random_uuid() AS project_id,
    gen_random_uuid() AS type_epic,  gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
    gen_random_uuid() AS st_todo,    gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
    gen_random_uuid() AS wf_id,      gen_random_uuid() AS scheme_id,
    gen_random_uuid() AS board_id,
    gen_random_uuid() AS col_todo,   gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
    gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer
FROM (VALUES
    ('THNPSP', 'H_NP_SP', 'Platform · Sản phẩm',  '2'),
    ('THNPLT', 'H_NP_LT', 'Platform · Lập trình', '3'),
    ('THNPKT', 'H_NP_KT', 'Platform · Kiểm thử',  '10'),
    ('THNPHT', 'H_NP_HT', 'Platform · Hạ tầng',   '8'),
    ('THNDSP', 'H_ND_SP', 'Delivery · Sản phẩm',  '2'),
    ('THNDLT', 'H_ND_LT', 'Delivery · Lập trình', '13'),
    ('THNDKT', 'H_ND_KT', 'Delivery · Kiểm thử',  '16'),
    ('THNDHT', 'H_ND_HT', 'Delivery · Hạ tầng',   '15'),
    ('THMSP',  'H_M_SP',  'Mầm · Sản phẩm',       '4'),
    ('THMLT',  'H_M_LT',  'Mầm · Lập trình',      '3'),
    ('THMKT',  'H_M_KT',  'Mầm · Kiểm thử',       '14'),
    ('THMHT',  'H_M_HT',  'Mầm · Hạ tầng',        '15')
) AS p(pkey, tkey, pname, lead_uname);

INSERT INTO projects (id, workspace_id, team_id, name, key, description, lead_user_id,
                      default_assignee_type, project_type, is_template, start_date,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, t.team_id, p.pname, p.pkey,
       'Không gian điều phối của nhóm ' || p.pname || ' trong workspace Tổng hợp.',
       lead.sub, 'PROJECT_LEADER', 'SOFTWARE_KANBAN', FALSE,
       (now() - interval '19 days')::date,
       owner.sub, now() - interval '19 days', now()
FROM seed_proj p
JOIN seed_team t ON t.tkey = p.tkey
CROSS JOIN seed_ws w
JOIN seed_u lead  ON lead.uname  = p.lead_uname
JOIN seed_u owner ON owner.uname = w.owner_uname;

INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'Hạng mục lớn bao quát nhiều công việc (Epic)',
       'Zap', '#9333EA', 1, FALSE, TRUE, now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'Công việc tiêu chuẩn (Standard task or action item)',
       'CheckSquare', '#3B82F6', 0, FALSE, TRUE, now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.type_sub, p.project_id, 'Subtask', 'SUBTASK', 'Công việc con phụ thuộc (Sub-element of a parent task)',
       'GitCommit', '#06B6D4', -1, TRUE, TRUE, now() - interval '19 days' FROM seed_proj p;

INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'To Do', 'TODO', 'Initial backlog state', '#64748B',
       now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.st_prog, p.project_id, 'In Progress', 'IN_PROGRESS', 'Work actively ongoing', '#3B82F6',
       now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.st_done, p.project_id, 'Done', 'DONE', 'Task completed', '#10B981',
       now() - interval '19 days' FROM seed_proj p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Default Workflow',
       'Standard 3-state agile workflow for ' || p.pname, TRUE,
       now() - interval '19 days', now() - interval '19 days'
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
       now() - interval '19 days'
FROM seed_proj p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_proj p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board', 'KANBAN',
       now() - interval '19 days', now()
FROM seed_proj p;

INSERT INTO board_columns (id, board_id, name, column_order, min_wip_limit, max_wip_limit, created_at)
SELECT p.col_todo, p.board_id, 'TO DO', 0, NULL::int, NULL::int, now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.col_prog, p.board_id, 'IN PROGRESS', 1, NULL::int, 4, now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.col_done, p.board_id, 'DONE', 2, NULL::int, NULL::int, now() - interval '19 days' FROM seed_proj p;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT p.col_todo, p.st_todo FROM seed_proj p
UNION ALL SELECT p.col_prog, p.st_prog FROM seed_proj p
UNION ALL SELECT p.col_done, p.st_done FROM seed_proj p;

INSERT INTO board_swimlanes (id, board_id, name, strategy, swimlane_order)
SELECT gen_random_uuid(), p.board_id, 'Theo Epic', 'BY_EPIC', 0 FROM seed_proj p;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Vai trò và quyền trong dự án
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO project_roles (id, project_id, name, description, created_at)
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Toàn quyền trong dự án',       now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.role_member, p.project_id, 'MEMBER',        'Thành viên thực thi công việc', now() - interval '19 days' FROM seed_proj p
UNION ALL
SELECT p.role_viewer, p.project_id, 'VIEWER',        'Chỉ xem và bình luận',          now() - interval '19 days' FROM seed_proj p;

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
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE tm.role
           WHEN 'LEADER' THEN p.role_admin
           WHEN 'VIEWER' THEN p.role_viewer
           ELSE p.role_member
       END,
       now() - interval '19 days'
FROM seed_proj p
JOIN seed_tm tm ON tm.tkey = p.tkey
JOIN seed_u  u  ON u.uname = tm.uname;

-- Chủ sở hữu và quản lý workspace: hasPermission() fail-closed nên phải gán
-- tường minh, workspace OWNER không tự động thấy dự án bên trong.
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub, p.role_admin, now() - interval '19 days'
FROM seed_proj p
CROSS JOIN (VALUES ('3'), ('1'), ('2'), ('13')) AS a(uname)
JOIN seed_u u ON u.uname = a.uname
ON CONFLICT ON CONSTRAINT uq_user_project_role DO NOTHING;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Dãy sinh mã công việc
-- ────────────────────────────────────────────────────────────────────────────
-- Mười hai dự án này CHƯA có công việc nào, nên sequence phải bắt đầu ở 1 với
-- is_called = false. setval(seq, 0, true) sẽ lỗi: MINVALUE mặc định là 1.
DO $$
DECLARE
    r RECORD;
    seq_name text;
BEGIN
    FOR r IN SELECT p.pkey FROM seed_proj p LOOP
        seq_name := 'work_item_seq_' || lower(r.pkey);
        EXECUTE format('CREATE SEQUENCE IF NOT EXISTS %I START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE', seq_name);
        EXECUTE format('SELECT setval(%L, 1, false)', seq_name);
    END LOOP;
END $$;

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== Workspace Tổng hợp: phải có 20 thành viên, 12 nhóm, 12 dự án ==='
SELECT (SELECT count(*) FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE w.slug = 'tong-hop') AS thanh_vien,
       (SELECT count(*) FROM teams t JOIN workspaces w ON w.id = t.workspace_id WHERE w.slug = 'tong-hop') AS nhom,
       (SELECT count(*) FROM projects p JOIN workspaces w ON w.id = p.workspace_id WHERE w.slug = 'tong-hop') AS du_an;

\echo ''
\echo '=== Thành viên nhóm không thuộc workspace — phải RỖNG (nếu không, mở trang nhóm sẽ mất dữ liệu) ==='
SELECT t.name AS nhom, tm.user_id
FROM team_members tm
JOIN teams t ON t.id = tm.team_id
JOIN workspaces w ON w.id = t.workspace_id
WHERE w.slug = 'tong-hop'
  AND NOT EXISTS (
      SELECT 1 FROM workspace_members m JOIN users u ON u.id = m.user_id
      WHERE m.workspace_id = w.id AND u.keycloak_id::uuid = tm.user_id);

\echo ''
\echo '=== Nhóm và trưởng nhóm ==='
SELECT t.name AS nhom, u.username AS truong_nhom, p.key AS du_an,
       (SELECT count(*) FROM team_members x WHERE x.team_id = t.id) AS so_thanh_vien,
       (SELECT count(*) FROM role_assignments ra WHERE ra.project_id = p.id) AS nguoi_co_quyen
FROM teams t
JOIN workspaces w ON w.id = t.workspace_id
JOIN users u ON u.keycloak_id::uuid = t.owner_id
LEFT JOIN projects p ON p.team_id = t.id
WHERE w.slug = 'tong-hop'
ORDER BY t.name;
