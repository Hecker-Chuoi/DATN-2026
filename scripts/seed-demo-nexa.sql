-- ============================================================================
-- DATN-2026 — Bộ dữ liệu demo: quản lý công ty phần mềm kiêm founder startup
-- ============================================================================
--
-- BỐI CẢNH
--   user3 — Lê Quốc Đạt — ban ngày là Trưởng phòng Kỹ thuật tại Nexa Software,
--   ngoài giờ tự lập startup riêng tên "Mầm" và rủ theo vài đồng nghiệp từ cả
--   hai mảng của công ty. Cùng một tài khoản, hai tư cách khác hẳn nhau:
--   QUẢN LÝ (ADMIN) ở workspace công ty, CHỦ SỞ HỮU (OWNER) ở startup.
--
-- CƠ CẤU
--   Nexa Platform  (chủ: user1 — CEO)            14 thành viên
--     ├── Sản phẩm   (trưởng nhóm user2)  → NPSP  Lộ trình sản phẩm      Kanban
--     ├── Lập trình  (trưởng nhóm user3)  → NPLT  Lõi nền tảng SaaS      Scrum
--     ├── Kiểm thử   (trưởng nhóm user10) → NPKT  Chất lượng & Hồi quy   Kanban
--     └── Hạ tầng    (trưởng nhóm user8)  → NPHT  Hạ tầng & Vận hành     Kanban
--
--   Nexa Delivery  (chủ: user1 — CEO)            10 thành viên
--     ├── Sản phẩm   (trưởng nhóm user2)  → NDSP  Khảo sát & Đặc tả      Kanban
--     ├── Lập trình  (trưởng nhóm user13) → NDLT  Triển khai khách hàng  Scrum
--     ├── Kiểm thử   (trưởng nhóm user16) → NDKT  Nghiệm thu & Bàn giao  Kanban
--     └── Hạ tầng    (trưởng nhóm user15) → NDHT  Vận hành sau bàn giao  Kanban
--
--   Mầm            (chủ: user3 — startup riêng)   6 thành viên
--     ├── Sản phẩm   (trưởng nhóm user4)  → MAMSP Định hình sản phẩm     Kanban
--     ├── Lập trình  (trưởng nhóm user3)  → MAMLT Bản thử nghiệm (MVP)   Scrum
--     ├── Kiểm thử   (trưởng nhóm user14) → MAMKT Kiểm thử & Phản hồi    Kanban
--     └── Hạ tầng    (trưởng nhóm user15) → MAMHT Hạ tầng tối giản       Kanban
--
-- NHỮNG TÌNH HUỐNG BỘ DỮ LIỆU NÀY DỰNG RA
--   · user3  : ADMIN ở Nexa Platform ↔ OWNER ở Mầm — chuyển workspace là đổi quyền.
--   · user4  : thành viên thường nhóm Lập trình ở công ty ↔ TRƯỞNG NHÓM Sản phẩm ở Mầm.
--   · user5, user14, user15 : ăn lương công ty, làm thêm cho startup của Đạt.
--   · user19 : chỉ xem ở CẢ BA workspace.  user20 : chỉ xem HAI mảng công ty, không thấy Mầm.
--   · Mỗi workspace có đúng HAI người kiêm hai nhóm cùng lúc:
--       Nexa Platform  user4 (Lập trình + Hạ tầng) · user6 (Kiểm thử + Sản phẩm)
--       Nexa Delivery  user14 (Lập trình + Kiểm thử) · user15 (Lập trình + Hạ tầng)
--       Mầm            user5 (Sản phẩm + Lập trình) · user14 (Kiểm thử + Hạ tầng)
--
-- ----------------------------------------------------------------------------
-- ĐIỀU KIỆN TRƯỚC KHI CHẠY
-- ----------------------------------------------------------------------------
--   1. Flyway work-service đã chạy xong (V1 → V7).
--   2. Hai mươi tài khoản user1…user20 đã có trong bảng `users`.
--      Chạy trước để tạo cả trong Keycloak (đăng nhập được, mật khẩu 123456):
--          node scripts/create-nexa-users.mjs
--      Bỏ qua bước đó cũng được — script này tự tạo dòng `users` với keycloak_id
--      ngẫu nhiên. Dữ liệu hiển thị đúng nhưng KHÔNG đăng nhập được.
--   3. Chưa có workspace slug nexa-platform / nexa-delivery / mam-startup,
--      chưa có dự án NPSP…MAMHT.
--
-- CHẠY
--   docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 < scripts/seed-demo-nexa.sql
--
-- XOÁ ĐI LÀM LẠI
--   DELETE FROM projects WHERE key IN ('NPSP','NPLT','NPKT','NPHT',
--                                      'NDSP','NDLT','NDKT','NDHT',
--                                      'MAMSP','MAMLT','MAMKT','MAMHT');
--   DELETE FROM teams WHERE workspace_id IN
--       (SELECT id FROM workspaces WHERE slug IN ('nexa-platform','nexa-delivery','mam-startup'));
--   DELETE FROM workspaces WHERE slug IN ('nexa-platform','nexa-delivery','mam-startup');
--   (Khoá ngoại CASCADE kéo theo toàn bộ Sprint, công việc, vai trò, lịch sử.)
--   Hai mươi tài khoản giữ nguyên, chạy lại script này là dựng lại được.
--
-- Toàn bộ nằm trong một giao dịch: sai ở đâu là quay lui hết.
-- ============================================================================

BEGIN;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 1 — Hai mươi tài khoản
-- ────────────────────────────────────────────────────────────────────────────
-- Tạo dòng `users` còn thiếu. Nếu đã chạy create-nexa-users.mjs thì tất cả đã có
-- sẵn kèm keycloak_id thật, bước này không làm gì.
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
SELECT gen_random_uuid(), gen_random_uuid()::text, 'user' || t.n, 'user' || t.n || '@datn.local',
       t.first_name, t.last_name, 'ACTIVE', now() - interval '120 days', now()
