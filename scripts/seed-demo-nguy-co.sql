-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: Nguy cơ chậm tiến độ theo thành viên
--             (tab Báo cáo → "Nguy cơ chậm tiến độ", GET /projects/{id}/progress/members)
-- ============================================================================
--
-- Ý ĐỒ
--   Thêm dự án Kanban "Ứng dụng đặt lịch phòng khám" (mã NCO) vào workspace
--   "Demo · Quản lý tiến độ". Mỗi thành viên được dựng để rơi vào một mức nguy cơ
--   khác nhau, đủ minh hoạ mọi trường hợp của đặc tả:
--
--   Thành viên  Năng lực (42 ngày)        Việc đang mở                               Mức        Minh hoạ
--   An          45 điểm / 30 ngày = 1,5    5đ quá hạn 3 ngày; 2đ hạn H+6; 5đ H+13      Quá hạn    Việc quá hạn vẫn cộng vào tải
--   Bình        30 / 30 = 1,0              8đ hạn H+1 (đã ghi giờ: còn 12/16h → 6đ);   Nguy cơ cao Một việc gấp nguy hiểm dù các
--                                          3đ H+20; 2đ H+27                                       việc khác an toàn (DPR ≥ 3)
--   Em          chỉ 1 việc xong → mặc định 5đ H+6 (DPR 1,0); 8đ H+13 (DPR 1,3)         Nguy cơ cao Áp lực tăng dần theo mốc;
--               1 điểm/ngày                                                                       chưa đủ lịch sử
--   Chi         60 / 30 = 2,0              5đ + 4đ hạn H+6 (DPR 0,9); 12đ H+20;        Cần theo dõi Việc chưa ước lượng
--                                          1 việc chưa ước lượng
--   Dũng        45 / 30 = 1,5              3đ H+6; 5đ H+20; 3đ chưa có hạn;            An toàn    Việc chưa có hạn chót;
--                                          1 việc "Sẽ không làm"                                  việc hủy không tính
--   Chủ (lead)  15 / 30 = 0,5              2đ hạn H+13                                 An toàn
--   Chưa giao   —                          3đ quá hạn 2 ngày; 5đ H+13                  —          Cảnh báo việc chưa giao
--
--   Thêm: 1 công việc con 8đ (giao cho Em) và 1 hạng mục lớn có điểm — cả hai KHÔNG
--   được cộng (chỉ tính công việc cấp 0). Một việc của An xong 50 ngày trước nằm
--   ngoài cửa sổ lịch sử nên không vào năng lực.
--
--   Hạn chót dùng H+6, H+13, H+20, H+27 (đúng 1–4 tuần tính cả hôm nay = 5/10/15/20
--   ngày làm việc) nên DPR gần như không đổi theo thứ trong tuần. Riêng mốc H+1
--   của Bình dao động (1–2 ngày làm việc) nhưng luôn là Nguy cơ cao. Ngày tháng
--   tương đối theo hôm nay (H, giờ Việt Nam): số liệu trôi dần, muốn trở lại trạng
--   thái chuẩn thì xoá rồi chạy lại.
--
-- ĐIỀU KIỆN
--   Đã chạy scripts/seed-demo-tien-do.sql (cần workspace demo-tien-do và các tài
--   khoản user1, user2, demo.chi, demo.dung, demo.em, demo.giang, :owner).
--
-- CHẠY (từ thư mục gốc repo)
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-nguy-co.sql
--   Đổi chủ:  ... -v owner=ten_dang_nhap_khac ...
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key = 'NCO';
--   DROP SEQUENCE IF EXISTS work_item_seq_nco;
-- ============================================================================

\if :{?owner}
\else
\set owner tien
\endif

BEGIN;

CREATE TEMP TABLE seed_h ON COMMIT DROP AS
SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS h;

