#!/usr/bin/env node
/**
 * Tạo 20 tài khoản demo cho bộ dữ liệu "Nexa Software + startup Mầm".
 *
 * Nói chuyện THẲNG với Keycloak Admin API chứ không qua identity-service:
 *   - POST /api/v1/admin/users chỉ nhận username + password (email bị ép thành
 *     <username>@local.com, họ tên để rỗng), không dựng được danh bạ demo tử tế;
 *   - và mỗi lần gọi nó sẽ kích hoạt DefaultWorkspaceProvisioner đẻ thêm một
 *     workspace "Cá nhân" + một nhóm — 20 lần gọi là 20 workspace rác.
 *
 * Idempotent: tài khoản đã có thì bỏ qua, bảng `users` thì upsert theo username.
 *
 * Yêu cầu: Node >= 20 (dùng fetch có sẵn), Keycloak và container CSDL đang chạy.
 *
 * Chạy:
 *   node scripts/create-nexa-users.mjs
 *   KEYCLOAK_URL=http://localhost:9998 node scripts/create-nexa-users.mjs   # cổng cá nhân
 */
import { spawnSync } from 'node:child_process';

const KEYCLOAK = process.env.KEYCLOAK_URL || 'http://localhost:8088';
const REALM = process.env.KEYCLOAK_REALM || 'datn-realm';
const KC_ADMIN = process.env.KC_ADMIN || 'admin';
const KC_ADMIN_PASS = process.env.KC_ADMIN_PASS || 'admin';
const PASSWORD = process.env.DEMO_PASSWORD || '123456';
const DB_CONTAINER = process.env.DB_CONTAINER || 'app-db';
const DB_NAME = process.env.DB_NAME || 'datn_main_db';

/**
 * Hai mươi nhân vật. `note` chỉ để in ra cuối script cho dễ tra, không vào CSDL.
 *
 * Nhân vật trung tâm là user3 — Lê Quốc Đạt: trưởng phòng kỹ thuật ở công ty
 * (vai QUẢN LÝ) và đồng thời là người lập startup riêng (vai CHỦ SỞ HỮU).
 */
const USERS = [
  { username: 'user1',  firstName: 'Hùng',   lastName: 'Nguyễn Văn', note: 'CEO Nexa · chủ sở hữu Nexa Platform + Nexa Delivery' },
  { username: 'user2',  firstName: 'Khoa',   lastName: 'Trần Minh',  note: 'Giám đốc Sản phẩm · quản lý cả hai workspace công ty' },
  { username: 'user3',  firstName: 'Đạt',    lastName: 'Lê Quốc',    note: '★ Trưởng phòng Kỹ thuật Nexa · founder startup Mầm' },
  { username: 'user4',  firstName: 'Dũng',   lastName: 'Phạm Tiến',  note: 'Kỹ sư full-stack · kiêm trưởng nhóm Sản phẩm ở Mầm' },
  { username: 'user5',  firstName: 'Giang',  lastName: 'Vũ Thị',     note: 'Kỹ sư phần mềm · làm thêm cho Mầm' },
  { username: 'user6',  firstName: 'Phúc',   lastName: 'Đỗ Quang',   note: 'Kỹ sư QA kiêm phân tích nghiệp vụ' },
  { username: 'user7',  firstName: 'Nghĩa',  lastName: 'Cao Trọng',  note: 'Kỹ sư kiểm thử' },
  { username: 'user8',  firstName: 'Tuấn',   lastName: 'Hoàng Minh', note: 'Trưởng nhóm Hạ tầng (Nexa Platform)' },
  { username: 'user9',  firstName: 'Lan',    lastName: 'Nguyễn Thị', note: 'Kỹ sư vận hành' },
  { username: 'user10', firstName: 'Nam',    lastName: 'Trần Hoài',  note: 'Trưởng nhóm Kiểm thử (Nexa Platform)' },
  { username: 'user11', firstName: 'Trang',  lastName: 'Lý Thu',     note: 'Chuyên viên thiết kế sản phẩm' },
  { username: 'user12', firstName: 'Khánh',  lastName: 'Võ Đình',    note: 'Chuyên viên phân tích nghiệp vụ' },
  { username: 'user13', firstName: 'Lộc',    lastName: 'Phạm Văn',   note: 'Quản lý Nexa Delivery · trưởng nhóm Lập trình' },
  { username: 'user14', firstName: 'Yến',    lastName: 'Ngô Hải',    note: 'Kỹ sư triển khai · làm thêm cho Mầm' },
  { username: 'user15', firstName: 'Sơn',    lastName: 'Đinh Công',  note: 'Kỹ sư hạ tầng · làm thêm cho Mầm' },
  { username: 'user16', firstName: 'Châu',   lastName: 'Trịnh Bảo',  note: 'Trưởng nhóm Kiểm thử (Nexa Delivery)' },
  { username: 'user17', firstName: 'Thư',    lastName: 'Mai Anh',    note: 'Chuyên viên khảo sát nghiệp vụ' },
  { username: 'user18', firstName: 'Tín',    lastName: 'Dương Hữu',  note: 'Kỹ sư vận hành (Nexa Delivery)' },
  { username: 'user19', firstName: 'Hà',     lastName: 'Hoàng Thu',  note: 'Cố vấn kỹ thuật — CHỈ XEM ở cả ba workspace' },
  { username: 'user20', firstName: 'Bảo',    lastName: 'Lưu Gia',    note: 'Đại diện khách hàng — CHỈ XEM hai workspace công ty' },
];