FROM (VALUES
    ('1',  'Hùng',  'Nguyễn Văn'), ('2',  'Khoa',  'Trần Minh'),
    ('3',  'Đạt',   'Lê Quốc'),    ('4',  'Dũng',  'Phạm Tiến'),
    ('5',  'Giang', 'Vũ Thị'),     ('6',  'Phúc',  'Đỗ Quang'),
    ('7',  'Nghĩa', 'Cao Trọng'),  ('8',  'Tuấn',  'Hoàng Minh'),
    ('9',  'Lan',   'Nguyễn Thị'), ('10', 'Nam',   'Trần Hoài'),
    ('11', 'Trang', 'Lý Thu'),     ('12', 'Khánh', 'Võ Đình'),
    ('13', 'Lộc',   'Phạm Văn'),   ('14', 'Yến',   'Ngô Hải'),
    ('15', 'Sơn',   'Đinh Công'),  ('16', 'Châu',  'Trịnh Bảo'),
    ('17', 'Thư',   'Mai Anh'),    ('18', 'Tín',   'Dương Hữu'),
    ('19', 'Hà',    'Hoàng Thu'),  ('20', 'Bảo',   'Lưu Gia')
) AS t(n, first_name, last_name)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.username = 'user' || t.n);

-- Hai loại ID, KHÔNG được lẫn (bẫy lớn nhất của hệ thống):
--   user_id = users.id          → workspaces, workspace_members
--   sub     = users.keycloak_id → MỌI bảng của work-service
-- Trong file này khoá ngắn 'uname' là phần số của username: 'user7' → '7'.
CREATE TEMP TABLE seed_u ON COMMIT DROP AS
SELECT substring(u.username from 5) AS uname, u.id AS user_id, u.keycloak_id::uuid AS sub
FROM users u
WHERE u.username IN ('user1','user2','user3','user4','user5','user6','user7','user8','user9','user10',
                     'user11','user12','user13','user14','user15','user16','user17','user18','user19','user20');

DO $$
BEGIN
    IF (SELECT count(*) FROM seed_u) <> 20 THEN
        RAISE EXCEPTION 'Thiếu tài khoản demo: chỉ tìm thấy % / 20 trong bảng users.',
            (SELECT count(*) FROM seed_u);
    END IF;
    IF EXISTS (SELECT 1 FROM projects WHERE key IN ('NPSP','NPLT','NPKT','NPHT',
                                                    'NDSP','NDLT','NDKT','NDHT',
                                                    'MAMSP','MAMLT','MAMKT','MAMHT')) THEN
        RAISE EXCEPTION 'Đã có dự án demo. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
    IF EXISTS (SELECT 1 FROM workspaces WHERE slug IN ('nexa-platform','nexa-delivery','mam-startup')) THEN
        RAISE EXCEPTION 'Đã có workspace demo. Xoá trước (xem phần XOÁ ĐI LÀM LẠI ở đầu file).';
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 2 — Ba workspace
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_ws ON COMMIT DROP AS
SELECT gen_random_uuid() AS ws_id, w.*
FROM (VALUES
    ('NP',  'Nexa Platform', 'nexa-platform', '1', 'Sản phẩm SaaS chủ lực của Nexa Software.'),
    ('ND',  'Nexa Delivery', 'nexa-delivery', '1', 'Mảng dự án triển khai theo hợp đồng khách hàng.'),
    ('MAM', 'Mầm',           'mam-startup',   '3', 'Startup riêng của Lê Quốc Đạt, làm ngoài giờ.')
) AS w(wkey, wname, slug, owner_uname, descr);

INSERT INTO workspaces (id, name, slug, description, created_by, created_at, updated_at)
SELECT w.ws_id, w.wname, w.slug, w.descr, u.user_id,
       CASE w.wkey WHEN 'MAM' THEN now() - interval '60 days' ELSE now() - interval '110 days' END,
       now()
FROM seed_ws w JOIN seed_u u ON u.uname = w.owner_uname;

-- Thành viên workspace. Thang bậc OWNER > ADMIN > MEMBER > GUEST.
-- 19 và 20 là GUEST: xem được nhưng không tạo được nhóm hay dự án.
CREATE TEMP TABLE seed_wsm ON COMMIT DROP AS
SELECT * FROM (VALUES
    -- Nexa Platform — 14 người
    ('NP',  '1',  'OWNER'),  ('NP',  '2',  'ADMIN'),  ('NP',  '3',  'ADMIN'),
    ('NP',  '4',  'MEMBER'), ('NP',  '5',  'MEMBER'), ('NP',  '6',  'MEMBER'),
    ('NP',  '7',  'MEMBER'), ('NP',  '8',  'MEMBER'), ('NP',  '9',  'MEMBER'),
    ('NP',  '10', 'MEMBER'), ('NP',  '11', 'MEMBER'), ('NP',  '12', 'MEMBER'),
    ('NP',  '19', 'GUEST'),  ('NP',  '20', 'GUEST'),

    -- Nexa Delivery — 10 người
    ('ND',  '1',  'OWNER'),  ('ND',  '2',  'ADMIN'),  ('ND',  '13', 'ADMIN'),
    ('ND',  '14', 'MEMBER'), ('ND',  '15', 'MEMBER'), ('ND',  '16', 'MEMBER'),
    ('ND',  '17', 'MEMBER'), ('ND',  '18', 'MEMBER'),
    ('ND',  '19', 'GUEST'),  ('ND',  '20', 'GUEST'),

    -- Mầm — 6 người, rút từ CẢ HAI mảng của công ty
    ('MAM', '3',  'OWNER'),
    ('MAM', '4',  'MEMBER'), ('MAM', '5',  'MEMBER'),
    ('MAM', '14', 'MEMBER'), ('MAM', '15', 'MEMBER'),
    ('MAM', '19', 'GUEST')
) AS m(wkey, uname, role);

INSERT INTO workspace_members (id, workspace_id, user_id, role, invited_by, joined_at)
SELECT gen_random_uuid(), w.ws_id, u.user_id, m.role,
       CASE WHEN m.role = 'OWNER' THEN NULL ELSE owner.user_id END,
       CASE w.wkey WHEN 'MAM' THEN now() - interval '58 days' ELSE now() - interval '105 days' END