CREATE FUNCTION pg_temp.at_vn(d date, t time) RETURNS timestamptz
LANGUAGE sql IMMUTABLE AS $$ SELECT (d + t) AT TIME ZONE 'Asia/Ho_Chi_Minh' $$;

CREATE TEMP TABLE seed_owner ON COMMIT DROP AS
SELECT u.id AS user_id, u.keycloak_id::uuid AS sub FROM users u WHERE u.username = :'owner';

CREATE TEMP TABLE seed_ws ON COMMIT DROP AS
SELECT id AS ws_id FROM workspaces WHERE slug = 'demo-tien-do';

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_owner) <> 1 THEN
        RAISE EXCEPTION 'Không tìm thấy tài khoản chủ trong bảng users (biến owner).';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM seed_ws) THEN
        RAISE EXCEPTION 'Chưa có workspace demo-tien-do — hãy chạy scripts/seed-demo-tien-do.sql trước.';
    END IF;
    IF (SELECT count(*) FROM users WHERE username IN ('user1','user2','demo.chi','demo.dung','demo.em','demo.giang')) <> 6 THEN
        RAISE EXCEPTION 'Thiếu tài khoản demo — hãy chạy scripts/seed-demo-tien-do.sql trước.';
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key = 'NCO') THEN
        RAISE EXCEPTION 'Dự án NCO đã tồn tại. Xem mục XOÁ ĐI LÀM LẠI ở đầu file.';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Người tham gia (dùng lại tài khoản của bộ demo tiến độ)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT 'lead' AS uname, o.sub, 'ADMINISTRATOR' AS proj_role FROM seed_owner o
UNION ALL
SELECT CASE u.username WHEN 'user1' THEN 'an' WHEN 'user2' THEN 'binh' ELSE substring(u.username from 6) END,
       u.keycloak_id::uuid,
       CASE u.username WHEN 'demo.giang' THEN 'VIEWER' ELSE 'MEMBER' END
FROM users u
WHERE u.username IN ('user1','user2','demo.chi','demo.dung','demo.em','demo.giang');

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Dự án và cấu hình mặc định (giống ProjectServiceImpl.createProject)
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_p ON COMMIT DROP AS
SELECT gen_random_uuid() AS project_id,
       gen_random_uuid() AS type_epic, gen_random_uuid() AS type_task, gen_random_uuid() AS type_sub,
       gen_random_uuid() AS st_todo,   gen_random_uuid() AS st_prog,   gen_random_uuid() AS st_done,
       gen_random_uuid() AS wf_id,     gen_random_uuid() AS scheme_id, gen_random_uuid() AS board_id,
       gen_random_uuid() AS col_todo,  gen_random_uuid() AS col_prog,  gen_random_uuid() AS col_done,
       gen_random_uuid() AS role_admin, gen_random_uuid() AS role_member, gen_random_uuid() AS role_viewer,
       'NCO'::text AS pkey, 'Ứng dụng đặt lịch phòng khám'::text AS pname, -60 AS s_off, 40 AS e_off;