const ok = (s) => console.log(`  \x1b[32m✓\x1b[0m ${s}`);
const skip = (s) => console.log(`  \x1b[90m·\x1b[0m ${s}`);
const warn = (s) => console.log(`  \x1b[33m!\x1b[0m ${s}`);

let adminToken = null;

async function kc(method, path, body, raw = false) {
  const res = await fetch(`${KEYCLOAK}/admin/realms/${REALM}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Keycloak ${res.status} ${method} ${path} — ${(await res.text()).slice(0, 300)}`);
  }
  if (raw) return res;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function login() {
  const res = await fetch(`${KEYCLOAK}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: 'admin-cli', username: KC_ADMIN, password: KC_ADMIN_PASS, grant_type: 'password',
    }),
  });
  if (!res.ok) {
    throw new Error(`Không lấy được token admin Keycloak (${res.status}). Kiểm tra KEYCLOAK_URL và tài khoản admin.`);
  }
  adminToken = (await res.json()).access_token;
}

/** @returns {Promise<string>} id (sub) của tài khoản trong Keycloak */
async function ensureUser(u) {
  const existing = await kc('GET', `/users?username=${encodeURIComponent(u.username)}&exact=true`);
  if (existing.length > 0) {
    skip(`${u.username} — đã có trong Keycloak (${existing[0].id})`);
    return existing[0].id;
  }

  // Location của phản hồi 201 mang id vừa tạo.
  const res = await kc('POST', '/users', {
    username: u.username,
    email: `${u.username}@datn.local`,
    firstName: u.firstName,
    lastName: u.lastName,
    enabled: true,
    emailVerified: true,
    credentials: [{ type: 'password', value: PASSWORD, temporary: false }],
  }, true);

  const location = res.headers.get('location') || '';
  const id = location.split('/').pop();
  if (!id) throw new Error(`Tạo được ${u.username} nhưng không đọc được id từ header Location`);

  ok(`${u.username} — đã tạo (${id})`);
  return id;
}

async function ensureRealmRole(userId, roleName) {
  const assigned = await kc('GET', `/users/${userId}/role-mappings/realm`);
  if (assigned.some((r) => r.name === roleName)) return;
  const role = await kc('GET', `/roles/${encodeURIComponent(roleName)}`);
  await kc('POST', `/users/${userId}/role-mappings/realm`, [{ id: role.id, name: role.name }]);
}

/** Chèn hoặc cập nhật bảng `users` qua psql trong container. */
function syncDatabase(rows) {
  const values = rows
    .map((r) => `('${r.sub}', '${r.username}', '${r.username}@datn.local', `
      + `'${r.firstName.replace(/'/g, "''")}', '${r.lastName.replace(/'/g, "''")}')`)
    .join(',\n    ');

  const sql = `
BEGIN;

WITH incoming(keycloak_id, username, email, first_name, last_name) AS (
    VALUES
    ${values}
), upserted AS (
    INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
    SELECT gen_random_uuid(), i.keycloak_id, i.username, i.email, i.first_name, i.last_name,
           'ACTIVE', now(), now()
    FROM incoming i
    ON CONFLICT (username) DO UPDATE
        SET keycloak_id = EXCLUDED.keycloak_id,
            email       = EXCLUDED.email,
            first_name  = EXCLUDED.first_name,
            last_name   = EXCLUDED.last_name,
            status      = 'ACTIVE',
            updated_at  = now()
    RETURNING id
)
INSERT INTO user_roles (user_id, role)
SELECT u.id, 'USER' FROM upserted u
WHERE NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'USER');

COMMIT;

SELECT username, email, status FROM users
WHERE username IN (${rows.map((r) => `'${r.username}'`).join(', ')})
ORDER BY length(username), username;
`;

  const res = spawnSync('docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', DB_NAME, '-v', 'ON_ERROR_STOP=1'],
    { input: sql, encoding: 'utf8' });

  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error(`psql thất bại (mã ${res.status}):\n${res.stderr || res.stdout}`);
  }
  return res.stdout;
}

async function main() {
  console.log(`Keycloak: ${KEYCLOAK} · realm ${REALM}`);
  console.log(`CSDL    : container ${DB_CONTAINER} · ${DB_NAME}\n`);

  await login();

  console.log('\x1b[1m1. Tài khoản Keycloak\x1b[0m');
  const rows = [];
  for (const u of USERS) {
    const sub = await ensureUser(u);
    try {
      await ensureRealmRole(sub, 'USER');
    } catch (e) {
      warn(`${u.username} — không gán được realm role USER: ${e.message}`);
    }
    rows.push({ ...u, sub });
  }

  console.log('\n\x1b[1m2. Đồng bộ bảng users\x1b[0m');
  const out = syncDatabase(rows);
  console.log(out.trim().split('\n').map((l) => '  ' + l).join('\n'));

  console.log(`\n\x1b[1mXong.\x1b[0m Mật khẩu chung của cả ${USERS.length} tài khoản: ${PASSWORD}`);
  console.log('\nVai trò dự kiến trong bộ dữ liệu:');
  for (const u of USERS) {
    console.log(`  ${u.username.padEnd(7)} ${(u.lastName + ' ' + u.firstName).padEnd(16)} ${u.note}`);
  }
  console.log('\nBước tiếp theo — dựng workspace / nhóm / dự án / công việc:');
  console.log(`  docker exec -i ${DB_CONTAINER} psql -U postgres -d ${DB_NAME} -v ON_ERROR_STOP=1 < scripts/seed-demo-nexa.sql`);
}

main().catch((e) => {
  console.error(`\n\x1b[31mLỗi:\x1b[0m ${e.message}`);
  process.exit(1);
});