FROM seed_wsm m
JOIN seed_ws w ON w.wkey = m.wkey
JOIN seed_u  u ON u.uname = m.uname
JOIN seed_u  owner ON owner.uname = w.owner_uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 3 — Mười hai nhóm
-- ────────────────────────────────────────────────────────────────────────────
CREATE TEMP TABLE seed_team ON COMMIT DROP AS
SELECT gen_random_uuid() AS team_id, t.*
FROM (VALUES
    ('NP_SP',  'NP',  'Sản phẩm',  '2',  'Nghiên cứu người dùng, lộ trình và đặc tả tính năng.'),
    ('NP_LT',  'NP',  'Lập trình', '3',  'Đội phát triển lõi nền tảng SaaS.'),
    ('NP_KT',  'NP',  'Kiểm thử',  '10', 'Bảo đảm chất lượng và kiểm thử hồi quy.'),
    ('NP_HT',  'NP',  'Hạ tầng',   '8',  'CI/CD, giám sát và vận hành hệ thống.'),

    ('ND_SP',  'ND',  'Sản phẩm',  '2',  'Khảo sát nghiệp vụ và đặc tả cho khách hàng.'),
    ('ND_LT',  'ND',  'Lập trình', '13', 'Đội triển khai và tuỳ biến theo hợp đồng.'),
    ('ND_KT',  'ND',  'Kiểm thử',  '16', 'Kiểm thử nghiệm thu và bàn giao.'),
    ('ND_HT',  'ND',  'Hạ tầng',   '15', 'Dựng và vận hành môi trường phía khách hàng.'),

    ('MAM_SP', 'MAM', 'Sản phẩm',  '4',  'Tìm bài toán và định hình sản phẩm.'),
    ('MAM_LT', 'MAM', 'Lập trình', '3',  'Xây bản thử nghiệm.'),
    ('MAM_KT', 'MAM', 'Kiểm thử',  '14', 'Kiểm thử bản thử và thu phản hồi.'),
    ('MAM_HT', 'MAM', 'Hạ tầng',   '15', 'Hạ tầng tối giản, tối ưu chi phí.')
) AS t(tkey, wkey, tname, owner_uname, descr);

INSERT INTO teams (id, workspace_id, name, description, owner_id, created_at, updated_at)
SELECT t.team_id, w.ws_id, t.tname, t.descr, u.sub,
       CASE w.wkey WHEN 'MAM' THEN now() - interval '55 days' ELSE now() - interval '100 days' END,
       now()
FROM seed_team t
JOIN seed_ws w ON w.wkey = t.wkey
JOIN seed_u  u ON u.uname = t.owner_uname;

-- Vai trò nhóm quyết định vai trò trong MỌI dự án của nhóm đó
-- (LEADER → ADMINISTRATOR, VIEWER → VIEWER, còn lại → MEMBER).
--
-- Chủ sở hữu và quản lý workspace KHÔNG nằm trong mọi nhóm — họ nhận quyền dự án
-- qua khối seed_pa ở BƯỚC 5. Đó là cách trung thực với mô hình: workspace OWNER
-- không tự động thấy dự án bên trong.
CREATE TEMP TABLE seed_tm ON COMMIT DROP AS
SELECT * FROM (VALUES
    -- ═══ Nexa Platform ═══ kiêm hai nhóm: user4 (LT+HT), user6 (KT+SP)
    ('NP_SP',  '2',  'LEADER'), ('NP_SP',  '6',  'MEMBER'), ('NP_SP',  '11', 'MEMBER'),
    ('NP_SP',  '12', 'MEMBER'), ('NP_SP',  '19', 'VIEWER'), ('NP_SP',  '20', 'VIEWER'),

    ('NP_LT',  '3',  'LEADER'), ('NP_LT',  '4',  'MEMBER'), ('NP_LT',  '5',  'MEMBER'),
    ('NP_LT',  '19', 'VIEWER'), ('NP_LT',  '20', 'VIEWER'),

    ('NP_KT',  '10', 'LEADER'), ('NP_KT',  '6',  'MEMBER'), ('NP_KT',  '7',  'MEMBER'),
    ('NP_KT',  '19', 'VIEWER'), ('NP_KT',  '20', 'VIEWER'),

    ('NP_HT',  '8',  'LEADER'), ('NP_HT',  '9',  'MEMBER'), ('NP_HT',  '4',  'MEMBER'),
    ('NP_HT',  '19', 'VIEWER'), ('NP_HT',  '20', 'VIEWER'),

    -- ═══ Nexa Delivery ═══ kiêm hai nhóm: user14 (LT+KT), user15 (LT+HT)
    ('ND_SP',  '2',  'LEADER'), ('ND_SP',  '17', 'MEMBER'),
    ('ND_SP',  '19', 'VIEWER'), ('ND_SP',  '20', 'VIEWER'),

    ('ND_LT',  '13', 'LEADER'), ('ND_LT',  '14', 'MEMBER'), ('ND_LT',  '15', 'MEMBER'),
    ('ND_LT',  '19', 'VIEWER'), ('ND_LT',  '20', 'VIEWER'),

    ('ND_KT',  '16', 'LEADER'), ('ND_KT',  '14', 'MEMBER'),
    ('ND_KT',  '19', 'VIEWER'), ('ND_KT',  '20', 'VIEWER'),

    ('ND_HT',  '15', 'LEADER'), ('ND_HT',  '18', 'MEMBER'),
    ('ND_HT',  '19', 'VIEWER'), ('ND_HT',  '20', 'VIEWER'),

    -- ═══ Mầm ═══ kiêm hai nhóm: user5 (SP+LT), user14 (KT+HT)
    ('MAM_SP', '4',  'LEADER'), ('MAM_SP', '5',  'MEMBER'), ('MAM_SP', '19', 'VIEWER'),
    ('MAM_LT', '3',  'LEADER'), ('MAM_LT', '5',  'MEMBER'), ('MAM_LT', '19', 'VIEWER'),
    ('MAM_KT', '14', 'LEADER'), ('MAM_KT', '19', 'VIEWER'),
    ('MAM_HT', '15', 'LEADER'), ('MAM_HT', '14', 'MEMBER'), ('MAM_HT', '19', 'VIEWER')
) AS m(tkey, uname, role);