INSERT INTO projects (id, workspace_id, name, key, description, lead_user_id, default_assignee_type,
                      project_type, is_template, start_date, end_date, progress_unit,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, p.pname, p.pkey,
       'Ứng dụng đặt lịch khám cho chuỗi phòng khám. Dùng để minh hoạ phân tích nguy cơ chậm tiến độ theo thành viên.',
       o.sub, 'PROJECT_LEADER', 'SOFTWARE_KANBAN', FALSE, h.h + p.s_off, h.h + p.e_off, 'STORY_POINTS',
       o.sub, pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_p p, seed_ws w, seed_owner o, seed_h h;

INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'Hạng mục lớn bao quát nhiều công việc (Epic)',
       'Zap', '#9333EA', 1, FALSE, TRUE, now() FROM seed_p p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'Công việc tiêu chuẩn (Standard task or action item)',
       'CheckSquare', '#3B82F6', 0, FALSE, TRUE, now() FROM seed_p p
UNION ALL
SELECT p.type_sub, p.project_id, 'Subtask', 'SUBTASK', 'Công việc con phụ thuộc (Sub-element of a parent task)',
       'GitCommit', '#06B6D4', -1, TRUE, TRUE, now() FROM seed_p p;

INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'To Do', 'TODO', 'Initial backlog state', '#64748B', now() FROM seed_p p
UNION ALL
SELECT p.st_prog, p.project_id, 'In Progress', 'IN_PROGRESS', 'Work actively ongoing', '#3B82F6', now() FROM seed_p p
UNION ALL
SELECT p.st_done, p.project_id, 'Done', 'DONE', 'Task completed', '#10B981', now() FROM seed_p p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Default Workflow',
       'Standard 3-state agile workflow for ' || p.pname, TRUE, now(), now()
FROM seed_p p;

INSERT INTO workflow_transitions (id, workflow_id, from_status_id, to_status_id, name)
SELECT gen_random_uuid(), p.wf_id, NULL,      p.st_todo, 'Create'        FROM seed_p p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_prog, 'Start Work'    FROM seed_p p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_done, 'Complete'      FROM seed_p p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_done, p.st_prog, 'Reopen'        FROM seed_p p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_prog, p.st_todo, 'Stop Progress' FROM seed_p p
UNION ALL SELECT gen_random_uuid(), p.wf_id, p.st_todo, p.st_done, 'Quick Done'    FROM seed_p p;

INSERT INTO workflow_schemes (id, project_id, name, description, created_at)
SELECT p.scheme_id, p.project_id, p.pname || ' Workflow Scheme',
       'Default scheme mapping all work item types to the default workflow', now()
FROM seed_p p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_p p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board', 'KANBAN', now(), now() FROM seed_p p;

INSERT INTO board_columns (id, board_id, name, column_order, min_wip_limit, max_wip_limit, created_at)
SELECT p.col_todo, p.board_id, 'TO DO',       0, NULL::int, NULL::int, now() FROM seed_p p
UNION ALL SELECT p.col_prog, p.board_id, 'IN PROGRESS', 1, NULL::int, 6, now() FROM seed_p p
UNION ALL SELECT p.col_done, p.board_id, 'DONE',        2, NULL::int, NULL::int, now() FROM seed_p p;

INSERT INTO board_column_statuses (column_id, status_id)
SELECT p.col_todo, p.st_todo FROM seed_p p
UNION ALL SELECT p.col_prog, p.st_prog FROM seed_p p
UNION ALL SELECT p.col_done, p.st_done FROM seed_p p;

INSERT INTO board_swimlanes (id, board_id, name, strategy, swimlane_order)
SELECT gen_random_uuid(), p.board_id, 'Theo Epic', 'BY_EPIC', 0 FROM seed_p p;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Vai trò và quyền
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO project_roles (id, project_id, name, description, created_at)
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Toàn quyền trong dự án',       now() FROM seed_p p
UNION ALL SELECT p.role_member, p.project_id, 'MEMBER', 'Thành viên thực thi công việc', now() FROM seed_p p
UNION ALL SELECT p.role_viewer, p.project_id, 'VIEWER', 'Chỉ xem và bình luận',          now() FROM seed_p p;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_admin, k
FROM seed_p p,
     unnest(ARRAY['PROJECT_ADMIN','PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_DELETE',
                  'ISSUE_TRANSITION','ISSUE_ASSIGN','SPRINT_MANAGE','RELEASE_MANAGE',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN','COMMENT_DELETE_ALL',
                  'ATTACHMENT_DELETE_OWN','ATTACHMENT_DELETE_ALL']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_member, k
FROM seed_p p,
     unnest(ARRAY['PROJECT_VIEW','ISSUE_CREATE','ISSUE_EDIT','ISSUE_TRANSITION','ISSUE_ASSIGN',
                  'COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN',
                  'ATTACHMENT_DELETE_OWN']) AS k;

INSERT INTO permission_scheme_entries (id, project_id, role_id, permission_key)
SELECT gen_random_uuid(), p.project_id, p.role_viewer, k
FROM seed_p p,
     unnest(ARRAY['PROJECT_VIEW','COMMENT_CREATE','COMMENT_EDIT_OWN','COMMENT_DELETE_OWN']) AS k;

INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE u.proj_role WHEN 'ADMINISTRATOR' THEN p.role_admin
                        WHEN 'VIEWER' THEN p.role_viewer
                        ELSE p.role_member END,
       pg_temp.at_vn(h.h + p.s_off, '08:00')
FROM seed_p p, seed_u u, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Hạng mục lớn và công việc
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_epic ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, e.*
FROM (VALUES
    (1, 'Đặt lịch khám',          20::numeric),   -- có điểm nhưng là cấp 1: không được tính
    (2, 'Hồ sơ bệnh nhân',        NULL::numeric),
    (3, 'Thông báo & Thanh toán', NULL::numeric)
) AS e(slot, summary, pts);

-- Cột: ord, parent_ord (≠ NULL → công việc con), epic, tiêu đề,
--      nhóm (TODO | IN_PROGRESS | DONE | CANCELED), ưu tiên, điểm (NULL = chưa ước lượng),
--      hạn (ngày so với H; NULL = chưa có hạn),
--      act (số ngày trước khi xong / bắt đầu làm), người làm (NULL = chưa giao),
--      est_h / rem_h / spent_h: giờ ước lượng ban đầu / còn lại / đã làm (NULL = không ghi giờ).
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.*
FROM (VALUES
    -- ── Lịch sử hoàn thành (cửa sổ năng lực: 42 ngày gần nhất = 30 ngày làm việc) ──
    -- An: 45 điểm → 1,5 điểm/ngày; một việc 50 ngày trước nằm ngoài cửa sổ
    ( 1, NULL::int, 1, 'Thiết kế CSDL lịch khám',                  'DONE', 'HIGH',    8::numeric, NULL::int, 40, 'an',   NULL::int, NULL::int, NULL::int),
    ( 2, NULL, 1, 'API danh sách bác sĩ theo chuyên khoa',         'DONE', 'MEDIUM',  5, NULL, 36, 'an',   NULL, NULL, NULL),
    ( 3, NULL, 1, 'API giữ chỗ khung giờ khám',                    'DONE', 'HIGH',    8, NULL, 30, 'an',   NULL, NULL, NULL),
    ( 4, NULL, 1, 'Chặn đặt trùng khung giờ',                      'DONE', 'HIGH',    5, NULL, 24, 'an',   NULL, NULL, NULL),
    ( 5, NULL, 2, 'API hồ sơ bệnh nhân',                           'DONE', 'MEDIUM',  8, NULL, 17, 'an',   NULL, NULL, NULL),
    ( 6, NULL, 2, 'Lưu lịch sử khám',                              'DONE', 'MEDIUM',  3, NULL, 10, 'an',   NULL, NULL, NULL),
    ( 7, NULL, 3, 'Tích hợp SMS nhắc lịch',                        'DONE', 'MEDIUM',  8, NULL,  4, 'an',   NULL, NULL, NULL),
    ( 8, NULL, 1, 'Khảo sát quy trình tiếp đón',                   'DONE', 'LOW',     8, NULL, 50, 'an',   NULL, NULL, NULL),
    -- Bình: 30 điểm → 1,0 điểm/ngày
    ( 9, NULL, 1, 'Màn hình chọn chuyên khoa',                     'DONE', 'MEDIUM',  5, NULL, 38, 'binh', NULL, NULL, NULL),
    (10, NULL, 1, 'Màn hình chọn ngày giờ khám',                   'DONE', 'HIGH',    8, NULL, 31, 'binh', NULL, NULL, NULL),
    (11, NULL, 2, 'Form thông tin bệnh nhân',                      'DONE', 'MEDIUM',  5, NULL, 22, 'binh', NULL, NULL, NULL),
    (12, NULL, 2, 'Kiểm tra số bảo hiểm y tế',                     'DONE', 'MEDIUM',  3, NULL, 15, 'binh', NULL, NULL, NULL),
    (13, NULL, 1, 'Trang xác nhận lịch hẹn',                       'DONE', 'MEDIUM',  5, NULL,  9, 'binh', NULL, NULL, NULL),
    (14, NULL, 1, 'Huỷ và đổi lịch hẹn',                           'DONE', 'MEDIUM',  4, NULL,  3, 'binh', NULL, NULL, NULL),
    -- Chi: 60 điểm → 2,0 điểm/ngày
    (15, NULL, 1, 'Thiết kế giao diện đặt lịch',                   'DONE', 'HIGH',    8, NULL, 41, 'chi',  NULL, NULL, NULL),
    (16, NULL, 2, 'Thiết kế giao diện hồ sơ',                      'DONE', 'MEDIUM',  8, NULL, 35, 'chi',  NULL, NULL, NULL),
    (17, NULL, 1, 'Bộ thành phần lịch (calendar)',                 'DONE', 'MEDIUM',  5, NULL, 29, 'chi',  NULL, NULL, NULL),
    (18, NULL, 1, 'Ứng dụng di động: luồng đặt lịch',              'DONE', 'HIGH',   13, NULL, 23, 'chi',  NULL, NULL, NULL),
    (19, NULL, 2, 'Ứng dụng di động: hồ sơ',                       'DONE', 'MEDIUM',  8, NULL, 16, 'chi',  NULL, NULL, NULL),
    (20, NULL, 3, 'Màn hình thông báo trong ứng dụng',             'DONE', 'MEDIUM',  5, NULL, 11, 'chi',  NULL, NULL, NULL),
    (21, NULL, 1, 'Tối ưu tốc độ tải trang đặt lịch',              'DONE', 'MEDIUM',  8, NULL,  6, 'chi',  NULL, NULL, NULL),
    (22, NULL, 2, 'Chế độ hiển thị chữ lớn cho người cao tuổi',    'DONE', 'LOW',     5, NULL,  2, 'chi',  NULL, NULL, NULL),
    -- Dũng: 45 điểm → 1,5 điểm/ngày
    (23, NULL, 3, 'Dựng hạ tầng triển khai',                       'DONE', 'HIGH',   13, NULL, 39, 'dung', NULL, NULL, NULL),
    (24, NULL, 3, 'Tích hợp cổng thanh toán',                      'DONE', 'HIGH',    8, NULL, 32, 'dung', NULL, NULL, NULL),
    (25, NULL, 3, 'Hoàn tiền khi huỷ lịch',                        'DONE', 'MEDIUM',  8, NULL, 25, 'dung', NULL, NULL, NULL),
    (26, NULL, 3, 'Đối soát giao dịch hằng ngày',                  'DONE', 'MEDIUM',  5, NULL, 18, 'dung', NULL, NULL, NULL),
    (27, NULL, 3, 'Giám sát và cảnh báo hệ thống',                 'DONE', 'MEDIUM',  8, NULL, 12, 'dung', NULL, NULL, NULL),
    (28, NULL, 3, 'Sao lưu dữ liệu tự động',                       'DONE', 'LOW',     3, NULL,  5, 'dung', NULL, NULL, NULL),
    -- Chủ dự án: 15 điểm → 0,5 điểm/ngày
    (29, NULL, 1, 'Chốt phạm vi phiên bản 1',                      'DONE', 'HIGH',    5, NULL, 37, 'lead', NULL, NULL, NULL),
    (30, NULL, 2, 'Duyệt quy định bảo mật dữ liệu y tế',           'DONE', 'HIGH',    5, NULL, 20, 'lead', NULL, NULL, NULL),
    (31, NULL, 3, 'Làm việc với đối tác thanh toán',               'DONE', 'MEDIUM',  5, NULL,  8, 'lead', NULL, NULL, NULL),
    -- Em: thành viên mới, mới xong 1 việc → chưa đủ lịch sử, dùng năng lực mặc định
    (32, NULL, 2, 'Viết tài liệu hướng dẫn sử dụng',               'DONE', 'LOW',     3, NULL,  2, 'em',   NULL, NULL, NULL),

    -- ── Việc đang mở ──
    -- An → QUÁ HẠN: 5đ trễ 3 ngày (vẫn cộng vào tải), DPR hôm nay ≈ 3,3
    (40, NULL, 1, 'Đồng bộ lịch bác sĩ từ hệ thống HIS',           'IN_PROGRESS', 'HIGHEST', 5, -3,  6, 'an',   NULL, NULL, NULL),
    (41, NULL, 2, 'Xuất hồ sơ bệnh nhân ra PDF',                   'TODO',        'MEDIUM',  2,  6, NULL, 'an', NULL, NULL, NULL),
    (42, NULL, 1, 'Đặt lịch khám định kỳ',                         'TODO',        'MEDIUM',  5, 13, NULL, 'an', NULL, NULL, NULL),
    -- Bình → NGUY CƠ CAO: một việc gấp (8đ, đã làm 4/16 giờ → còn 6đ) hạn ngày mai
    (43, NULL, 1, 'Đặt lịch cho người thân',                       'IN_PROGRESS', 'HIGH',    8,  1,  3, 'binh', 16, 12, 4),
    (44, NULL, 2, 'Tải lên ảnh giấy tờ tuỳ thân',                  'TODO',        'MEDIUM',  3, 20, NULL, 'binh', NULL, NULL, NULL),
    (45, NULL, 1, 'Đánh giá bác sĩ sau khám',                      'TODO',        'LOW',     2, 27, NULL, 'binh', NULL, NULL, NULL),
    (46,   43, 1, 'Màn hình chọn người thân',                      'TODO',        'HIGH',    8,  1, NULL, 'em',   NULL, NULL, NULL),  -- công việc con: không tính
    -- Em → NGUY CƠ CAO dồn dần: mốc H+6 DPR 1,0 (cần theo dõi), mốc H+13 DPR 1,3
    (47, NULL, 3, 'Gửi email xác nhận lịch hẹn',                   'IN_PROGRESS', 'MEDIUM',  5,  6,  2, 'em',   NULL, NULL, NULL),
    (48, NULL, 3, 'Thanh toán bằng ví điện tử',                    'TODO',        'HIGH',    8, 13, NULL, 'em',   NULL, NULL, NULL),
    -- Chi → CẦN THEO DÕI: 9đ trong 5 ngày làm việc với năng lực 2 điểm/ngày (DPR 0,9)
    (49, NULL, 1, 'Ứng dụng di động: huỷ / đổi lịch',              'IN_PROGRESS', 'HIGH',    5,  6,  4, 'chi',  NULL, NULL, NULL),
    (50, NULL, 2, 'Ứng dụng di động: kết quả xét nghiệm',          'TODO',        'MEDIUM',  4,  6, NULL, 'chi',  NULL, NULL, NULL),
    (51, NULL, 1, 'Giao diện trang quản trị phòng khám',           'TODO',        'MEDIUM', 12, 20, NULL, 'chi',  NULL, NULL, NULL),
    (52, NULL, 3, 'Thiết kế mẫu hoá đơn điện tử',                  'TODO',        'LOW',  NULL, 13, NULL, 'chi',  NULL, NULL, NULL),  -- chưa ước lượng
    -- Dũng → AN TOÀN: tải nhẹ; 1 việc chưa có hạn; 1 việc "Sẽ không làm"
    (53, NULL, 3, 'Ghi nhật ký truy cập hồ sơ',                    'IN_PROGRESS', 'MEDIUM',  3,  6,  1, 'dung', NULL, NULL, NULL),
    (54, NULL, 3, 'Kiểm thử tải 1.000 lượt đặt / phút',            'TODO',        'MEDIUM',  5, 20, NULL, 'dung', NULL, NULL, NULL),
    (55, NULL, 3, 'Nâng cấp phiên bản cơ sở dữ liệu',              'TODO',        'LOW',     3, NULL, NULL, 'dung', NULL, NULL, NULL), -- chưa có hạn
    (56, NULL, 3, 'Tích hợp thanh toán trả góp',                   'CANCELED',    'LOW',    13, 10,  7, 'dung', NULL, NULL, NULL),  -- đã hủy: không tính
    -- Chủ dự án → AN TOÀN
    (57, NULL, 2, 'Nghiệm thu với phòng khám thí điểm',            'TODO',        'HIGH',    2, 13, NULL, 'lead', NULL, NULL, NULL),
    -- Chưa giao cho ai
    (58, NULL, 3, 'Cấu hình tên miền và chứng chỉ SSL',            'TODO',        'HIGH',    3, -2, NULL, NULL,  NULL, NULL, NULL),
    (59, NULL, 2, 'Nhập dữ liệu bác sĩ ban đầu',                   'TODO',        'MEDIUM',  5, 13, NULL, NULL,  NULL, NULL, NULL)
) AS i(ord, parent_ord, epic_slot, summary, cat, prio, pts, due_off, act_off, asg, est_h, rem_h, spent_h);

CREATE TEMP TABLE seed_seq ON COMMIT DROP AS
SELECT item_id, seq, '0|' || lpad((seq * 100)::text, 6, '0') || ':' AS rank
FROM (
    SELECT item_id, row_number() OVER (ORDER BY kind, ord) AS seq
    FROM (SELECT item_id, 0 AS kind, slot AS ord FROM seed_epic
          UNION ALL SELECT item_id, 1, ord FROM seed_item) z
) y;

INSERT INTO work_items (id, project_id, type_id, status_id, code, summary, priority,
                        reporter_id, assignee_id, story_points, rank, version, due_date, created_at, updated_at)
SELECT e.item_id, p.project_id, p.type_epic, p.st_todo, p.pkey || '-' || q.seq, e.summary, 'MEDIUM',
       o.sub, o.sub, e.pts, q.rank, 0, h.h + p.e_off,
       pg_temp.at_vn(h.h + p.s_off, '08:00'), now()
FROM seed_epic e JOIN seed_seq q ON q.item_id = e.item_id, seed_p p, seed_owner o, seed_h h;

-- Việc đã xong: tạo 5 ngày trước khi xong (tối đa từ ngày bắt đầu dự án).
-- Việc mở: tạo từ 14 ngày trước, Em là thành viên mới nên việc của Em tạo 10 ngày trước.
INSERT INTO work_items (id, project_id, type_id, status_id, parent_id, code, summary,
                        priority, resolution, reporter_id, assignee_id, story_points,
                        original_estimate_seconds, remaining_estimate_seconds, time_spent_seconds,
                        rank, version, due_date, resolved_at, created_at, updated_at)
SELECT i.item_id, p.project_id,
       CASE WHEN i.parent_ord IS NULL THEN p.type_task ELSE p.type_sub END,
       CASE i.cat WHEN 'TODO' THEN p.st_todo WHEN 'IN_PROGRESS' THEN p.st_prog ELSE p.st_done END,
       COALESCE(par.item_id, ep.item_id),
       p.pkey || '-' || q.seq, i.summary, i.prio,
       CASE i.cat WHEN 'DONE' THEN 'DONE' WHEN 'CANCELED' THEN 'WONT_DO' END,
       o.sub, asg.sub, i.pts,
       COALESCE(i.est_h, 0) * 3600, COALESCE(i.rem_h, 0) * 3600, COALESCE(i.spent_h, 0) * 3600,
       q.rank,
       CASE i.cat WHEN 'TODO' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,
       h.h + i.due_off,
       CASE WHEN i.cat IN ('DONE','CANCELED') THEN pg_temp.at_vn(h.h - i.act_off, '15:00') END,
       pg_temp.at_vn(CASE
           WHEN i.cat IN ('DONE','CANCELED') THEN GREATEST(h.h + p.s_off, h.h - i.act_off - 5)
           WHEN i.asg = 'em' THEN h.h - 10
           ELSE h.h - 14 END, '08:30'),
       now()
FROM seed_item i
JOIN seed_seq q ON q.item_id = i.item_id
LEFT JOIN seed_item par ON par.ord = i.parent_ord
LEFT JOIN seed_epic ep  ON ep.slot = i.epic_slot AND i.parent_ord IS NULL
LEFT JOIN seed_u   asg  ON asg.uname = i.asg,
     seed_p p, seed_owner o, seed_h h;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 5 — Lịch sử chuyển trạng thái (cho biểu đồ luồng và nhật ký)
-- ────────────────────────────────────────────────────────────────────────────
INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), i.item_id, 'STATUS', 'To Do', 'In Progress', COALESCE(asg.sub, o.sub),
       pg_temp.at_vn(h.h - i.act_off - CASE WHEN i.cat = 'IN_PROGRESS' THEN 0 ELSE 2 END, '10:00')
FROM seed_item i LEFT JOIN seed_u asg ON asg.uname = i.asg, seed_owner o, seed_h h
WHERE i.cat <> 'TODO';

INSERT INTO work_item_changelogs (id, work_item_id, field_name, old_value, new_value, changed_by, changed_at)
SELECT gen_random_uuid(), i.item_id, 'STATUS', 'In Progress', 'Done', COALESCE(asg.sub, o.sub),
       pg_temp.at_vn(h.h - i.act_off, '15:00')
FROM seed_item i LEFT JOIN seed_u asg ON asg.uname = i.asg, seed_owner o, seed_h h
WHERE i.cat IN ('DONE','CANCELED');

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Dãy sinh mã công việc (tránh trùng mã khi tạo việc từ giao diện)
-- ────────────────────────────────────────────────────────────────────────────
CREATE SEQUENCE IF NOT EXISTS work_item_seq_nco START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE;
SELECT setval('work_item_seq_nco', (SELECT max(seq) FROM seed_seq), true);

COMMIT;

-- ────────────────────────────────────────────────────────────────────────────
-- Kiểm tra nhanh: tải còn lại theo thành viên (công việc cấp 0, chưa xong, chưa hủy)
-- ────────────────────────────────────────────────────────────────────────────
\echo ''
\echo '=== NCO: tải còn lại theo thành viên ==='
SELECT COALESCE(u.username, '(chưa giao)') AS thanh_vien,
       count(*) FILTER (WHERE s.category <> 'DONE')                                   AS viec_mo,
       COALESCE(sum(wi.story_points) FILTER (WHERE s.category <> 'DONE'), 0)          AS diem_mo,
       count(*) FILTER (WHERE s.category <> 'DONE'
                          AND wi.due_date < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS qua_han,
       COALESCE(sum(wi.story_points) FILTER (WHERE s.category = 'DONE'
                          AND wi.resolved_at >= now() - interval '42 days'), 0)        AS diem_xong_42_ngay
FROM work_items wi
JOIN projects p ON p.id = wi.project_id AND p.key = 'NCO'
JOIN work_item_types t ON t.id = wi.type_id AND t.hierarchy_level = 0
JOIN statuses s ON s.id = wi.status_id
LEFT JOIN users u ON u.keycloak_id = wi.assignee_id::text
WHERE wi.deleted_at IS NULL AND COALESCE(wi.resolution, '') <> 'WONT_DO'
GROUP BY u.username
ORDER BY 1;
