-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: "Ứng dụng nhắn tin nội bộ"
--             (Quản lý nguy cơ, Đóng góp, Vận tốc, lịch sử mở lại / giao lại / báo lỗi)
-- ============================================================================
--
-- Ý ĐỒ
--   Workspace riêng "Demo · Nhắn tin nội bộ" (slug demo-nhan-tin-noi-bo), 1 dự án Scrum:
--     CHAT  Phát triển ứng dụng nhắn tin nội bộ   tự dịch theo tuần về hiện tại (vd chạy 20/12/2026 → 17/08/2026 → 14/02/2027), đo theo điểm
--
--   6 giai đoạn (sprint), mỗi giai đoạn ~1 tháng (mốc gốc T8/2026 → T1/2027, tự cộng d_shift theo tuần):
--     GĐ1 Nền tảng & Đăng nhập              17/08 → 14/09  ĐÃ HOÀN THÀNH
--     GĐ2 Nhắn tin 1-1 thời gian thực       15/09 → 14/10  ĐÃ HOÀN THÀNH
--     GĐ3 Nhóm chat & Tệp đính kèm          15/10 → 14/11  ĐÃ HOÀN THÀNH
--     GĐ4 Ứng dụng di động & Thông báo      15/11 → 14/12  ĐÃ HOÀN THÀNH (1 việc chuyển sang GĐ5)
--     GĐ5 Tìm kiếm & Cuộc gọi thoại         15/12 → 14/01  ĐANG CHẠY
--     GĐ6 Bảo mật, Quản trị & Phát hành     15/01 → 14/02  DỰ KIẾN
--
-- NHÓM 10 NGƯỜI — mỗi người 3–4 việc / giai đoạn đã đóng (≥ 12 việc lịch sử)
--   Bí danh  Tài khoản    Vai trò               Mức nguy cơ ở GĐ5 (chạy đầu tháng 12)
--   lead     :owner       Trưởng dự án          An toàn
--   an       user1        Backend chính         QUÁ HẠN       (việc chuyển từ GĐ4 trễ hạn + 1 việc nguy cơ cao)
--   binh     user2        Backend               NGUY CƠ CAO   (cuộc gọi WebRTC dồn hạn, 1 việc cần theo dõi)
--   khanh    demo.khanh   Backend               NGUY CƠ CAO   (nhận việc 8 điểm do An giao lại)
--   chi      demo.chi     Frontend web          CẦN THEO DÕI  (DPR 0,8–1,0)
--   hai      demo.hai     Mobile                QUÁ HẠN       (việc bị MỞ LẠI đã quá hạn + lỗi mới)
--   dung     demo.dung    DevOps                An toàn
--   giang    demo.giang   UI/UX                 An toàn       (+ 1 việc CHƯA CÓ HẠN, 1 việc CHƯA ƯỚC LƯỢNG)
--   em       demo.em      Kiểm thử              CẦN THEO DÕI  (việc chưa bắt đầu, còn ≤ 2 ngày làm việc)
--   linh     demo.linh    Kiểm thử              An toàn
--   + 1 việc CHƯA GIAO đã quá hạn (khối "Chưa giao").
--
--   Lịch sử minh hoạ:
--   · MỞ LẠI: GĐ2 (Chi), GĐ3 (Hải), GĐ4 (Bình) bị mở lại rồi hoàn thành lại (Sổ ghi công trừ điểm,
--     ghi "Hoàn thành lại (Trễ n ngày …)"); GĐ5 việc của Hải bị mở lại và đang quá hạn.
--   · GIAO LẠI: Khánh → An (GĐ1), Hải → Chi (GĐ3), Linh → Em (GĐ4), An → Khánh (GĐ5, đang làm).
--   · BÁO LỖI: loại việc "Bug", người báo chủ yếu là Em / Linh, liên kết "gây ra" (CAUSES) tới
--     việc gốc; cột "Báo lỗi" của báo cáo đóng góp có số liệu ở mọi giai đoạn.
--   · Trễ hạn bị trừ 10%/ngày (tối đa 50%) trong Sổ ghi công.
--
-- THỜI GIAN
--   Dữ liệu gốc neo tại CN 06/12/2026 (lịch T8/2026 → T1/2027). Khi chạy, script tự dịch toàn bộ
--   mốc ngày theo bội số của 7 ngày (d_shift = floor((H - 2026-12-06) / 7) * 7) để giữ đúng thứ
--   trong tuần (T2–T6) và khớp chính xác năng lực / mức nguy cơ (chạy 20/12/2026 → d_shift = +14 ngày).
--   Hạn của các việc ĐANG MỞ ở GĐ5 tính theo NGÀY LÀM VIỆC kể từ hôm nay (H). Muốn về trạng thái chuẩn:
--   xoá rồi chạy lại.
--
-- ĐĂNG NHẬP
--   Cần đủ 10 tài khoản trong bảng users (tien, user1, user2, demo.chi, demo.dung, demo.em,
--   demo.giang, demo.hai, demo.khanh, demo.linh). Đăng nhập được (mật khẩu 123456) sau khi chạy
--   `node infrastructure/prod/demo/create-tien-do-users.mjs`.
--
-- ĐIỀU KIỆN
--   Flyway work-service tới V22. Chưa có workspace demo-nhan-tin-noi-bo, chưa có dự án CHAT.
--
-- CHẠY (từ thư mục gốc repo)
--   PowerShell: Get-Content scripts/seed-demo-nhan-tin.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
--   bash:       docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-nhan-tin.sql
--   pgAdmin:    mở file và bấm Execute (Run) trực tiếp — SQL thuần PostgreSQL.
--   Đổi chủ:    chạy `SET seed.owner = 'ten_dang_nhap_khac';` trước khi chạy script (mặc định: tien).
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key = 'CHAT';
--   DELETE FROM workspaces WHERE slug = 'demo-nhan-tin-noi-bo';
--   DROP SEQUENCE IF EXISTS work_item_seq_chat;
--
-- Toàn bộ nằm trong một giao dịch: sai ở đâu là quay lui hết.
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 0 — Hôm nay, hàm tiện ích và kiểm tra điều kiện
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_h ON COMMIT DROP AS
SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS h,
       floor(((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - DATE '2026-12-06') / 7.0)::int * 7 AS d_shift;

CREATE FUNCTION pg_temp.at_vn(d date, t time) RETURNS timestamptz
LANGUAGE sql IMMUTABLE AS $$ SELECT (d + t) AT TIME ZONE 'Asia/Ho_Chi_Minh' $$;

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

CREATE TEMP TABLE seed_owner ON COMMIT DROP AS
SELECT u.id AS user_id, u.keycloak_id::uuid AS sub, u.username
FROM users u
WHERE u.username = COALESCE(NULLIF(current_setting('seed.owner', true), ''), 'tien');

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_owner) <> 1 THEN
        RAISE EXCEPTION 'Không tìm thấy tài khoản chủ trong bảng users (biến owner).';
    END IF;
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug = 'demo-nhan-tin-noi-bo') THEN
        RAISE EXCEPTION 'Workspace demo-nhan-tin-noi-bo đã tồn tại. Xem mục XOÁ ĐI LÀM LẠI ở đầu file.';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key = 'CHAT') THEN
        RAISE EXCEPTION 'Đã có dự án mang mã CHAT.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'work_items' AND column_name = 'in_backlog') THEN
        RAISE EXCEPTION 'Thiếu cột work_items.in_backlog — hãy chạy work-service để Flyway áp tới V22 trước.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Người tham gia
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
SELECT gen_random_uuid(), gen_random_uuid()::text, d.username, d.username || '@datn.local',
       d.first_name, d.last_name, 'ACTIVE', now() - interval '150 days', now()
FROM (VALUES
    ('user1',      'An',    'Nguyễn Văn'),
    ('user2',      'Bình',  'Trần Thị'),
    ('demo.chi',   'Chi',   'Lê Minh'),
    ('demo.dung',  'Dũng',  'Phạm Quốc'),
    ('demo.em',    'Em',    'Hoàng Thu'),
    ('demo.giang', 'Giang', 'Vũ Hương'),
    ('demo.hai',   'Hải',   'Đỗ Minh'),
    ('demo.khanh', 'Khánh', 'Bùi Gia'),
    ('demo.linh',  'Linh',  'Ngô Thùy')
) AS d(username, first_name, last_name)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username = d.username);

-- uname: bí danh dùng ở các bảng bên dưới. full_name: giá trị ghi vào lịch sử "Người thực hiện".
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT 'lead'::text AS uname, o.sub, 'OWNER'::text AS ws_role, 'ADMINISTRATOR'::text AS proj_role,
       trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, '')) AS full_name
FROM seed_owner o JOIN users u ON u.id = o.user_id
UNION ALL
SELECT m.uname, u.keycloak_id::uuid, m.ws_role, 'MEMBER',
       trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, ''))
FROM (VALUES
    ('user1',      'an',    'ADMIN'),
    ('user2',      'binh',  'MEMBER'),
    ('demo.chi',   'chi',   'MEMBER'),
    ('demo.dung',  'dung',  'MEMBER'),
    ('demo.em',    'em',    'MEMBER'),
    ('demo.giang', 'giang', 'MEMBER'),
    ('demo.hai',   'hai',   'MEMBER'),
    ('demo.khanh', 'khanh', 'MEMBER'),
    ('demo.linh',  'linh',  'MEMBER')
) AS m(username, uname, ws_role)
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
SELECT w.ws_id, 'Demo · Nhắn tin nội bộ', 'demo-nhan-tin-noi-bo',
       'Nhóm 10 người phát triển ứng dụng nhắn tin nội bộ cho công ty (web và di động).',
       o.sub, pg_temp.at_vn(DATE '2026-07-30' + h.d_shift, '08:00'), now()
FROM seed_ws w, seed_owner o, seed_h h;

INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.sub, u.ws_role,
       CASE WHEN u.uname = 'lead' THEN NULL ELSE o.sub END,
       pg_temp.at_vn(DATE '2026-07-31' + h.d_shift, '08:00')
FROM seed_ws w, seed_u u, seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Dự án và cấu hình mặc định (giống ProjectServiceImpl.initProjectEcosystem) + loại Bug
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_proj ON COMMIT DROP AS
SELECT gen_random_uuid() AS project_id,
       gen_random_uuid() AS type_epic, gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
       gen_random_uuid() AS type_bug,
       gen_random_uuid() AS st_todo,   gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
       gen_random_uuid() AS wf_id,     gen_random_uuid() AS scheme_id, gen_random_uuid() AS board_id,
       gen_random_uuid() AS col_todo,  gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
       gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer,
       'CHAT'::text AS pkey, 'Phát triển ứng dụng nhắn tin nội bộ'::text AS pname,
       DATE '2026-08-03' + h.d_shift AS p_start, DATE '2027-01-31' + h.d_shift AS p_end