INSERT INTO team_members (id, team_id, user_id, role, joined_at)
SELECT gen_random_uuid(), t.team_id, u.sub, m.role,
       CASE WHEN t.tkey LIKE 'MAM%' THEN now() - interval '55 days' ELSE now() - interval '100 days' END
FROM seed_tm m
JOIN seed_team t ON t.tkey = m.tkey
JOIN seed_u    u ON u.uname = m.uname;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 4 — Mười hai dự án và hệ sinh thái đi kèm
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
    ('NPSP',  'NP_SP',  'Lộ trình sản phẩm',        'SOFTWARE_KANBAN', '2',  'Nghiên cứu người dùng và đặc tả tính năng cho nền tảng.'),
    ('NPLT',  'NP_LT',  'Lõi nền tảng SaaS',        'SOFTWARE_SCRUM',  '3',  'Tách monolith và dựng nền tảng báo cáo.'),
    ('NPKT',  'NP_KT',  'Chất lượng & Hồi quy',     'SOFTWARE_KANBAN', '10', 'Bộ kiểm thử tự động và kiểm thử phi chức năng.'),
    ('NPHT',  'NP_HT',  'Hạ tầng & Vận hành',       'SOFTWARE_KANBAN', '8',  'Chuỗi CI/CD và hệ thống giám sát.'),

    ('NDSP',  'ND_SP',  'Khảo sát & Đặc tả',        'SOFTWARE_KANBAN', '2',  'Khảo sát nghiệp vụ và hồ sơ đặc tả cho khách hàng.'),
    ('NDLT',  'ND_LT',  'Triển khai cho khách hàng','SOFTWARE_SCRUM',  '13', 'Tích hợp hệ thống cũ và tuỳ biến theo hợp đồng.'),
    ('NDKT',  'ND_KT',  'Nghiệm thu & Bàn giao',    'SOFTWARE_KANBAN', '16', 'Kiểm thử nghiệm thu và hồ sơ bàn giao.'),
    ('NDHT',  'ND_HT',  'Vận hành sau bàn giao',    'SOFTWARE_KANBAN', '15', 'Môi trường tại khách hàng và hỗ trợ vận hành.'),

    ('MAMSP', 'MAM_SP', 'Định hình sản phẩm',       'SOFTWARE_KANBAN', '4',  'Tìm bài toán và thiết kế bản thử.'),
    ('MAMLT', 'MAM_LT', 'Bản thử nghiệm (MVP)',     'SOFTWARE_SCRUM',  '3',  'Khung ứng dụng và tính năng cốt lõi.'),
    ('MAMKT', 'MAM_KT', 'Kiểm thử & Phản hồi',      'SOFTWARE_KANBAN', '14', 'Kiểm thử bản thử và lắng nghe người dùng sớm.'),
    ('MAMHT', 'MAM_HT', 'Hạ tầng tối giản',         'SOFTWARE_KANBAN', '15', 'Triển khai gọn nhẹ, bám sát ngân sách.')
) AS p(pkey, tkey, pname, ptype, lead_uname, pdesc);

-- created_by là CHỦ WORKSPACE (không phải trưởng nhóm): ở Nexa là CEO user1,
-- ở Mầm là chính Đạt. createdBy được coi là admin ngầm định của dự án.
INSERT INTO projects (id, workspace_id, team_id, name, key, description, lead_user_id,
                      default_assignee_type, project_type, is_template, start_date,
                      created_by, created_at, updated_at)
SELECT p.project_id, w.ws_id, t.team_id, p.pname, p.pkey, p.pdesc, lead.sub,
       'PROJECT_LEADER', p.ptype, FALSE,
       (CASE WHEN w.wkey = 'MAM' THEN now() - interval '50 days' ELSE now() - interval '95 days' END)::date,
       owner.sub,
       CASE WHEN w.wkey = 'MAM' THEN now() - interval '50 days' ELSE now() - interval '95 days' END,
       now()
FROM seed_proj p
JOIN seed_team t ON t.tkey = p.tkey
JOIN seed_ws   w ON w.wkey = t.wkey
JOIN seed_u    lead  ON lead.uname  = p.lead_uname
JOIN seed_u    owner ON owner.uname = w.owner_uname;

-- Loại công việc
INSERT INTO work_item_types (id, project_id, name, code, description, icon_name, color_hex,
                             hierarchy_level, is_subtask, is_system_default, created_at)
SELECT p.type_epic, p.project_id, 'Epic', 'EPIC', 'Hạng mục lớn bao quát nhiều công việc (Epic)',
       'Zap', '#9333EA', 1, FALSE, TRUE, now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.type_task, p.project_id, 'Task', 'TASK', 'Công việc tiêu chuẩn (Standard task or action item)',
       'CheckSquare', '#3B82F6', 0, FALSE, TRUE, now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.type_sub, p.project_id, 'Subtask', 'SUBTASK', 'Công việc con phụ thuộc (Sub-element of a parent task)',
       'GitCommit', '#06B6D4', -1, TRUE, TRUE, now() - interval '95 days' FROM seed_proj p;

-- Trạng thái (thuộc về từng dự án kể từ V3). TÊN ở đây chính là giá trị ghi vào
-- changelog ở BƯỚC 7 — replayer tra theo tên, không theo UUID.
INSERT INTO statuses (id, project_id, name, category, description, color_hex, created_at)
SELECT p.st_todo, p.project_id, 'To Do', 'TODO', 'Initial backlog state', '#64748B',
       now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.st_prog, p.project_id, 'In Progress', 'IN_PROGRESS', 'Work actively ongoing', '#3B82F6',
       now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.st_done, p.project_id, 'Done', 'DONE', 'Task completed', '#10B981',
       now() - interval '95 days' FROM seed_proj p;

