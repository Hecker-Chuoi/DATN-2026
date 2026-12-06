#!/usr/bin/env node
/**
 * Tạo 8 tài khoản demo a…h trong Keycloak và đồng bộ sang bảng `users`.
 *
 * VÌ SAO CẦN SCRIPT NÀY
 * ---------------------
 * SQL không tạo được tài khoản Keycloak. Chạy thẳng `seed-demo-org.sql` vẫn ra
 * đủ dữ liệu và hiển thị đúng tên người trên mọi màn hình, nhưng tám người đó
 * KHÔNG đăng nhập được. Chạy script này TRƯỚC thì họ đăng nhập được thật.
 *
 * Tài khoản được tạo ở trạng thái đã bật và đã xác thực email, nên không phải
 * qua bước nhận mail kích hoạt.
 *
 * CÁCH DÙNG
 *   node scripts/create-demo-users.mjs
 *
 * Biến môi trường (đều có mặc định hợp với máy dev):
 *   KEYCLOAK_URL   mặc định http://localhost:8088  (máy dùng cổng cá nhân: 9998)
 *   KEYCLOAK_REALM mặc định datn-realm
 *   KC_ADMIN       mặc định admin
 *   KC_ADMIN_PASS  mặc định admin
 *   DEMO_PASSWORD  mặc định 123456 — mật khẩu chung của cả tám tài khoản
 *   DB_CONTAINER   mặc định app-db
 *   DB_NAME        mặc định datn_main_db
 *
 * Chạy lại nhiều lần được: tài khoản đã có thì bỏ qua phần tạo, chỉ đồng bộ lại
 * bảng `users`.
 *
 * Yêu cầu Node >= 20 (dùng fetch có sẵn) và Docker đang chạy container CSDL.
 */

import { spawnSync } from 'node:child_process';

const KEYCLOAK = (process.env.KEYCLOAK_URL || 'http://localhost:8088').replace(/\/+$/, '');
const REALM = process.env.KEYCLOAK_REALM || 'datn-realm';
const KC_ADMIN = process.env.KC_ADMIN || 'admin';
const KC_ADMIN_PASS = process.env.KC_ADMIN_PASS || 'admin';
const PASSWORD = process.env.DEMO_PASSWORD || '123456';
const DB_CONTAINER = process.env.DB_CONTAINER || 'app-db';
const DB_NAME = process.env.DB_NAME || 'datn_main_db';

/**
 * Tên hiển thị: chữ cái định danh nằm ở username và email, không ở tên.
 *
 * Username là `usera`…`userh` chứ không phải `a`…`h`: realm Keycloak bắt
 * username tối thiểu 3 ký tự, và nới quy định đó ra sẽ làm lệch với file
 * realm export dùng chung của nhóm.
 */
const USERS = [
  { username: 'usera', firstName: 'An',    lastName: 'Nguyễn Văn',  note: 'Chủ sở hữu workspace "Công ty"' },
  { username: 'userb', firstName: 'Bình',  lastName: 'Trần Thị',    note: 'Trưởng nhóm Thiết kế · chủ workspace "Khởi nghiệp"' },
  { username: 'userc', firstName: 'Cường', lastName: 'Lê Minh',     note: 'Trưởng nhóm Lập trình' },
  { username: 'userd', firstName: 'Dũng',  lastName: 'Phạm Tiến',   note: 'Thành viên nhóm Thiết kế' },
  { username: 'usere', firstName: 'Giang', lastName: 'Vũ Thị',      note: 'Thành viên nhóm Thiết kế' },
  { username: 'userf', firstName: 'Phúc',  lastName: 'Đỗ Quang',    note: 'Thành viên nhóm Lập trình' },
  { username: 'userg', firstName: 'Quân',  lastName: 'Bùi Thanh',   note: 'Thành viên nhóm Lập trình' },
  { username: 'userh', firstName: 'Hà',    lastName: 'Hoàng Thu',   note: 'Chỉ xem (viewer) ở mọi nơi' },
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
  await kc('POST', `/users/${userId}/role-mappings/realm`, [
    { id: role.id, name: role.name },
  ]);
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

SELECT username, email, status, keycloak_id FROM users
WHERE username IN (${rows.map((r) => `'${r.username}'`).join(', ')})
ORDER BY username;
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

  console.log('\n\x1b[1mXong.\x1b[0m Mật khẩu chung của cả tám tài khoản: ' + PASSWORD);
  console.log('\nVai trò dự kiến trong bộ dữ liệu demo:');
  for (const u of USERS) {
    console.log(`  ${u.username}  ${(u.lastName + ' ' + u.firstName).padEnd(16)} ${u.note}`);
  }
  console.log('\nBước tiếp theo — dựng workspace / nhóm / dự án / công việc:');
  console.log(`  docker exec -i ${DB_CONTAINER} psql -U postgres -d ${DB_NAME} -v ON_ERROR_STOP=1 < scripts/seed-demo-org.sql`);
}

main().catch((e) => {
  console.error(`\n\x1b[31mLỗi:\x1b[0m ${e.message}`);
  process.exit(1);
});