FROM seed_h h;

INSERT INTO projects (id, workspace_id, name, key, description, lead_user_id, default_assignee_type,
                      project_type, is_template, start_date, end_date, progress_unit,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, p.pname, p.pkey,
       'Ứng dụng nhắn tin nội bộ cho công ty: nhắn tin 1-1 và nhóm theo thời gian thực, kênh phòng ban, '
       || 'tệp đính kèm, thông báo đẩy, tìm kiếm, cuộc gọi thoại; có bản web và di động.',
       o.sub, 'PROJECT_LEADER', 'SOFTWARE_SCRUM', FALSE, p.p_start, p.p_end, NULL,
       o.sub, pg_temp.at_vn(DATE '2026-07-31' + h.d_shift, '09:00'), now()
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
       'corner-down-right', '#4BADE8', -1, TRUE, TRUE, now() FROM seed_proj p
UNION ALL
-- Báo cáo đóng góp đếm "Báo lỗi" theo loại việc tên BUG (không phân biệt hoa thường) và người tạo.
SELECT p.type_bug, p.project_id, 'Bug', 'BUG', 'Lỗi phát hiện trong quá trình kiểm thử hoặc sử dụng',
       'circle-dot', '#E5493A', 0, FALSE, FALSE, now() FROM seed_proj p;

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
SELECT p.board_id, p.project_id, p.pname || ' Board', 'SCRUM', now(), now() FROM seed_proj p;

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

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_member, k
FROM seed_proj p,
     unnest(ARRAY['PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_TRANSITION',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_viewer, 'PROJECT_VIEW' FROM seed_proj p;

INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE u.proj_role WHEN 'ADMINISTRATOR' THEN p.role_admin ELSE p.role_member END,
       pg_temp.at_vn(DATE '2026-07-31' + h.d_shift, '09:00')
FROM seed_proj p, seed_u u, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Giai đoạn, hạng mục lớn và công việc
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_sprint ON COMMIT DROP AS
SELECT gen_random_uuid() AS sprint_id, s.slot, s.sname, s.goal, s.state,
       s.s_start + h.d_shift AS s_start, s.s_end + h.d_shift AS s_end
FROM (VALUES
    (1, 'Giai đoạn 1: Nền tảng & Đăng nhập',          'Hạ tầng, CI/CD, đăng nhập SSO và hồ sơ người dùng.',          'CLOSED', DATE '2026-08-03', DATE '2026-08-31'),
    (2, 'Giai đoạn 2: Nhắn tin 1-1 thời gian thực',   'Nhắn tin 1-1 qua WebSocket, trạng thái đã xem, trực tuyến.',   'CLOSED', DATE '2026-09-01', DATE '2026-09-30'),
    (3, 'Giai đoạn 3: Nhóm chat & Tệp đính kèm',      'Nhóm chat, kênh phòng ban, gửi tệp và xem trước.',             'CLOSED', DATE '2026-10-01', DATE '2026-10-31'),
    (4, 'Giai đoạn 4: Ứng dụng di động & Thông báo',  'Thông báo đẩy Android / iOS, thu hồi và sửa tin nhắn.',        'CLOSED', DATE '2026-11-01', DATE '2026-11-30'),
    (5, 'Giai đoạn 5: Tìm kiếm & Cuộc gọi thoại',     'Tìm kiếm toàn văn, tin nhắn thoại và cuộc gọi thoại 1-1.',     'ACTIVE', DATE '2026-12-01', DATE '2026-12-31'),
    (6, 'Giai đoạn 6: Bảo mật, Quản trị & Phát hành', 'Mã hoá đầu-cuối, trang quản trị, UAT và phát hành nội bộ.',    'FUTURE', DATE '2027-01-01', DATE '2027-01-31')
) AS s(slot, sname, goal, state, s_start, s_end)
CROSS JOIN seed_h h;

INSERT INTO sprints (id, project_id, name, goal, state, start_date, end_date, completed_date,
                     version, created_at, updated_at)
SELECT s.sprint_id, p.project_id, s.sname, s.goal, s.state,
       pg_temp.at_vn(s.s_start, '09:00'), pg_temp.at_vn(s.s_end, '18:00'),
       CASE WHEN s.state = 'CLOSED' THEN pg_temp.at_vn(s.s_end, '18:00') END,
       0, pg_temp.at_vn(s.s_start - 3, '10:00'), now()
FROM seed_sprint s, seed_proj p;

CREATE TEMP TABLE seed_epic ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, e.*
FROM (VALUES
    (1, 'Nền tảng & Hạ tầng'),
    (2, 'Xác thực & Người dùng'),
    (3, 'Nhắn tin thời gian thực'),
    (4, 'Nhóm chat & Tệp đính kèm'),
    (5, 'Thông báo'),
    (6, 'Ứng dụng di động'),
    (7, 'Tìm kiếm & Cuộc gọi'),
    (8, 'Bảo mật, Quản trị & Phát hành')
) AS e(slot, summary);

-- Cột: ord, giai đoạn, loại (T = Task, B = Bug), epic, tiêu đề, nhóm trạng thái, ưu tiên, điểm,
--      hạn cố định | hạn tương đối (> 0: số ngày làm việc từ H tính cả H, ≤ 0: H + n ngày lịch),
--      ngày hoàn thành (cuối cùng), người làm, người báo (NULL = trưởng dự án), ngày tạo (NULL = đầu giai đoạn).
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.ord, i.slot, i.kind, i.epic_slot, i.summary, i.cat, i.prio, i.pts,
       i.due_abs + h.d_shift AS due_abs, i.due_rel, i.done_on + h.d_shift AS done_on,
       i.asg, i.rep, i.created_on + h.d_shift AS created_on
FROM (VALUES
    -- ═══ GĐ1 · 03/08 → 31/08 ═══
    (  1, 1, 'T', 1, 'Lập kế hoạch dự án và backlog ban đầu',                 'DONE', 'HIGH',    3::numeric, DATE '2026-08-07', NULL::int, DATE '2026-08-07', 'lead',  NULL::text, NULL::date),
    (  2, 1, 'T', 2, 'Phân tích yêu cầu nhắn tin nội bộ với các phòng ban',  'DONE', 'HIGH',    5, '2026-08-14', NULL, '2026-08-13', 'lead',  NULL, NULL),
    (  3, 1, 'T', 1, 'Họp đánh giá giai đoạn 1 với phòng ban thí điểm',     'DONE', 'MEDIUM',  1, '2026-08-31', NULL, '2026-08-31', 'lead',  NULL, NULL),
    (  4, 1, 'T', 1, 'Thiết kế kiến trúc microservice và API gateway',      'DONE', 'HIGHEST', 5, '2026-08-12', NULL, '2026-08-12', 'an',    NULL, NULL),
    (  5, 1, 'T', 2, 'Thiết kế CSDL người dùng và hội thoại',               'DONE', 'HIGH',    5, '2026-08-18', NULL, '2026-08-19', 'an',    NULL, NULL),
    (  6, 1, 'T', 2, 'API đăng nhập SSO bằng tài khoản công ty',            'DONE', 'HIGH',    5, '2026-08-26', NULL, '2026-08-25', 'an',    NULL, NULL),
    (  7, 1, 'T', 2, 'API quản lý hồ sơ người dùng',                        'DONE', 'MEDIUM',  3, '2026-08-14', NULL, '2026-08-14', 'binh',  NULL, NULL),
    (  8, 1, 'T', 2, 'API danh bạ phòng ban',                               'DONE', 'MEDIUM',  3, '2026-08-21', NULL, '2026-08-21', 'binh',  NULL, NULL),
    (  9, 1, 'T', 2, 'Phân quyền theo vai trò (RBAC)',                      'DONE', 'HIGH',    5, '2026-08-28', NULL, '2026-08-28', 'binh',  NULL, NULL),
    ( 10, 1, 'T', 2, 'Tích hợp Keycloak và cấu hình realm',                 'DONE', 'HIGH',    3, '2026-08-12', NULL, '2026-08-12', 'khanh', NULL, NULL),
    ( 11, 1, 'T', 2, 'Làm mới token và đăng xuất khỏi mọi thiết bị',        'DONE', 'MEDIUM',  3, '2026-08-21', NULL, '2026-08-24', 'khanh', NULL, NULL),
    ( 12, 1, 'T', 2, 'Ghi nhật ký đăng nhập',                               'DONE', 'LOW',     2, '2026-08-28', NULL, '2026-08-27', 'khanh', NULL, NULL),
    ( 13, 1, 'T', 1, 'Khởi tạo dự án web React và thư viện giao diện',      'DONE', 'HIGH',    3, '2026-08-10', NULL, '2026-08-10', 'chi',   NULL, NULL),
    ( 14, 1, 'T', 2, 'Màn hình đăng nhập trên web',                         'DONE', 'MEDIUM',  3, '2026-08-18', NULL, '2026-08-18', 'chi',   NULL, NULL),
    ( 15, 1, 'T', 2, 'Màn hình hồ sơ cá nhân trên web',                     'DONE', 'MEDIUM',  3, '2026-08-27', NULL, '2026-08-26', 'chi',   NULL, NULL),
    ( 16, 1, 'T', 6, 'Khởi tạo dự án Flutter',                              'DONE', 'HIGH',    2, '2026-08-12', NULL, '2026-08-11', 'hai',   NULL, NULL),
    ( 17, 1, 'T', 6, 'Màn hình đăng nhập trên di động',                     'DONE', 'MEDIUM',  3, '2026-08-21', NULL, '2026-08-21', 'hai',   NULL, NULL),
    ( 18, 1, 'T', 6, 'Lưu phiên đăng nhập an toàn trên thiết bị',           'DONE', 'MEDIUM',  3, '2026-08-28', NULL, '2026-08-28', 'hai',   NULL, NULL),
    ( 19, 1, 'T', 1, 'Dựng môi trường Docker cho nhóm',                     'DONE', 'HIGH',    3, '2026-08-07', NULL, '2026-08-07', 'dung',  NULL, NULL),
    ( 20, 1, 'T', 1, 'Pipeline CI build và kiểm thử tự động',               'DONE', 'HIGH',    5, '2026-08-14', NULL, '2026-08-14', 'dung',  NULL, NULL),
    ( 21, 1, 'T', 1, 'Môi trường staging trên máy chủ nội bộ',              'DONE', 'MEDIUM',  3, '2026-08-25', NULL, '2026-08-25', 'dung',  NULL, NULL),
    ( 22, 1, 'T', 3, 'Nghiên cứu người dùng và persona',                    'DONE', 'MEDIUM',  3, '2026-08-10', NULL, '2026-08-10', 'giang', NULL, NULL),
    ( 23, 1, 'T', 3, 'Wireframe luồng nhắn tin chính',                      'DONE', 'HIGH',    5, '2026-08-18', NULL, '2026-08-18', 'giang', NULL, NULL),
    ( 24, 1, 'T', 1, 'Bộ nhận diện và design system',                       'DONE', 'MEDIUM',  3, '2026-08-28', NULL, '2026-08-28', 'giang', NULL, NULL),
    ( 25, 1, 'T', 1, 'Lập kế hoạch kiểm thử tổng thể',                      'DONE', 'HIGH',    3, '2026-08-12', NULL, '2026-08-12', 'em',    NULL, NULL),
    ( 26, 1, 'T', 2, 'Kịch bản kiểm thử đăng nhập SSO',                     'DONE', 'MEDIUM',  2, '2026-08-24', NULL, '2026-08-24', 'em',    NULL, NULL),
    ( 27, 1, 'T', 2, 'Kiểm thử API hồ sơ và danh bạ',                       'DONE', 'MEDIUM',  3, '2026-08-28', NULL, '2026-08-28', 'em',    NULL, NULL),
    ( 28, 1, 'T', 1, 'Thiết lập công cụ kiểm thử tự động API',              'DONE', 'MEDIUM',  3, '2026-08-14', NULL, '2026-08-14', 'linh',  NULL, NULL),
    ( 29, 1, 'T', 2, 'Kiểm thử phân quyền theo vai trò',                    'DONE', 'MEDIUM',  2, '2026-08-28', NULL, '2026-08-28', 'linh',  NULL, NULL),
    ( 30, 1, 'T', 2, 'Kiểm thử giao diện đăng nhập web và di động',         'DONE', 'MEDIUM',  2, '2026-08-31', NULL, '2026-08-31', 'linh',  NULL, NULL),
    ( 31, 1, 'B', 2, 'Lỗi: đăng nhập SSO lặp vô hạn khi token hết hạn',     'DONE', 'HIGH',    2, '2026-08-27', NULL, '2026-08-27', 'khanh', 'linh', '2026-08-25'),

    -- ═══ GĐ2 · 01/09 → 30/09 ═══
    ( 32, 2, 'T', 3, 'Chốt đặc tả nhắn tin 1-1 và trạng thái tin nhắn',     'DONE', 'HIGH',    2, '2026-09-04', NULL, '2026-09-04', 'lead',  NULL, NULL),
    ( 33, 2, 'T', 3, 'Demo nội bộ tính năng nhắn tin 1-1',                  'DONE', 'MEDIUM',  1, '2026-09-29', NULL, '2026-09-29', 'lead',  NULL, NULL),
    ( 34, 2, 'T', 1, 'Đánh giá rủi ro và kế hoạch giai đoạn 3',             'DONE', 'MEDIUM',  1, '2026-09-30', NULL, '2026-09-30', 'lead',  NULL, NULL),
    ( 35, 2, 'T', 3, 'Máy chủ WebSocket/STOMP cho nhắn tin',                'DONE', 'HIGHEST', 8, '2026-09-11', NULL, '2026-09-14', 'an',    NULL, NULL),
    ( 36, 2, 'T', 3, 'Lưu trữ tin nhắn và phân trang lịch sử',              'DONE', 'HIGH',    5, '2026-09-18', NULL, '2026-09-18', 'an',    NULL, NULL),
    ( 37, 2, 'T', 3, 'Trạng thái đã gửi / đã nhận / đã xem',                'DONE', 'MEDIUM',  3, '2026-09-25', NULL, '2026-09-25', 'an',    NULL, NULL),
    ( 38, 2, 'T', 3, 'API danh sách hội thoại',                             'DONE', 'MEDIUM',  3, '2026-09-09', NULL, '2026-09-09', 'binh',  NULL, NULL),
    ( 39, 2, 'T', 3, 'Đếm tin chưa đọc theo hội thoại',                     'DONE', 'MEDIUM',  3, '2026-09-16', NULL, '2026-09-16', 'binh',  NULL, NULL),
    ( 40, 2, 'T', 3, 'Trạng thái trực tuyến (online / offline)',            'DONE', 'MEDIUM',  3, '2026-09-23', NULL, '2026-09-24', 'binh',  NULL, NULL),
    ( 41, 2, 'T', 1, 'Redis Pub/Sub cho nhiều instance WebSocket',          'DONE', 'HIGH',    5, '2026-09-15', NULL, '2026-09-15', 'khanh', NULL, NULL),
    ( 42, 2, 'T', 3, 'Giới hạn tần suất gửi tin (rate limit)',              'DONE', 'MEDIUM',  3, '2026-09-22', NULL, '2026-09-22', 'khanh', NULL, NULL),
    ( 43, 2, 'T', 3, 'Chỉ báo "đang soạn tin"',                             'DONE', 'LOW',     2, '2026-09-29', NULL, '2026-09-28', 'khanh', NULL, NULL),
    ( 44, 2, 'T', 3, 'Giao diện khung chat trên web',                       'DONE', 'HIGH',    5, '2026-09-11', NULL, '2026-09-17', 'chi',   NULL, NULL),  -- MỞ LẠI
    ( 45, 2, 'T', 3, 'Danh sách hội thoại và tìm nhanh trên web',           'DONE', 'MEDIUM',  3, '2026-09-18', NULL, '2026-09-21', 'chi',   NULL, NULL),
    ( 46, 2, 'T', 3, 'Hiển thị trạng thái đã xem trên web',                 'DONE', 'MEDIUM',  2, '2026-09-28', NULL, '2026-09-28', 'chi',   NULL, NULL),
    ( 47, 2, 'T', 6, 'Màn hình danh sách hội thoại trên di động',           'DONE', 'MEDIUM',  3, '2026-09-11', NULL, '2026-09-11', 'hai',   NULL, NULL),
    ( 48, 2, 'T', 6, 'Màn hình chat trên di động',                          'DONE', 'HIGH',    5, '2026-09-22', NULL, '2026-09-22', 'hai',   NULL, NULL),
    ( 49, 2, 'T', 6, 'Kết nối WebSocket và tự kết nối lại khi mất mạng',    'DONE', 'HIGH',    3, '2026-09-29', NULL, '2026-09-30', 'hai',   NULL, NULL),
    ( 50, 2, 'T', 1, 'Triển khai Redis và cấu hình sticky session',         'DONE', 'MEDIUM',  3, '2026-09-10', NULL, '2026-09-10', 'dung',  NULL, NULL),
    ( 51, 2, 'T', 1, 'Giám sát kết nối WebSocket bằng Grafana',             'DONE', 'MEDIUM',  3, '2026-09-18', NULL, '2026-09-18', 'dung',  NULL, NULL),
    ( 52, 2, 'T', 1, 'Sao lưu CSDL tự động hằng ngày',                      'DONE', 'MEDIUM',  2, '2026-09-25', NULL, '2026-09-25', 'dung',  NULL, NULL),
    ( 53, 2, 'T', 3, 'Thiết kế màn hình chat 1-1 (web và di động)',         'DONE', 'HIGH',    5, '2026-09-08', NULL, '2026-09-08', 'giang', NULL, NULL),
    ( 54, 2, 'T', 3, 'Thiết kế danh sách hội thoại',                        'DONE', 'MEDIUM',  3, '2026-09-15', NULL, '2026-09-15', 'giang', NULL, NULL),
    ( 55, 2, 'T', 3, 'Bộ biểu tượng cảm xúc và trạng thái tin nhắn',        'DONE', 'LOW',     2, '2026-09-25', NULL, '2026-09-25', 'giang', NULL, NULL),
    ( 56, 2, 'T', 3, 'Kịch bản kiểm thử nhắn tin 1-1',                      'DONE', 'MEDIUM',  3, '2026-09-14', NULL, '2026-09-14', 'em',    NULL, NULL),
    ( 57, 2, 'T', 3, 'Kiểm thử tải 500 kết nối đồng thời',                  'DONE', 'HIGH',    3, '2026-09-24', NULL, '2026-09-25', 'em',    NULL, NULL),
    ( 58, 2, 'T', 3, 'Kiểm thử hồi quy giai đoạn 2',                        'DONE', 'MEDIUM',  2, '2026-09-30', NULL, '2026-09-30', 'em',    NULL, NULL),
    ( 59, 2, 'T', 3, 'Kiểm thử tự kết nối lại khi mất mạng',                'DONE', 'MEDIUM',  2, '2026-09-22', NULL, '2026-09-22', 'linh',  NULL, NULL),
    ( 60, 2, 'T', 3, 'Kiểm thử đếm tin chưa đọc',                           'DONE', 'MEDIUM',  2, '2026-09-25', NULL, '2026-09-25', 'linh',  NULL, NULL),
    ( 61, 2, 'T', 3, 'Kiểm thử thứ tự tin nhắn khi gửi liên tục',           'DONE', 'MEDIUM',  2, '2026-09-29', NULL, '2026-09-29', 'linh',  NULL, NULL),
    ( 62, 2, 'B', 3, 'Lỗi: tin nhắn hiển thị trùng khi mạng chập chờn',     'DONE', 'HIGH',    2, '2026-09-17', NULL, '2026-09-17', 'chi',   'em',   '2026-09-15'),
    ( 63, 2, 'B', 3, 'Lỗi: số tin chưa đọc không về 0 sau khi đã xem',      'DONE', 'MEDIUM',  1, '2026-09-22', NULL, '2026-09-21', 'binh',  'em',   '2026-09-18'),

    -- ═══ GĐ3 · 01/10 → 31/10 ═══
    ( 64, 3, 'T', 4, 'Đặc tả nhóm chat và kênh phòng ban',                  'DONE', 'HIGH',    2, '2026-10-02', NULL, '2026-10-02', 'lead',  NULL, NULL),
    ( 65, 3, 'T', 4, 'Làm việc với phòng IT về chính sách lưu trữ tệp',     'DONE', 'MEDIUM',  1, '2026-10-16', NULL, '2026-10-16', 'lead',  NULL, NULL),
    ( 66, 3, 'T', 1, 'Đánh giá giai đoạn 3 và điều chỉnh kế hoạch',         'DONE', 'MEDIUM',  1, '2026-10-30', NULL, '2026-10-30', 'lead',  NULL, NULL),
    ( 67, 3, 'T', 4, 'API tạo nhóm chat và quản lý thành viên',             'DONE', 'HIGH',    5, '2026-10-09', NULL, '2026-10-09', 'an',    NULL, NULL),
    ( 68, 3, 'T', 4, 'Kênh phòng ban tự đồng bộ theo sơ đồ tổ chức',        'DONE', 'HIGH',    5, '2026-10-20', NULL, '2026-10-21', 'an',    NULL, NULL),
    ( 69, 3, 'T', 3, 'Ghim và trả lời tin nhắn',                            'DONE', 'MEDIUM',  3, '2026-10-28', NULL, '2026-10-28', 'an',    NULL, NULL),
    ( 70, 3, 'T', 4, 'Tải tệp đính kèm lên MinIO',                          'DONE', 'HIGH',    5, '2026-10-12', NULL, '2026-10-12', 'binh',  NULL, NULL),
    ( 71, 3, 'T', 4, 'Tạo ảnh thu nhỏ cho ảnh đính kèm',                    'DONE', 'MEDIUM',  3, '2026-10-21', NULL, '2026-10-21', 'binh',  NULL, NULL),
    ( 72, 3, 'T', 4, 'Giới hạn dung lượng và định dạng tệp',                'DONE', 'MEDIUM',  2, '2026-10-27', NULL, '2026-10-27', 'binh',  NULL, NULL),
    ( 73, 3, 'T', 4, 'Phân quyền quản trị viên nhóm',                       'DONE', 'MEDIUM',  3, '2026-10-14', NULL, '2026-10-14', 'khanh', NULL, NULL),
    ( 74, 3, 'T', 4, 'Nhắc tên @thành viên trong nhóm',                     'DONE', 'MEDIUM',  3, '2026-10-23', NULL, '2026-10-26', 'khanh', NULL, NULL),
    ( 75, 3, 'T', 8, 'Quét virus tệp tải lên',                              'DONE', 'HIGH',    3, '2026-10-29', NULL, '2026-10-29', 'khanh', NULL, NULL),
    ( 76, 3, 'T', 4, 'Giao diện tạo nhóm và mời thành viên trên web',       'DONE', 'MEDIUM',  3, '2026-10-09', NULL, '2026-10-09', 'chi',   NULL, NULL),
    ( 77, 3, 'T', 4, 'Kéo thả tệp đính kèm trên web',                       'DONE', 'MEDIUM',  3, '2026-10-20', NULL, '2026-10-20', 'chi',   NULL, NULL),
    ( 78, 3, 'T', 4, 'Xem trước ảnh và PDF trong khung chat',               'DONE', 'MEDIUM',  3, '2026-10-27', NULL, '2026-10-27', 'chi',   NULL, NULL),  -- GIAO LẠI Hải → Chi
    ( 79, 3, 'T', 4, 'Trang cài đặt nhóm trên web',                         'DONE', 'LOW',     2, '2026-10-30', NULL, '2026-10-30', 'chi',   NULL, NULL),
    ( 80, 3, 'T', 6, 'Giao diện nhóm chat trên di động',                    'DONE', 'HIGH',    5, '2026-10-14', NULL, '2026-10-16', 'hai',   NULL, NULL),  -- MỞ LẠI
    ( 81, 3, 'T', 6, 'Gửi ảnh từ thư viện và máy ảnh',                      'DONE', 'MEDIUM',  3, '2026-10-23', NULL, '2026-10-23', 'hai',   NULL, NULL),
    ( 82, 3, 'T', 6, 'Nhắc tên @ trên di động',                             'DONE', 'MEDIUM',  2, '2026-10-30', NULL, '2026-10-30', 'hai',   NULL, NULL),
    ( 83, 3, 'T', 1, 'Cài đặt MinIO và chính sách vòng đời tệp',            'DONE', 'MEDIUM',  3, '2026-10-08', NULL, '2026-10-08', 'dung',  NULL, NULL),
    ( 84, 3, 'T', 1, 'Tách môi trường staging và production',               'DONE', 'HIGH',    5, '2026-10-20', NULL, '2026-10-20', 'dung',  NULL, NULL),
    ( 85, 3, 'T', 1, 'Cảnh báo dung lượng đĩa qua Telegram',                'DONE', 'LOW',     2, '2026-10-29', NULL, '2026-10-29', 'dung',  NULL, NULL),
    ( 86, 3, 'T', 4, 'Thiết kế nhóm chat và kênh phòng ban',                'DONE', 'HIGH',    5, '2026-10-06', NULL, '2026-10-06', 'giang', NULL, NULL),
    ( 87, 3, 'T', 4, 'Thiết kế trình xem tệp đính kèm',                     'DONE', 'MEDIUM',  3, '2026-10-15', NULL, '2026-10-15', 'giang', NULL, NULL),
    ( 88, 3, 'T', 4, 'Thiết kế màn hình cài đặt nhóm',                      'DONE', 'LOW',     2, '2026-10-26', NULL, '2026-10-26', 'giang', NULL, NULL),
    ( 89, 3, 'T', 4, 'Kịch bản kiểm thử nhóm chat',                         'DONE', 'MEDIUM',  3, '2026-10-12', NULL, '2026-10-12', 'em',    NULL, NULL),
    ( 90, 3, 'T', 4, 'Kiểm thử tải lên tệp lớn',                            'DONE', 'MEDIUM',  2, '2026-10-22', NULL, '2026-10-22', 'em',    NULL, NULL),
    ( 91, 3, 'T', 4, 'Kiểm thử hồi quy giai đoạn 3',                        'DONE', 'MEDIUM',  3, '2026-10-30', NULL, '2026-10-30', 'em',    NULL, NULL),
    ( 92, 3, 'T', 4, 'Kiểm thử phân quyền quản trị nhóm',                   'DONE', 'MEDIUM',  2, '2026-10-16', NULL, '2026-10-16', 'linh',  NULL, NULL),
    ( 93, 3, 'T', 4, 'Kiểm thử đồng bộ kênh phòng ban',                     'DONE', 'MEDIUM',  2, '2026-10-23', NULL, '2026-10-23', 'linh',  NULL, NULL),
    ( 94, 3, 'T', 4, 'Kiểm thử nhắc tên @ trên web và di động',             'DONE', 'MEDIUM',  2, '2026-10-30', NULL, '2026-10-30', 'linh',  NULL, NULL),
    ( 95, 3, 'B', 4, 'Lỗi: thành viên đã rời nhóm vẫn nhận tin nhắn mới',   'DONE', 'HIGH',    2, '2026-10-26', NULL, '2026-10-26', 'an',    'linh', '2026-10-22'),
    ( 96, 3, 'B', 6, 'Lỗi: ứng dụng di động bị văng khi mở nhóm trên 200 người', 'DONE', 'HIGHEST', 3, '2026-10-21', NULL, '2026-10-22', 'hai', 'linh', '2026-10-19'),
    ( 97, 3, 'B', 4, 'Lỗi: tệp trên 20 MB báo gửi thành công nhưng không gửi', 'DONE', 'MEDIUM', 1, '2026-10-28', NULL, '2026-10-28', 'binh',  'em',   '2026-10-23'),

    -- ═══ GĐ4 · 01/11 → 30/11 ═══
    ( 98, 4, 'T', 8, 'Kế hoạch phát hành thử nghiệm nội bộ',                'DONE', 'HIGH',    2, '2026-11-06', NULL, '2026-11-06', 'lead',  NULL, NULL),
    ( 99, 4, 'T', 8, 'Thu thập phản hồi từ phòng ban thí điểm',             'DONE', 'MEDIUM',  2, '2026-11-20', NULL, '2026-11-20', 'lead',  NULL, NULL),
    (100, 4, 'T', 1, 'Đánh giá giai đoạn 4',                                'DONE', 'MEDIUM',  1, '2026-11-30', NULL, '2026-11-30', 'lead',  NULL, NULL),
    (101, 4, 'T', 5, 'Dịch vụ thông báo đẩy (FCM / APNs)',                  'DONE', 'HIGHEST', 8, '2026-11-13', NULL, '2026-11-13', 'an',    NULL, NULL),
    (102, 4, 'T', 5, 'Gom thông báo khi người dùng không trực tuyến',       'DONE', 'MEDIUM',  5, '2026-11-20', NULL, '2026-11-20', 'an',    NULL, NULL),
    (103, 4, 'T', 3, 'Tối ưu truy vấn lịch sử tin nhắn',                    'DONE', 'HIGH',    5, '2026-11-27', NULL, '2026-11-27', 'an',    NULL, NULL),
    (105, 4, 'T', 5, 'API cài đặt thông báo theo hội thoại',                'DONE', 'MEDIUM',  3, '2026-11-06', NULL, '2026-11-06', 'binh',  NULL, NULL),
    (106, 4, 'T', 5, 'Tắt tiếng hội thoại và chế độ không làm phiền',       'DONE', 'MEDIUM',  3, '2026-11-13', NULL, '2026-11-18', 'binh',  NULL, NULL),  -- MỞ LẠI
    (107, 4, 'T', 3, 'Thu hồi tin nhắn trong 5 phút',                       'DONE', 'MEDIUM',  3, '2026-11-24', NULL, '2026-11-24', 'binh',  NULL, NULL),
    (108, 4, 'T', 3, 'Chỉnh sửa tin nhắn đã gửi',                           'DONE', 'MEDIUM',  3, '2026-11-27', NULL, '2026-11-27', 'binh',  NULL, NULL),
    (109, 4, 'T', 5, 'Email tóm tắt tin chưa đọc',                          'DONE', 'MEDIUM',  3, '2026-11-10', NULL, '2026-11-10', 'khanh', NULL, NULL),
    (110, 4, 'T', 8, 'Mã hoá tệp đính kèm khi lưu trữ',                     'DONE', 'HIGH',    5, '2026-11-19', NULL, '2026-11-23', 'khanh', NULL, NULL),
    (111, 4, 'T', 3, 'API xuất lịch sử hội thoại',                          'DONE', 'LOW',     2, '2026-11-26', NULL, '2026-11-26', 'khanh', NULL, NULL),
    (112, 4, 'T', 6, 'Nhận thông báo đẩy trên Android',                     'DONE', 'HIGH',    5, '2026-11-11', NULL, '2026-11-12', 'hai',   NULL, NULL),
    (113, 4, 'T', 6, 'Nhận thông báo đẩy trên iOS',                         'DONE', 'HIGH',    5, '2026-11-18', NULL, '2026-11-18', 'hai',   NULL, NULL),
    (114, 4, 'T', 6, 'Chế độ tối trên di động',                             'DONE', 'LOW',     2, '2026-11-25', NULL, '2026-11-25', 'hai',   NULL, NULL),
    (115, 4, 'T', 6, 'Thu hồi và chỉnh sửa tin nhắn trên di động',          'DONE', 'MEDIUM',  3, '2026-11-27', NULL, '2026-11-27', 'hai',   NULL, NULL),
    (116, 4, 'T', 5, 'Cài đặt thông báo trên web',                          'DONE', 'MEDIUM',  3, '2026-11-09', NULL, '2026-11-09', 'chi',   NULL, NULL),
    (117, 4, 'T', 5, 'Thông báo trên trình duyệt (Web Push)',               'DONE', 'MEDIUM',  3, '2026-11-17', NULL, '2026-11-17', 'chi',   NULL, NULL),
    (118, 4, 'T', 3, 'Thu hồi và chỉnh sửa tin nhắn trên web',              'DONE', 'MEDIUM',  3, '2026-11-26', NULL, '2026-11-26', 'chi',   NULL, NULL),
    (119, 4, 'T', 5, 'Cấu hình FCM / APNs trên máy chủ',                    'DONE', 'HIGH',    5, '2026-11-06', NULL, '2026-11-06', 'dung',  NULL, NULL),
    (120, 4, 'T', 6, 'Tự động phát hành bản Android thử nghiệm',            'DONE', 'MEDIUM',  5, '2026-11-16', NULL, '2026-11-16', 'dung',  NULL, NULL),
    (121, 4, 'T', 1, 'Diễn tập khôi phục sau sự cố',                        'DONE', 'MEDIUM',  3, '2026-11-25', NULL, '2026-11-25', 'dung',  NULL, NULL),
    (122, 4, 'T', 1, 'Giám sát hiệu năng máy chủ thông báo',                'DONE', 'MEDIUM',  3, '2026-11-27', NULL, '2026-11-27', 'dung',  NULL, NULL),
    (123, 4, 'T', 5, 'Thiết kế màn hình cài đặt thông báo',                 'DONE', 'MEDIUM',  5, '2026-11-05', NULL, '2026-11-05', 'giang', NULL, NULL),
    (124, 4, 'T', 6, 'Thiết kế chế độ tối',                                 'DONE', 'MEDIUM',  3, '2026-11-12', NULL, '2026-11-12', 'giang', NULL, NULL),
    (125, 4, 'T', 7, 'Thiết kế màn hình tìm kiếm tin nhắn',                 'DONE', 'MEDIUM',  5, '2026-11-24', NULL, '2026-11-24', 'giang', NULL, NULL),
    (126, 4, 'T', 7, 'Thiết kế màn hình tin nhắn thoại',                    'DONE', 'MEDIUM',  3, '2026-11-27', NULL, '2026-11-27', 'giang', NULL, NULL),
    (127, 4, 'T', 5, 'Kiểm thử thông báo đẩy trên nhiều thiết bị',          'DONE', 'HIGH',    5, '2026-11-18', NULL, '2026-11-18', 'em',    NULL, NULL),  -- GIAO LẠI Linh → Em
    (128, 4, 'T', 6, 'Kiểm thử ứng dụng Android bản thử nghiệm',            'DONE', 'MEDIUM',  3, '2026-11-20', NULL, '2026-11-20', 'em',    NULL, NULL),
    (129, 4, 'T', 3, 'Kiểm thử thu hồi và chỉnh sửa tin nhắn',              'DONE', 'MEDIUM',  3, '2026-11-27', NULL, '2026-11-27', 'em',    NULL, NULL),
    (130, 4, 'T', 1, 'Kiểm thử hồi quy giai đoạn 4',                        'DONE', 'MEDIUM',  5, '2026-11-30', NULL, '2026-11-30', 'em',    NULL, NULL),
    (131, 4, 'T', 5, 'Kiểm thử chế độ không làm phiền',                     'DONE', 'MEDIUM',  3, '2026-11-13', NULL, '2026-11-13', 'linh',  NULL, NULL),
    (132, 4, 'T', 6, 'Kiểm thử chế độ tối',                                 'DONE', 'LOW',     2, '2026-11-25', NULL, '2026-11-25', 'linh',  NULL, NULL),
    (133, 4, 'T', 5, 'Kiểm thử email tóm tắt tin chưa đọc',                 'DONE', 'MEDIUM',  3, '2026-11-20', NULL, '2026-11-20', 'linh',  NULL, NULL),
    (134, 4, 'B', 5, 'Lỗi: vẫn nhận thông báo khi đã tắt tiếng hội thoại',  'DONE', 'HIGH',    2, '2026-11-18', NULL, '2026-11-18', 'binh',  'em',   '2026-11-16'),
    (135, 4, 'B', 6, 'Lỗi: thông báo iOS không hiện tên người gửi',         'DONE', 'MEDIUM',  2, '2026-11-24', NULL, '2026-11-24', 'hai',   'linh', '2026-11-20'),
    (136, 4, 'B', 4, 'Lỗi: ảnh thu nhỏ bị xoay ngược khi chụp dọc',         'DONE', 'LOW',     1, '2026-11-27', NULL, '2026-11-26', 'binh',  'linh', '2026-11-23'),

    -- ═══ GĐ5 · 01/12 → 31/12 (ĐANG CHẠY) ═══
    -- Đã xong đầu tháng
    (140, 5, 'T', 7, 'Chốt phạm vi giai đoạn 5',                            'DONE', 'HIGH',    1, '2026-12-01', NULL, '2026-12-01', 'lead',  NULL, NULL),
    (141, 5, 'T', 7, 'Tìm kiếm toàn văn tin nhắn (Elasticsearch)',          'DONE', 'HIGH',    3, '2026-12-03', NULL, '2026-12-03', 'an',    NULL, NULL),
    (142, 5, 'T', 7, 'API gửi tin nhắn thoại',                              'DONE', 'MEDIUM',  3, '2026-12-03', NULL, '2026-12-03', 'binh',  NULL, NULL),
    (143, 5, 'T', 8, 'Chặn người dùng và báo cáo vi phạm',                  'DONE', 'MEDIUM',  3, '2026-12-02', NULL, '2026-12-02', 'khanh', NULL, NULL),
    (144, 5, 'T', 7, 'Giao diện tìm kiếm tin nhắn trên web',                'DONE', 'MEDIUM',  3, '2026-12-04', NULL, '2026-12-04', 'chi',   NULL, NULL),
    (145, 5, 'T', 7, 'Cụm Elasticsearch cho tìm kiếm',                      'DONE', 'HIGH',    3, '2026-12-02', NULL, '2026-12-02', 'dung',  NULL, NULL),
    (146, 5, 'T', 7, 'Thiết kế màn hình cuộc gọi thoại',                    'DONE', 'HIGH',    3, '2026-12-02', NULL, '2026-12-02', 'giang', NULL, NULL),
    (147, 5, 'T', 7, 'Kịch bản kiểm thử tìm kiếm tin nhắn',                 'DONE', 'MEDIUM',  2, '2026-12-03', NULL, '2026-12-03', 'em',    NULL, NULL),
    (148, 5, 'T', 8, 'Kiểm thử chặn người dùng',                            'DONE', 'MEDIUM',  2, '2026-12-04', NULL, '2026-12-04', 'linh',  NULL, NULL),
    (149, 5, 'B', 7, 'Lỗi: kết quả tìm kiếm trên web không tô sáng từ khoá', 'DONE', 'LOW',    1, '2026-12-04', NULL, '2026-12-04', 'chi',   'linh', '2026-12-03'),
    -- Đang mở (hạn tương đối: > 0 là số ngày làm việc tính từ H)
    (104, 5, 'T', 3, 'Đồng bộ tin nhắn ngoại tuyến khi kết nối lại',        'IN_PROGRESS', 'HIGH',    5, '2026-12-03', NULL, NULL, 'an',    NULL, '2026-11-02'), -- chuyển từ GĐ4, QUÁ HẠN
    (150, 5, 'T', 7, 'Lọc tìm kiếm theo người gửi và thời gian',            'TODO',        'MEDIUM',  3, NULL,  8, NULL, 'an',    NULL, NULL),
    (151, 5, 'T', 3, 'Lưu nháp tin nhắn trên máy chủ',                      'TODO',        'LOW',     2, NULL, 16, NULL, 'an',    NULL, NULL),
    (152, 5, 'T', 7, 'Cuộc gọi thoại 1-1 qua WebRTC (signaling)',           'IN_PROGRESS', 'HIGHEST', 5, NULL,  4, NULL, 'binh',  NULL, NULL),
    (153, 5, 'T', 7, 'Máy chủ TURN/STUN cho cuộc gọi',                      'TODO',        'HIGH',    3, NULL,  6, NULL, 'binh',  NULL, NULL),
    (154, 5, 'T', 7, 'Lịch sử cuộc gọi',                                    'TODO',        'MEDIUM',  3, NULL, 19, NULL, 'binh',  NULL, NULL),
    (155, 5, 'T', 4, 'API tải tệp dung lượng lớn (chia nhỏ, tải tiếp khi lỗi)', 'IN_PROGRESS', 'HIGH', 8, NULL,  5, NULL, 'khanh', NULL, NULL), -- GIAO LẠI An → Khánh
    (156, 5, 'T', 8, 'Kiểm tra quyền truy cập tệp theo nhóm',               'TODO',        'MEDIUM',  3, NULL, 19, NULL, 'khanh', NULL, NULL),
    (157, 5, 'T', 7, 'Giao diện cuộc gọi thoại trên web',                   'IN_PROGRESS', 'HIGH',    3, NULL,  6, NULL, 'chi',   NULL, NULL),
    (158, 5, 'T', 7, 'Ghi âm và phát tin nhắn thoại trên web',              'TODO',        'MEDIUM',  3, NULL, 12, NULL, 'chi',   NULL, NULL),
    (159, 5, 'T', 3, 'Tối ưu tốc độ tải khung chat',                        'TODO',        'LOW',     2, NULL, 19, NULL, 'chi',   NULL, NULL),
    (160, 5, 'T', 7, 'Tìm kiếm tin nhắn trên di động',                      'IN_PROGRESS', 'HIGH',    3, '2026-12-04', NULL, NULL, 'hai', NULL, NULL), -- MỞ LẠI, QUÁ HẠN
    (161, 5, 'B', 7, 'Lỗi: tìm kiếm trên di động không ra kết quả có dấu tiếng Việt', 'TODO', 'HIGH', 2, NULL, 3, NULL, 'hai', 'em', '2026-12-04'),
    (162, 5, 'T', 7, 'Cuộc gọi thoại trên di động',                         'TODO',        'HIGH',    5, NULL, 13, NULL, 'hai',   NULL, NULL),
    (163, 5, 'T', 7, 'Triển khai máy chủ TURN trên hạ tầng nội bộ',         'IN_PROGRESS', 'MEDIUM',  3, NULL,  8, NULL, 'dung',  NULL, NULL),
    (164, 5, 'T', 1, 'Kiểm thử tải cuộc gọi đồng thời',                     'TODO',        'MEDIUM',  3, NULL, 16, NULL, 'dung',  NULL, NULL),
    (165, 5, 'T', 8, 'Thiết kế giao diện trang quản trị',                   'IN_PROGRESS', 'MEDIUM',  3, NULL,  6, NULL, 'giang', NULL, NULL),
    (166, 5, 'T', 7, 'Thiết kế thông báo cuộc gọi nhỡ',                     'TODO',        'LOW',     2, NULL, NULL, NULL, 'giang', NULL, NULL), -- CHƯA CÓ HẠN
    (167, 5, 'T', 8, 'Cập nhật bộ biểu tượng cho bản phát hành',            'TODO',        'LOW',  NULL, NULL, 13, NULL, 'giang', NULL, NULL), -- CHƯA ƯỚC LƯỢNG
    (168, 5, 'T', 7, 'Kiểm thử tìm kiếm có dấu tiếng Việt',                 'TODO',        'MEDIUM',  1, NULL,  2, NULL, 'em',    NULL, NULL),
    (169, 5, 'T', 7, 'Kiểm thử cuộc gọi thoại 1-1',                         'IN_PROGRESS', 'MEDIUM',  3, NULL, 10, NULL, 'em',    NULL, NULL),
    (170, 5, 'T', 7, 'Kiểm thử tin nhắn thoại',                             'IN_PROGRESS', 'MEDIUM',  2, NULL, 10, NULL, 'linh',  NULL, NULL),
    (171, 5, 'T', 8, 'Kiểm thử bảo mật tệp đính kèm',                       'TODO',        'MEDIUM',  2, NULL, 16, NULL, 'linh',  NULL, NULL),
    (172, 5, 'T', 8, 'Chuẩn bị tài liệu hướng dẫn sử dụng',                 'TODO',        'MEDIUM',  2, NULL, 14, NULL, 'lead',  NULL, NULL),
    (173, 5, 'T', 8, 'Cập nhật chính sách lưu trữ tin nhắn theo quy định',  'TODO',        'MEDIUM',  2, '2026-12-04', NULL, NULL, NULL, NULL, NULL), -- CHƯA GIAO, QUÁ HẠN

    -- ═══ GĐ6 · 01/01 → 31/01/2027 (DỰ KIẾN) ═══
    (180, 6, 'T', 8, 'Mã hoá đầu-cuối cho hội thoại 1-1',                   'TODO', 'HIGH',    8, '2027-01-22', NULL, NULL, 'an',    NULL, NULL),
    (181, 6, 'T', 8, 'Báo cáo thống kê sử dụng',                            'TODO', 'MEDIUM',  3, '2027-01-27', NULL, NULL, 'binh',  NULL, NULL),
    (182, 6, 'T', 8, 'Nhật ký kiểm toán cho quản trị viên',                 'TODO', 'MEDIUM',  3, '2027-01-25', NULL, NULL, 'khanh', NULL, NULL),
    (183, 6, 'T', 8, 'Trang quản trị người dùng và nhóm',                   'TODO', 'HIGH',    5, '2027-01-20', NULL, NULL, 'chi',   NULL, NULL),
    (184, 6, 'T', 6, 'Tinh chỉnh hiệu năng ứng dụng di động',               'TODO', 'MEDIUM',  3, '2027-01-21', NULL, NULL, 'hai',   NULL, NULL),
    (185, 6, 'T', 8, 'Phát hành ứng dụng lên kho nội bộ',                   'TODO', 'HIGH',    3, '2027-01-28', NULL, NULL, 'dung',  NULL, NULL),
    (186, 6, 'T', 8, 'Thiết kế màn hình quản trị hệ thống',                 'TODO', 'MEDIUM',  3, '2027-01-15', NULL, NULL, 'giang', NULL, NULL),
    (187, 6, 'T', 8, 'Kiểm thử chấp nhận người dùng (UAT)',                 'TODO', 'HIGH',    3, '2027-01-27', NULL, NULL, 'em',    NULL, NULL),
    (188, 6, 'T', 8, 'Kiểm thử bảo mật tổng thể (pentest)',                 'TODO', 'HIGH',    3, '2027-01-26', NULL, NULL, 'linh',  NULL, NULL),
    (189, 6, 'T', 8, 'Đào tạo người dùng các phòng ban',                    'TODO', 'MEDIUM',  2, '2027-01-29', NULL, NULL, 'lead',  NULL, NULL),

    -- ═══ Kho việc ═══
    (190, NULL, 'T', 4, 'Tích hợp lịch họp Outlook vào nhóm chat',          'TODO', 'LOW',     5, NULL, NULL, NULL, NULL, NULL, '2026-11-10'),
    (191, NULL, 'T', 4, 'Bot nhắc việc trong nhóm chat',                    'TODO', 'LOW',     3, NULL, NULL, NULL, NULL, NULL, '2026-11-18'),
    (192, NULL, 'T', 6, 'Hỗ trợ giao diện tiếng Anh',                       'TODO', 'LOWEST',  3, NULL, NULL, NULL, NULL, NULL, '2026-10-05')
) AS i(ord, slot, kind, epic_slot, summary, cat, prio, pts, due_abs, due_rel, done_on, asg, rep, created_on)
CROSS JOIN seed_h h;

-- Việc từng bị mở lại: hoàn thành lần đầu, bị mở lại (bởi ai) — done_on ở trên là lần hoàn thành cuối.
CREATE TEMP TABLE seed_reopen ON COMMIT DROP AS
SELECT r.ord, r.first_done + h.d_shift AS first_done, r.reopen_on + h.d_shift AS reopen_on, r.reopen_by
FROM (VALUES
    ( 44, DATE '2026-09-11', DATE '2026-09-15', 'em'),
    ( 80, DATE '2026-10-14', DATE '2026-10-15', 'linh'),
    (106, DATE '2026-11-12', DATE '2026-11-16', 'em'),
    (160, DATE '2026-12-03', DATE '2026-12-04', 'em')
) AS r(ord, first_done, reopen_on, reopen_by)
CROSS JOIN seed_h h;

-- Việc được giao lại cho người khác (người làm hiện tại là asg ở seed_item).
CREATE TEMP TABLE seed_reassign ON COMMIT DROP AS
SELECT r.ord, r.from_asg, r.on_date + h.d_shift AS on_date
FROM (VALUES
    (  6, 'khanh', DATE '2026-08-17'),
    ( 78, 'hai',   DATE '2026-10-19'),
    (127, 'linh',  DATE '2026-11-10'),
    (155, 'an',    DATE '2026-12-03')
) AS r(ord, from_asg, on_date)
CROSS JOIN seed_h h;

-- Việc dở của giai đoạn đã đóng, được chuyển sang giai đoạn sau.
CREATE TEMP TABLE seed_moved ON COMMIT DROP AS
SELECT * FROM (VALUES (104, 4)) AS m(ord, from_slot);

-- Lỗi (Bug) ← việc gốc gây ra lỗi.
CREATE TEMP TABLE seed_cause ON COMMIT DROP AS
SELECT * FROM (VALUES
    ( 31,  11), ( 62,  44), ( 63,  39), ( 95,  67), ( 96,  80), ( 97,  70),
    (134, 106), (135, 113), (136,  71), (149, 144), (161, 160)
) AS c(bug_ord, cause_ord);

CREATE TEMP TABLE seed_comment ON COMMIT DROP AS
SELECT c.ord, c.author, c.at_vn + make_interval(days => h.d_shift) AS at_vn, c.body
FROM (VALUES
    ( 44, 'em',    TIMESTAMP '2026-09-15 09:20', 'Tin nhắn bị hiển thị 2 lần khi mạng chập chờn. Mở lại để xử lý, chi tiết ở lỗi đã tạo.'),
    ( 44, 'chi',   TIMESTAMP '2026-09-17 14:10', 'Đã thêm khoá chống trùng theo clientMessageId, nhờ Em kiểm tra lại giúp.'),
    ( 80, 'linh',  TIMESTAMP '2026-10-15 10:05', 'Danh sách thành viên nhóm lớn bị giật khi cuộn, mở lại nhé.'),
    ( 80, 'hai',   TIMESTAMP '2026-10-16 16:30', 'Đã chuyển sang danh sách ảo hoá, cuộn mượt với nhóm 500 người.'),
    ( 78, 'lead',  TIMESTAMP '2026-10-19 08:45', 'Chuyển việc này cho Chi vì Hải đang tập trung giao diện nhóm trên di động.'),
    (106, 'em',    TIMESTAMP '2026-11-16 09:40', 'Đã tắt tiếng hội thoại nhưng điện thoại vẫn nhận thông báo đẩy. Mở lại.'),
    (106, 'binh',  TIMESTAMP '2026-11-18 15:00', 'Đã áp dụng bộ lọc tắt tiếng cho cả thông báo đẩy, không chỉ thông báo trong ứng dụng.'),
    (127, 'lead',  TIMESTAMP '2026-11-10 08:30', 'Linh nghỉ phép tuần này, chuyển cho Em kiểm thử.'),
    (104, 'lead',  TIMESTAMP '2026-12-04 17:00', 'Việc này đã quá hạn, An cần hỗ trợ gì không?'),
    (104, 'an',    TIMESTAMP '2026-12-04 17:25', 'Còn vướng xử lý xung đột thứ tự tin nhắn giữa các thiết bị, dự kiến xong đầu tuần sau.'),
    (155, 'lead',  TIMESTAMP '2026-12-03 09:00', 'Chuyển việc này cho Khánh vì An đang dồn việc đồng bộ ngoại tuyến bị trễ.'),
    (155, 'khanh', TIMESTAMP '2026-12-04 11:15', 'Đã nhận. 8 điểm trong 1 tuần khá căng, em sẽ báo lại nếu cần tách việc.'),
    (160, 'em',    TIMESTAMP '2026-12-04 10:00', 'Tìm "thông báo" không ra tin có chữ "thong bao". Mở lại, đã tạo lỗi riêng.'),
    (160, 'hai',   TIMESTAMP '2026-12-04 14:20', 'Đang chuyển sang chuẩn hoá bỏ dấu ở cả hai phía trước khi truy vấn.'),
    (152, 'binh',  TIMESTAMP '2026-12-04 16:40', 'Signaling chạy ổn trong mạng nội bộ, đang chờ máy chủ TURN để thử từ mạng ngoài.')
) AS c(ord, author, at_vn, body)
CROSS JOIN seed_h h;

-- Ngày tạo / ngày bắt đầu làm / hạn chót thực tế của từng việc.
CREATE TEMP TABLE seed_tl ON COMMIT DROP AS
SELECT i.*, asg.sub AS asg_sub, rep.sub AS rep_sub,
       COALESCE(i.created_on, s.s_start, DATE '2026-08-03' + h.d_shift)            AS created_day,
       CASE WHEN i.due_abs IS NOT NULL THEN i.due_abs
            WHEN i.due_rel IS NULL THEN NULL
            WHEN i.due_rel > 0 THEN pg_temp.wd_due(h.h, i.due_rel)
            ELSE h.h + i.due_rel END                                               AS due_day,
       r.first_done, r.reopen_on, rb.sub AS reopen_by_sub
FROM seed_item i
LEFT JOIN seed_sprint s  ON s.slot = i.slot
LEFT JOIN seed_u asg     ON asg.uname = i.asg
LEFT JOIN seed_u rep     ON rep.uname = i.rep
LEFT JOIN seed_reopen r  ON r.ord = i.ord
LEFT JOIN seed_u rb      ON rb.uname = r.reopen_by,
     seed_h h;

-- Mã công việc: hạng mục lớn trước, rồi công việc theo thứ tự ord.
CREATE TEMP TABLE seed_seq ON COMMIT DROP AS
SELECT item_id, seq, '0|' || lpad((seq * 100)::text, 6, '0') || ':' AS rank
FROM (
    SELECT item_id, row_number() OVER (ORDER BY kind, ord) AS seq
    FROM (SELECT item_id, 0 AS kind, slot AS ord FROM seed_epic
          UNION ALL SELECT item_id, 1, ord FROM seed_item) z
) y;

INSERT INTO work_items (id, project_id, type_id, status_id, code, summary, priority,
                        reporter_id, assignee_id, rank, version, in_backlog, created_at, updated_at)
SELECT e.item_id, p.project_id, p.type_epic, p.st_todo, p.pkey || '-' || q.seq, e.summary, 'MEDIUM',
       o.sub, o.sub, q.rank, 0, TRUE, pg_temp.at_vn(DATE '2026-08-01' + h.d_shift, '08:00'), now()
FROM seed_epic e JOIN seed_seq q ON q.item_id = e.item_id, seed_proj p, seed_owner o, seed_h h;

INSERT INTO work_items (id, project_id, type_id, status_id, parent_id, sprint_id, code, summary,
                        priority, resolution, reporter_id, assignee_id, story_points,
                        original_estimate_seconds, remaining_estimate_seconds, time_spent_seconds,
                        rank, version, due_date, resolved_at, in_backlog, created_at, updated_at)
SELECT t.item_id, p.project_id,
       CASE t.kind WHEN 'B' THEN p.type_bug ELSE p.type_task END,
       CASE t.cat WHEN 'TODO' THEN p.st_todo WHEN 'IN_PROGRESS' THEN p.st_prog ELSE p.st_done END,
       ep.item_id, s.sprint_id,
       p.pkey || '-' || q.seq, t.summary, t.prio,
       CASE t.cat WHEN 'DONE' THEN 'DONE' END,
       COALESCE(t.rep_sub, o.sub), t.asg_sub, t.pts,
       0, 0, 0, q.rank,
       CASE t.cat WHEN 'TODO' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END
           + CASE WHEN t.reopen_on IS NOT NULL THEN 2 ELSE 0 END,
       t.due_day,
       CASE WHEN t.cat = 'DONE' THEN pg_temp.at_vn(t.done_on, '15:00') END,
       t.slot IS NULL,
       pg_temp.at_vn(t.created_day, '08:30'), now()
FROM seed_tl t
JOIN seed_seq q ON q.item_id = t.item_id
LEFT JOIN seed_epic ep   ON ep.slot = t.epic_slot
LEFT JOIN seed_sprint s  ON s.slot = t.slot,
     seed_proj p, seed_owner o;

-- Liên kết "gây ra lỗi": việc gốc CAUSES lỗi.
INSERT INTO work_item_links (id, source_item_id, target_item_id, link_type, created_by, created_at)
SELECT gen_random_uuid(), src.item_id, bug.item_id, 'CAUSES', COALESCE(bug.rep_sub, o.sub),
       pg_temp.at_vn(bug.created_day, '09:00')
FROM seed_cause c
JOIN seed_tl bug ON bug.ord = c.bug_ord
JOIN seed_tl src ON src.ord = c.cause_ord,
     seed_owner o;

INSERT INTO work_item_comments (id, work_item_id, author_id, body, created_at, updated_at)
SELECT gen_random_uuid(), t.item_id, u.sub, c.body,
       c.at_vn AT TIME ZONE 'Asia/Ho_Chi_Minh', c.at_vn AT TIME ZONE 'Asia/Ho_Chi_Minh'
FROM seed_comment c
JOIN seed_tl t ON t.ord = c.ord
JOIN seed_u u  ON u.uname = c.author;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Lịch sử thay đổi (Burndown / CFD tra trạng thái theo TÊN)
-- ────────────────────────────────────────────────────────────────────────────
-- Mốc chuyển trạng thái của từng việc, theo thứ tự thời gian.
CREATE TEMP TABLE seed_ev ON COMMIT DROP AS
-- Bắt đầu làm: 2 ngày trước lần hoàn thành đầu (không sớm hơn ngày tạo); việc đang làm: 2 ngày trước H.
SELECT t.item_id, 'Cần làm'::text AS old_v, 'Đang thực hiện'::text AS new_v, COALESCE(t.asg_sub, o.sub) AS actor,
       pg_temp.at_vn(GREATEST(t.created_day,
           CASE WHEN t.cat = 'IN_PROGRESS' AND t.reopen_on IS NULL THEN LEAST(h.h - 2, COALESCE(t.due_day, h.h) - 1)
                ELSE COALESCE(t.first_done, t.done_on) - 2 END), '10:00') AS at
FROM seed_tl t, seed_owner o, seed_h h
WHERE t.cat <> 'TODO' OR t.reopen_on IS NOT NULL
UNION ALL
-- Hoàn thành (lần đầu nếu từng bị mở lại): trưởng dự án xác nhận.
SELECT t.item_id, 'Đang thực hiện', 'Hoàn thành', o.sub, pg_temp.at_vn(COALESCE(t.first_done, t.done_on), '15:00')
FROM seed_tl t, seed_owner o
WHERE t.cat = 'DONE' OR t.reopen_on IS NOT NULL
UNION ALL
-- Mở lại, rồi làm tiếp ngay trong ngày.
SELECT t.item_id, 'Hoàn thành', 'Cần làm', t.reopen_by_sub, pg_temp.at_vn(t.reopen_on, '09:30')
FROM seed_tl t WHERE t.reopen_on IS NOT NULL
UNION ALL
SELECT t.item_id, 'Cần làm', 'Đang thực hiện', t.asg_sub, pg_temp.at_vn(t.reopen_on, '13:30')
FROM seed_tl t WHERE t.reopen_on IS NOT NULL
UNION ALL
SELECT t.item_id, 'Đang thực hiện', 'Hoàn thành', o.sub, pg_temp.at_vn(t.done_on, '15:00')
FROM seed_tl t, seed_owner o WHERE t.reopen_on IS NOT NULL AND t.cat = 'DONE';

INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), e.item_id, 'STATUS', e.old_v, e.new_v, e.actor, e.at FROM seed_ev e;

-- Giao lại (BR-W02): ghi tên người cũ → người mới, do trưởng dự án thực hiện.
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), t.item_id, 'ASSIGNEE', fu.full_name, tu.full_name, o.sub, pg_temp.at_vn(r.on_date, '08:40')
FROM seed_reassign r
JOIN seed_tl t ON t.ord = r.ord
JOIN seed_u fu ON fu.uname = r.from_asg
JOIN seed_u tu ON tu.uname = t.asg,
     seed_owner o;

-- Việc chuyển từ giai đoạn đã đóng sang giai đoạn sau.
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), t.item_id, 'SPRINT', fs.sname, ts.sname, o.sub, pg_temp.at_vn(fs.s_end, '18:00')
FROM seed_moved m
JOIN seed_tl t ON t.ord = m.ord
JOIN seed_sprint fs ON fs.slot = m.from_slot
JOIN seed_sprint ts ON ts.slot = t.slot,
     seed_owner o;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 7 — Sổ ghi công (giống ContributionReportServiceImpl.handleWorkItemStatusTransition)