INSERT INTO workflows (id, project_id, name, description, is_default, created_at, updated_at)
SELECT p.wf_id, p.project_id, p.pname || ' Default Workflow',
       'Standard 3-state agile workflow for ' || p.pname, TRUE,
       now() - interval '95 days', now() - interval '95 days'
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
       now() - interval '95 days'
FROM seed_proj p;

INSERT INTO workflow_scheme_mappings (id, scheme_id, work_item_type_id, workflow_id)
SELECT gen_random_uuid(), p.scheme_id, t.id, p.wf_id
FROM seed_proj p JOIN work_item_types t ON t.project_id = p.project_id;

INSERT INTO boards (id, project_id, name, type, created_at, updated_at)
SELECT p.board_id, p.project_id, p.pname || ' Board',
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 'KANBAN' ELSE 'SCRUM' END,
       now() - interval '95 days', now()
FROM seed_proj p;

-- Bảng Kanban được đặt giới hạn WIP tối đa 4 ở cột giữa để có cái minh hoạ.
INSERT INTO board_columns (id, board_id, name, column_order, min_wip_limit, max_wip_limit, created_at)
SELECT p.col_todo, p.board_id, 'TO DO', 0, NULL::int, NULL::int, now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.col_prog, p.board_id, 'IN PROGRESS', 1, NULL::int,
       CASE WHEN p.ptype = 'SOFTWARE_KANBAN' THEN 4 ELSE NULL END,
       now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.col_done, p.board_id, 'DONE', 2, NULL::int, NULL::int, now() - interval '95 days' FROM seed_proj p;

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
SELECT p.role_admin,  p.project_id, 'ADMINISTRATOR', 'Toàn quyền trong dự án',       now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.role_member, p.project_id, 'MEMBER',        'Thành viên thực thi công việc', now() - interval '95 days' FROM seed_proj p
UNION ALL
SELECT p.role_viewer, p.project_id, 'VIEWER',        'Chỉ xem và bình luận',          now() - interval '95 days' FROM seed_proj p;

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

-- 5a. Quy đổi vai trò nhóm sang vai trò dự án, đúng như syncTeamMembersToProject().
-- Không có dòng này thì hasPermission() từ chối tất cả (fail-closed).
INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub,
       CASE tm.role
           WHEN 'LEADER' THEN p.role_admin
           WHEN 'VIEWER' THEN p.role_viewer
           ELSE p.role_member
       END,
       now() - interval '95 days'
FROM seed_proj p
JOIN seed_tm tm ON tm.tkey = p.tkey
JOIN seed_u  u  ON u.uname = tm.uname;

-- 5b. Quản lý cấp tổ chức.
-- Chủ sở hữu và quản lý workspace KHÔNG thuộc mọi nhóm, mà hasPermission() là
-- fail-closed: không có role_assignment thì bị từ chối, kể cả workspace OWNER
-- (chỉ realm role ADMIN toàn cục mới bypass). Nên gán thẳng ADMINISTRATOR cho họ
-- ở MỌI dự án trong workspace mình phụ trách.
CREATE TEMP TABLE seed_pa ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('NP',  '1'),   -- CEO
    ('NP',  '2'),   -- Giám đốc Sản phẩm
    ('NP',  '3'),   -- Đạt — trưởng phòng kỹ thuật
    ('ND',  '1'),
    ('ND',  '2'),
    ('ND',  '13'),  -- quản lý mảng Delivery
    ('MAM', '3')    -- Đạt — chủ startup
) AS a(wkey, uname);

INSERT INTO role_assignments (id, project_id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), p.project_id, u.sub, p.role_admin, now() - interval '95 days'
FROM seed_pa a
JOIN seed_team t ON t.wkey = a.wkey
JOIN seed_proj p ON p.tkey = t.tkey
JOIN seed_u    u ON u.uname = a.uname
ON CONFLICT ON CONSTRAINT uq_user_project_role DO NOTHING;

-- ────────────────────────────────────────────────────────────────────────────
-- BƯỚC 6 — Sprint, Epic và công việc
-- ────────────────────────────────────────────────────────────────────────────
-- Chỉ ba dự án Lập trình (Scrum) mới có Sprint. Sprint 1 đang chạy, Sprint 2 dự kiến.
-- Tối đa MỘT sprint ACTIVE mỗi dự án — ràng buộc uq_sprints_one_active_per_project.
CREATE TEMP TABLE seed_sprint ON COMMIT DROP AS
SELECT gen_random_uuid() AS sprint_id, s.*,
       now() - make_interval(days => s.d_start) AS start_at,
       now() - make_interval(days => s.d_end)   AS end_at,
       -- Cửa sổ rải mốc thời gian: Sprint đang chạy chỉ tính phần đã trôi qua.
       LEAST(now() - make_interval(days => s.d_end), now()) AS window_end
FROM (VALUES
    ('NPLT',  1, 'Sprint 1 — Tách module thanh toán', 'Gỡ thanh toán khỏi monolith mà không gián đoạn dịch vụ.', 'ACTIVE',  6,  -8),
    ('NPLT',  2, 'Sprint 2 — Nền tảng báo cáo',       'Dựng API báo cáo và lớp bộ nhớ đệm.',                      'FUTURE', -9,  -23),
    ('NDLT',  1, 'Sprint 1 — Đồng bộ dữ liệu',        'Kết nối và đồng bộ với hệ thống kho cũ của khách hàng.',   'ACTIVE',  5,  -9),
    ('NDLT',  2, 'Sprint 2 — Tuỳ biến báo cáo',       'Báo cáo theo chi nhánh và phân quyền phòng ban.',          'FUTURE', -10, -24),
    ('MAMLT', 1, 'Sprint 1 — Khung ứng dụng',         'Dựng khung, đăng nhập và màn hình chính.',                 'ACTIVE',  4,  -10),
    ('MAMLT', 2, 'Sprint 2 — Ghi chép chi tiêu',      'Tính năng cốt lõi: ghi và phân loại giao dịch.',           'FUTURE', -11, -25)
) AS s(pkey, slot, sname, goal, state, d_start, d_end);

INSERT INTO sprints (id, project_id, name, goal, state, start_date, end_date, completed_date,
                     version, created_at, updated_at)
SELECT s.sprint_id, p.project_id, s.sname, s.goal, s.state, s.start_at, s.end_at,
       NULL, 0, LEAST(s.start_at, now()) - interval '2 days', now()
FROM seed_sprint s JOIN seed_proj p ON p.pkey = s.pkey;

CREATE TEMP TABLE seed_epic ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, e.*
FROM (VALUES
    ('NPSP',  1, 'Nghiên cứu người dùng',   'Hiểu người dùng đang vướng ở đâu.'),
    ('NPSP',  2, 'Đặc tả tính năng',        'Chốt phạm vi và mô tả chi tiết cho đội phát triển.'),
    ('NPLT',  1, 'Tách monolith',           'Bóc dần các module ra khỏi khối đơn.'),
    ('NPLT',  2, 'Nền tảng báo cáo',        'Hạ tầng truy vấn và xuất báo cáo.'),
    ('NPKT',  1, 'Bộ hồi quy tự động',      'Chạy được sau mỗi lần đẩy mã.'),
    ('NPKT',  2, 'Kiểm thử phi chức năng',  'Hiệu năng, bảo mật và khả năng truy cập.'),
    ('NPHT',  1, 'Chuỗi CI/CD',             'Build và triển khai nhanh, đáng tin.'),
    ('NPHT',  2, 'Giám sát',                'Biết hệ thống đang ốm trước khi khách báo.'),

    ('NDSP',  1, 'Khảo sát khách hàng A',   'Nắm quy trình kho vận hiện tại.'),
    ('NDSP',  2, 'Hồ sơ bàn giao',          'Tài liệu để nghiệm thu và đào tạo.'),
    ('NDLT',  1, 'Tích hợp hệ thống cũ',    'Nối với phần mềm kho khách hàng đang dùng.'),
    ('NDLT',  2, 'Tuỳ biến theo khách hàng','Báo cáo và phân quyền riêng cho từng khách.'),
    ('NDKT',  1, 'Kiểm thử nghiệm thu',     'UAT cùng người dùng của khách hàng.'),
    ('NDKT',  2, 'Bàn giao',                'Tài liệu, mã nguồn và đào tạo.'),
    ('NDHT',  1, 'Môi trường khách hàng',   'Dựng và bảo vệ môi trường chạy thật.'),
    ('NDHT',  2, 'Hỗ trợ vận hành',         'Quy trình tiếp nhận sự cố và SLA.'),

    ('MAMSP', 1, 'Tìm bài toán',            'Xác nhận có người thật sự cần sản phẩm này.'),
    ('MAMSP', 2, 'Thiết kế bản thử',        'Luồng màn hình và nhận diện ban đầu.'),
    ('MAMLT', 1, 'Khung ứng dụng',          'Nền móng kỹ thuật của bản thử nghiệm.'),
    ('MAMLT', 2, 'Tính năng cốt lõi',       'Thứ khiến người dùng quay lại mỗi ngày.'),
    ('MAMKT', 1, 'Kiểm thử bản thử',        'Bắt lỗi trước khi mời người ngoài dùng.'),
    ('MAMKT', 2, 'Phản hồi người dùng',     'Nghe người dùng sớm nói gì.'),
    ('MAMHT', 1, 'Triển khai',              'Đưa bản thử lên mạng với chi phí tối thiểu.'),
    ('MAMHT', 2, 'Chi phí & giám sát',      'Không để hoá đơn vượt túi tiền cá nhân.')
) AS e(pkey, slot, summary, descr);