-- ────────────────────────────────────────────────────────────────────────────
-- Trễ hạn trừ 10%/ngày, tối đa 50%. Việc bị mở lại: COMPLETED → REOPENED (trừ đúng số điểm đã ghi)
-- → COMPLETED "Hoàn thành lại (...)" nếu đã làm xong lần nữa.
CREATE TEMP TABLE seed_ledger ON COMMIT DROP AS
WITH base AS (
    SELECT t.*, sp.sprint_id
    FROM seed_tl t LEFT JOIN seed_sprint sp ON sp.slot = t.slot
    WHERE t.asg_sub IS NOT NULL AND (t.cat = 'DONE' OR t.reopen_on IS NOT NULL)
), comp AS (
    -- lần hoàn thành đầu (hoặc duy nhất)
    SELECT b.item_id, b.sprint_id, b.asg_sub, COALESCE(b.first_done, b.done_on) AS d, b.due_day, b.pts,
           FALSE AS again
    FROM base b
    UNION ALL
    -- hoàn thành lại sau khi bị mở lại
    SELECT b.item_id, b.sprint_id, b.asg_sub, b.done_on, b.due_day, b.pts, TRUE
    FROM base b WHERE b.reopen_on IS NOT NULL AND b.cat = 'DONE'
), scored AS (
    SELECT c.*, GREATEST(0, c.d - c.due_day) AS late
    FROM comp c
)
SELECT item_id, sprint_id, asg_sub AS user_id,
       CASE WHEN late > 0 THEN round(COALESCE(pts, 0) * (100 - LEAST(50, late * 10)) / 100.0, 1)
            ELSE COALESCE(pts, 0) END AS points,
       'COMPLETED'::text AS entry_type,
       CASE WHEN again AND late > 0 THEN 'Hoàn thành lại (Trễ ' || late || ' ngày, -' || LEAST(50, late * 10) || '%)'
            WHEN again THEN 'Hoàn thành lại (Đúng hạn)'
            WHEN late > 0 THEN 'Trễ ' || late || ' ngày (-' || LEAST(50, late * 10) || '%)'
            ELSE 'Đúng hạn' END AS note,
       pg_temp.at_vn(d, '15:00') AS at