-- Công việc.
--   sprint_slot  : NULL = Backlog (dự án Kanban luôn NULL)
--   cat          : trạng thái cuối cùng — TODO / IN_PROGRESS / DONE
--   assignee     : phần số của username, NULL = chưa giao
CREATE TEMP TABLE seed_item ON COMMIT DROP AS
SELECT gen_random_uuid() AS item_id, i.*
FROM (VALUES
    -- ═══ NPSP — Lộ trình sản phẩm (Kanban) ═══════════════════════════════
    ('NPSP',  NULL, 1, 'Phỏng vấn 5 khách hàng về luồng onboarding', 5.0, 'DONE',        '6'),
    ('NPSP',  NULL, 1, 'Tổng hợp phản hồi từ kênh hỗ trợ',           3.0, 'DONE',        '11'),
    ('NPSP',  NULL, 1, 'Dựng chân dung người dùng chính',            5.0, 'IN_PROGRESS', '12'),
    ('NPSP',  NULL, 2, 'Viết đặc tả màn hình báo cáo',               8.0, 'IN_PROGRESS', '2'),
    ('NPSP',  NULL, 2, 'Đặc tả luồng phân quyền theo nhóm',          5.0, 'TODO',        '6'),
    ('NPSP',  NULL, 2, 'Rà soát lộ trình quý sau',                   3.0, 'TODO',        NULL),

    -- ═══ NPLT — Lõi nền tảng SaaS (Scrum) ════════════════════════════════
    ('NPLT',  1,    1, 'Tách module thanh toán khỏi monolith',       8.0, 'DONE',        '4'),
    ('NPLT',  1,    1, 'Chuyển bảng giao dịch sang schema riêng',    5.0, 'IN_PROGRESS', '5'),
    ('NPLT',  1,    1, 'Viết kiểm thử hợp đồng giữa hai service',    5.0, 'IN_PROGRESS', '3'),
    ('NPLT',  1,    1, 'Gỡ phụ thuộc vòng ở lớp dịch vụ',            3.0, 'TODO',        '4'),
    ('NPLT',  2,    2, 'API xuất báo cáo CSV',                       5.0, 'TODO',        '5'),
    ('NPLT',  2,    2, 'Bộ nhớ đệm cho truy vấn tổng hợp',           8.0, 'TODO',        '4'),
    ('NPLT',  NULL, 2, 'Chuẩn hoá mã lỗi trả về',                    3.0, 'TODO',        NULL),

    -- ═══ NPKT — Chất lượng & Hồi quy (Kanban) ════════════════════════════
    ('NPKT',  NULL, 1, 'Bộ hồi quy cho luồng đăng nhập SSO',         8.0, 'DONE',        '7'),
    ('NPKT',  NULL, 1, 'Tự động hoá kiểm thử giỏ hàng',              5.0, 'DONE',        '10'),
    ('NPKT',  NULL, 1, 'Gắn báo cáo kiểm thử vào CI',                3.0, 'IN_PROGRESS', '6'),
    ('NPKT',  NULL, 2, 'Dựng kịch bản kiểm thử tải',                 8.0, 'IN_PROGRESS', '7'),
    ('NPKT',  NULL, 2, 'Rà soát lỗ hổng phụ thuộc npm',              5.0, 'TODO',        '10'),
    ('NPKT',  NULL, 2, 'Kiểm thử khả năng truy cập màn hình chính',  3.0, 'TODO',        NULL),

    -- ═══ NPHT — Hạ tầng & Vận hành (Kanban) ══════════════════════════════
    ('NPHT',  NULL, 1, 'Chuyển CI sang runner tự quản',              8.0, 'DONE',        '9'),
    ('NPHT',  NULL, 1, 'Rút thời gian build xuống dưới 6 phút',      5.0, 'IN_PROGRESS', '4'),
    ('NPHT',  NULL, 1, 'Tách môi trường staging khỏi production',    8.0, 'TODO',        '8'),
    ('NPHT',  NULL, 2, 'Cảnh báo khi p95 vượt 800ms',                5.0, 'DONE',        '9'),
    ('NPHT',  NULL, 2, 'Gom log tập trung',                          5.0, 'IN_PROGRESS', '8'),
    ('NPHT',  NULL, 2, 'Diễn tập khôi phục sau sự cố',               3.0, 'TODO',        NULL),

    -- ═══ NDSP — Khảo sát & Đặc tả (Kanban) ═══════════════════════════════
    ('NDSP',  NULL, 1, 'Phỏng vấn nghiệp vụ kho vận',                5.0, 'DONE',        '17'),
    ('NDSP',  NULL, 1, 'Vẽ sơ đồ quy trình hiện tại',                3.0, 'DONE',        '2'),
    ('NDSP',  NULL, 1, 'Chốt phạm vi giai đoạn 1',                   5.0, 'IN_PROGRESS', '17'),
    ('NDSP',  NULL, 2, 'Soạn tài liệu đặc tả chức năng',             8.0, 'IN_PROGRESS', '2'),
    ('NDSP',  NULL, 2, 'Biên bản nghiệm thu mẫu',                    3.0, 'TODO',        '17'),
    ('NDSP',  NULL, 2, 'Kế hoạch đào tạo người dùng',                5.0, 'TODO',        NULL),

    -- ═══ NDLT — Triển khai cho khách hàng (Scrum) ════════════════════════
    ('NDLT',  1,    1, 'Kết nối API hệ thống kho cũ',                8.0, 'DONE',        '14'),
    ('NDLT',  1,    1, 'Đồng bộ danh mục sản phẩm',                  5.0, 'IN_PROGRESS', '15'),
    ('NDLT',  1,    1, 'Xử lý dữ liệu trùng khi nhập',               5.0, 'IN_PROGRESS', '13'),
    ('NDLT',  1,    1, 'Nhật ký đồng bộ cho quản trị',               3.0, 'TODO',        '14'),
    ('NDLT',  2,    2, 'Mẫu báo cáo theo chi nhánh',                 5.0, 'TODO',        '15'),
    ('NDLT',  2,    2, 'Phân quyền theo phòng ban khách hàng',       8.0, 'TODO',        '13'),
    ('NDLT',  NULL, 2, 'Di trú dữ liệu lịch sử ba năm',              8.0, 'TODO',        NULL),

    -- ═══ NDKT — Nghiệm thu & Bàn giao (Kanban) ═══════════════════════════
    ('NDKT',  NULL, 1, 'Kịch bản UAT cho nghiệp vụ nhập kho',        5.0, 'DONE',        '16'),
    ('NDKT',  NULL, 1, 'Kiểm thử đối soát số liệu sau đồng bộ',      8.0, 'IN_PROGRESS', '14'),
    ('NDKT',  NULL, 1, 'Theo dõi lỗi phát sinh trong UAT',           3.0, 'IN_PROGRESS', '16'),
    ('NDKT',  NULL, 2, 'Tài liệu hướng dẫn quản trị viên',           5.0, 'TODO',        '14'),
    ('NDKT',  NULL, 2, 'Biên bản bàn giao mã nguồn',                 3.0, 'TODO',        '16'),
    ('NDKT',  NULL, 2, 'Buổi đào tạo người dùng cuối',               5.0, 'TODO',        NULL),

    -- ═══ NDHT — Vận hành sau bàn giao (Kanban) ═══════════════════════════
    ('NDHT',  NULL, 1, 'Dựng môi trường tại hạ tầng khách hàng',     8.0, 'DONE',        '18'),
    ('NDHT',  NULL, 1, 'Cấu hình sao lưu định kỳ',                   5.0, 'DONE',        '15'),
    ('NDHT',  NULL, 1, 'Chứng chỉ TLS cho tên miền khách',           3.0, 'IN_PROGRESS', '18'),
    ('NDHT',  NULL, 2, 'Quy trình tiếp nhận sự cố',                  5.0, 'IN_PROGRESS', '15'),
    ('NDHT',  NULL, 2, 'Bảng theo dõi SLA',                          5.0, 'TODO',        '18'),
    ('NDHT',  NULL, 2, 'Diễn tập chuyển đổi dự phòng',               8.0, 'TODO',        NULL),

    -- ═══ MAMSP — Định hình sản phẩm (Kanban) ═════════════════════════════
    ('MAMSP', NULL, 1, 'Khảo sát 20 người dùng tiềm năng',           5.0, 'DONE',        '5'),
    ('MAMSP', NULL, 1, 'Phân tích đối thủ trong nước',               3.0, 'DONE',        '4'),
    ('MAMSP', NULL, 1, 'Chốt nhóm khách hàng mục tiêu',              5.0, 'IN_PROGRESS', '4'),
    ('MAMSP', NULL, 2, 'Vẽ luồng màn hình chính',                    5.0, 'IN_PROGRESS', '5'),
    ('MAMSP', NULL, 2, 'Thiết kế bản mẫu tương tác',                 8.0, 'TODO',        '4'),
    ('MAMSP', NULL, 2, 'Đặt tên và nhận diện sản phẩm',              3.0, 'TODO',        NULL),

    -- ═══ MAMLT — Bản thử nghiệm MVP (Scrum) ══════════════════════════════
    ('MAMLT', 1,    1, 'Dựng khung dự án và CI',                     5.0, 'DONE',        '3'),
    ('MAMLT', 1,    1, 'Đăng nhập bằng số điện thoại',               8.0, 'IN_PROGRESS', '5'),
    ('MAMLT', 1,    1, 'Màn hình trang chủ',                         5.0, 'IN_PROGRESS', '3'),
    ('MAMLT', 1,    1, 'Lưu trữ cục bộ khi mất mạng',                5.0, 'TODO',        '5'),
    ('MAMLT', 2,    2, 'Ghi chép chi tiêu nhanh',                    8.0, 'TODO',        '3'),
    ('MAMLT', 2,    2, 'Phân loại giao dịch tự động',                8.0, 'TODO',        '5'),
    ('MAMLT', NULL, 2, 'Nhắc nhở cuối ngày',                         3.0, 'TODO',        NULL),

    -- ═══ MAMKT — Kiểm thử & Phản hồi (Kanban) ════════════════════════════
    ('MAMKT', NULL, 1, 'Kiểm thử thủ công luồng đăng nhập',          3.0, 'DONE',        '14'),
    ('MAMKT', NULL, 1, 'Danh sách lỗi chặn phát hành',               5.0, 'IN_PROGRESS', '14'),
    ('MAMKT', NULL, 1, 'Kiểm thử trên máy Android đời thấp',         5.0, 'TODO',        '14'),
    ('MAMKT', NULL, 2, 'Dựng kênh nhận phản hồi trong ứng dụng',     5.0, 'TODO',        '14'),
    ('MAMKT', NULL, 2, 'Mời 10 người dùng thử sớm',                  3.0, 'TODO',        NULL),
    ('MAMKT', NULL, 2, 'Tổng hợp phản hồi tuần đầu',                 3.0, 'TODO',        NULL),

    -- ═══ MAMHT — Hạ tầng tối giản (Kanban) ═══════════════════════════════
    ('MAMHT', NULL, 1, 'Dựng máy chủ một nút trên VPS',              5.0, 'DONE',        '15'),
    ('MAMHT', NULL, 1, 'Tự động triển khai khi đẩy mã',              5.0, 'IN_PROGRESS', '15'),
    ('MAMHT', NULL, 1, 'Sao lưu CSDL hằng đêm',                      3.0, 'TODO',        '14'),
    ('MAMHT', NULL, 2, 'Theo dõi chi phí hạ tầng hằng tháng',        3.0, 'IN_PROGRESS', '15'),
    ('MAMHT', NULL, 2, 'Cảnh báo khi dịch vụ ngừng',                 5.0, 'TODO',        '14'),
    ('MAMHT', NULL, 2, 'Giới hạn tài nguyên để khỏi vượt ngân sách', 3.0, 'TODO',        NULL)
) AS i(pkey, sprint_slot, epic_slot, summary, pts, cat, assignee);

-- Mã công việc (NPLT-1, NPLT-2…) và thứ hạng. Epic đứng trước.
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
       now() - interval '95 days', now()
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
\echo '=== Workspace và thành viên (phải là 14 / 10 / 6) ==='
SELECT w.name AS workspace, count(*) AS so_thanh_vien
FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id
WHERE w.slug IN ('nexa-platform','nexa-delivery','mam-startup')
GROUP BY w.name ORDER BY w.name;

\echo ''
\echo '=== Người kiêm hai nhóm — phải đúng 2 người mỗi workspace ==='
SELECT w.name AS workspace, u.username, count(*) AS so_nhom
FROM team_members tm
JOIN teams t ON t.id = tm.team_id
JOIN workspaces w ON w.id = t.workspace_id
JOIN users u ON u.keycloak_id::uuid = tm.user_id
WHERE w.slug IN ('nexa-platform','nexa-delivery','mam-startup')
  AND tm.role <> 'VIEWER'
GROUP BY w.name, u.username HAVING count(*) > 1
ORDER BY w.name, u.username;

\echo ''
\echo '=== Hai tư cách của user3 ==='
SELECT w.name AS workspace, m.role AS vai_tro_workspace
FROM workspace_members m
JOIN workspaces w ON w.id = m.workspace_id
JOIN users u ON u.id = m.user_id
WHERE u.username = 'user3' AND w.slug IN ('nexa-platform','nexa-delivery','mam-startup')
ORDER BY w.name;

\echo ''
\echo '=== Dự án ==='
SELECT w.name AS workspace, t.name AS nhom, p.key AS ma, p.name AS du_an,
       CASE WHEN p.project_type = 'SOFTWARE_KANBAN' THEN 'Kanban' ELSE 'Scrum' END AS kieu,
       (SELECT count(*) FROM sprints s WHERE s.project_id = p.id) AS sprint,
       (SELECT count(*) FROM work_items i WHERE i.project_id = p.id) AS cong_viec,
       (SELECT count(DISTINCT ra.user_id) FROM role_assignments ra WHERE ra.project_id = p.id) AS nguoi_co_quyen
FROM projects p
JOIN teams t ON t.id = p.team_id
JOIN workspaces w ON w.id = p.workspace_id
WHERE p.key IN ('NPSP','NPLT','NPKT','NPHT','NDSP','NDLT','NDKT','NDHT','MAMSP','MAMLT','MAMKT','MAMHT')
ORDER BY w.name, t.name, p.key;