FROM scored;

INSERT INTO seed_ledger
SELECT l.item_id, l.sprint_id, l.user_id, -l.points, 'REOPENED', 'Bị mở lại', pg_temp.at_vn(t.reopen_on, '09:30')
FROM seed_ledger l
JOIN seed_tl t ON t.item_id = l.item_id
WHERE t.reopen_on IS NOT NULL AND l.note NOT LIKE 'Hoàn thành lại%';

INSERT INTO contribution_ledger_entries (id, project_id, sprint_id, work_item_id, user_id, points,
                                         entry_type, note, actor_id, created_at)
SELECT gen_random_uuid(), p.project_id, l.sprint_id, l.item_id, l.user_id, l.points,
       l.entry_type, l.note, COALESCE(t.reopen_by_sub, o.sub) , l.at
FROM seed_ledger l
JOIN seed_tl t ON t.item_id = l.item_id,
     seed_proj p, seed_owner o
WHERE l.entry_type = 'REOPENED'
UNION ALL
SELECT gen_random_uuid(), p.project_id, l.sprint_id, l.item_id, l.user_id, l.points,
       l.entry_type, l.note, o.sub, l.at
FROM seed_ledger l, seed_proj p, seed_owner o
WHERE l.entry_type = 'COMPLETED';

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 8 — Snapshot của giai đoạn đã hoàn thành
-- ────────────────────────────────────────────────────────────────────────────
-- 8a. Báo cáo giai đoạn: Tổng quan đọc total_items / completed_items, Vận tốc đọc snapshot_data.
CREATE TEMP TABLE seed_snap ON COMMIT DROP AS
SELECT s.sprint_id, s.slot, s.sname, s.goal, s.s_start, s.s_end,
       count(*) FILTER (WHERE t.slot = s.slot AND t.cat = 'DONE')                      AS done_items,
       COALESCE(sum(t.pts) FILTER (WHERE t.slot = s.slot AND t.cat = 'DONE'), 0)       AS done_pts,
       count(*) FILTER (WHERE m.from_slot = s.slot)                                    AS moved_items,
       COALESCE(sum(t.pts) FILTER (WHERE m.from_slot = s.slot), 0)                     AS moved_pts,
       COALESCE(jsonb_agg(jsonb_build_object(
                    'id', t.item_id, 'code', 'CHAT-' || q.seq, 'summary', t.summary,
                    'typeName', CASE t.kind WHEN 'B' THEN 'Bug' ELSE 'Task' END,
                    'statusName', 'Hoàn thành', 'statusCategory', 'DONE',
                    'storyPoints', t.pts, 'assigneeId', t.asg_sub) ORDER BY q.seq)
                FILTER (WHERE t.slot = s.slot AND t.cat = 'DONE'), '[]'::jsonb)          AS done_json,
       COALESCE(jsonb_agg(jsonb_build_object(
                    'id', t.item_id, 'code', 'CHAT-' || q.seq, 'summary', t.summary,
                    'typeName', 'Task', 'statusName', 'Đang thực hiện', 'statusCategory', 'IN_PROGRESS',
                    'storyPoints', t.pts, 'assigneeId', t.asg_sub) ORDER BY q.seq)
                FILTER (WHERE m.from_slot = s.slot), '[]'::jsonb)                       AS moved_json
FROM seed_sprint s
JOIN seed_tl t ON t.slot = s.slot OR t.ord IN (SELECT ord FROM seed_moved WHERE from_slot = s.slot)
JOIN seed_seq q ON q.item_id = t.item_id
LEFT JOIN seed_moved m ON m.ord = t.ord
WHERE s.state = 'CLOSED'
GROUP BY s.sprint_id, s.slot, s.sname, s.goal, s.s_start, s.s_end;

INSERT INTO sprint_report_snapshots (id, sprint_id, total_story_points, completed_story_points,
                                     incomplete_story_points, total_items, completed_items,
                                     snapshot_data, closed_by, closed_at)
SELECT gen_random_uuid(), sn.sprint_id,
       sn.done_pts + sn.moved_pts, sn.done_pts, sn.moved_pts,
       sn.done_items + sn.moved_items, sn.done_items,
       jsonb_build_object(
           'sprintId', sn.sprint_id, 'sprintName', sn.sname, 'goal', sn.goal,
           'startDate',     to_char(sn.s_start + time '09:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'endDate',       to_char(sn.s_end + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'completedDate', to_char(sn.s_end + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
           'closedAt',      to_char(sn.s_end + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS'),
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
       o.sub, pg_temp.at_vn(sn.s_end, '18:00')
FROM seed_snap sn
LEFT JOIN seed_sprint nxt ON nxt.slot = sn.slot + 1,
     seed_owner o;

-- 8b. Đóng băng đóng góp (giống freezeSprintContributionSnapshot): mọi thành viên, kể cả 0 điểm.
INSERT INTO sprint_contribution_snapshots (id, sprint_id, project_id, user_id, total_points,
                                           contribution_percentage, completed_tasks, discussion_count,
                                           bugs_reported, on_time_rate, reopened_count, frozen_at)
SELECT gen_random_uuid(), m.sprint_id, p.project_id, m.sub, m.pts,
       CASE WHEN m.sprint_total > 0 AND m.pts > 0 THEN round(m.pts * 100 / m.sprint_total, 1) ELSE 0 END,
       m.done_cnt, m.comments, m.bugs,
       CASE WHEN m.done_cnt > 0 THEN round(m.on_time * 100.0 / m.done_cnt, 1) ELSE 100 END,
       m.reopened, pg_temp.at_vn(m.s_end, '18:00')
FROM (
    SELECT s.sprint_id, s.s_end, u.sub,
           COALESCE((SELECT sum(l.points) FROM seed_ledger l WHERE l.sprint_id = s.sprint_id AND l.user_id = u.sub), 0) AS pts,
           (SELECT count(*) FROM seed_ledger l WHERE l.sprint_id = s.sprint_id AND l.user_id = u.sub AND l.entry_type = 'COMPLETED') AS done_cnt,
           (SELECT count(*) FROM seed_ledger l WHERE l.sprint_id = s.sprint_id AND l.user_id = u.sub AND l.entry_type = 'COMPLETED'
                                                 AND l.note LIKE '%Đúng hạn%') AS on_time,
           (SELECT count(*) FROM seed_ledger l WHERE l.sprint_id = s.sprint_id AND l.user_id = u.sub AND l.entry_type = 'REOPENED') AS reopened,
           (SELECT count(*) FROM seed_tl t WHERE t.slot = s.slot AND t.kind = 'B' AND COALESCE(t.rep_sub, (SELECT sub FROM seed_owner)) = u.sub) AS bugs,
           (SELECT count(*) FROM seed_comment c JOIN seed_tl t ON t.ord = c.ord JOIN seed_u a ON a.uname = c.author
             WHERE t.slot = s.slot AND a.sub = u.sub) AS comments,
           COALESCE((SELECT sum(l.points) FROM seed_ledger l WHERE l.sprint_id = s.sprint_id), 0) AS sprint_total
    FROM seed_sprint s, seed_u u
    WHERE s.state = 'CLOSED'
) m, seed_proj p;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 9 — Dãy sinh mã công việc
-- ────────────────────────────────────────────────────────────────────────────
CREATE SEQUENCE IF NOT EXISTS work_item_seq_chat START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE;
SELECT setval('work_item_seq_chat', (SELECT max(seq) FROM seed_seq), true);

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh: tái tính năng lực / DPR giống MemberWorkloadAnalyzer (chỉ việc cấp 0)
-- ────────────────────────────────────────────────────────────────────────────
-- === Số việc từng người theo giai đoạn (cấp 0, có người làm) ===
SELECT u.username,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 1:%') AS gd1,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 2:%') AS gd2,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 3:%') AS gd3,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 4:%') AS gd4,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 5:%') AS gd5,
       count(*) FILTER (WHERE sp.name LIKE 'Giai đoạn 6:%') AS gd6,
       count(*) AS tong
FROM work_items wi
JOIN projects p ON p.id = wi.project_id AND p.key = 'CHAT'
JOIN work_item_types t ON t.id = wi.type_id AND t.hierarchy_level = 0
JOIN users u ON u.keycloak_id::uuid = wi.assignee_id
LEFT JOIN sprints sp ON sp.id = wi.sprint_id
GROUP BY u.username ORDER BY u.username;

-- === Nguy cơ từng việc đang mở (tái tính) ===
WITH h AS (
    SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS h,
           floor(((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - DATE '2026-12-06') / 7.0)::int * 7 AS d_shift
),
rows AS (
    SELECT wi.code, wi.summary, wi.assignee_id, wi.story_points AS sp, wi.due_date, s.category,
           wi.resolved_at, u.username
    FROM work_items wi
    JOIN projects p ON p.id = wi.project_id AND p.key = 'CHAT'
    JOIN work_item_types t ON t.id = wi.type_id AND t.hierarchy_level = 0
    JOIN statuses s ON s.id = wi.status_id
    LEFT JOIN users u ON u.keycloak_id::uuid = wi.assignee_id
    WHERE wi.deleted_at IS NULL
),
cap AS (
    SELECT r.assignee_id,
           count(*) FILTER (WHERE ok)                AS n,
           COALESCE(sum(r.sp) FILTER (WHERE ok), 0)  AS pts,
           (SELECT count(*) FROM generate_series(GREATEST(h.h - 42, DATE '2026-08-03' + h.d_shift), h.h - 1, interval '1 day') g(d)
             WHERE extract(isodow FROM g.d) < 6)     AS days
    FROM rows r, h,
         LATERAL (SELECT r.category = 'DONE' AND r.sp > 0 AND r.resolved_at IS NOT NULL
                     AND (r.resolved_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN GREATEST(h.h - 42, DATE '2026-08-03' + h.d_shift) AND h.h - 1 AS ok) x
    WHERE r.assignee_id IS NOT NULL
    GROUP BY r.assignee_id, h.h, h.d_shift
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
