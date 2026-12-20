#!/usr/bin/env node
/**
 * Tạo các tài khoản đăng nhập được cho bộ demo "Quản lý tiến độ"
 * (seed-demo-tien-do.sql) trong Keycloak và đồng bộ bảng `users`.
 *
 *   tien        Tiến Nguyễn    chủ workspace, trưởng mọi dự án demo (biến owner của seed)
 *   user1       An Nguyễn Văn  ADMIN workspace "Demo · Quản lý tiến độ", MEMBER mọi dự án
 *   user2       Bình Trần Thị  MEMBER workspace, MEMBER mọi dự án
 *   demo.chi, demo.dung, demo.em  MEMBER;  demo.giang  VIEWER
 *   demo.hai, demo.khanh, demo.linh  chỉ dùng trong bộ demo website (seed-demo-website.sql):
 *                                    Hải vào giữa chừng, Khánh và Linh là thành viên mới
 *
 * VÌ SAO GIỮ NGUYÊN ID KEYCLOAK
 * -----------------------------
 * Mọi bảng của work-service lưu `user_id` = `sub` của Keycloak. Bộ demo đã seed
 * hai người này dưới tên demo.an / demo.binh với keycloak_id ngẫu nhiên. Nếu tạo
 * tài khoản Keycloak mới với id khác, lần đăng nhập đầu identity-service sẽ gắn
 * id mới vào dòng `users` (khớp theo email) và người dùng thấy dự án trống trơn.
 * Vì vậy script tạo tài khoản qua `partialImport` với ĐÚNG keycloak_id đang có
 * trong bảng `users`, rồi đổi tên dòng đó thành user1 / user2. Không phải sửa
 * dữ liệu dự án nào.
 *
 * THỨ TỰ CHẠY
 *   - CSDL đã seed demo (demo.an / demo.binh có sẵn): chạy script này là xong.
 *   - CSDL chưa seed: chạy script này TRƯỚC, rồi seed-demo-tien-do.sql (seed
 *     dùng lại dòng user1 / user2 đã có).
 *   Chạy lại nhiều lần được.
 *
 * CÁCH DÙNG
 *   node infrastructure/prod/demo/create-tien-do-users.mjs   (chạy máy dev)
 *
 * PRODUCTION không dùng file này: deploy.sh gọi seed-demo.sh (cùng thư mục) — cùng việc, viết bằng bash + curl.
 *
 * Biến môi trường: KEYCLOAK_URL (mặc định http://localhost:8088, máy dùng cổng
 * cá nhân: 9998), KEYCLOAK_REALM, KC_ADMIN, KC_ADMIN_PASS, DEMO_PASSWORD
 * (mặc định 123456), DB_CONTAINER (app-db), DB_NAME (datn_main_db).
 */

import { spawnSync } from 'node:child_process';

const KEYCLOAK = (process.env.KEYCLOAK_URL || 'http://localhost:8088').replace(/\/+$/, '');
const REALM = process.env.KEYCLOAK_REALM || 'datn-realm';
const KC_ADMIN = process.env.KC_ADMIN || 'admin';
const KC_ADMIN_PASS = process.env.KC_ADMIN_PASS || 'admin';
const PASSWORD = process.env.DEMO_PASSWORD || '123456';
const DB_CONTAINER = process.env.DB_CONTAINER || 'app-db';
const DB_NAME = process.env.DB_NAME || 'datn_main_db';

/** legacy: tên cũ trong bộ demo, được đổi thành username mới. */
const USERS = [
  { username: 'tien', legacy: 'tien', firstName: 'Tiến', lastName: 'Nguyễn' },
  { username: 'user1', legacy: 'demo.an', firstName: 'An', lastName: 'Nguyễn Văn' },
  { username: 'user2', legacy: 'demo.binh', firstName: 'Bình', lastName: 'Trần Thị' },
  { username: 'demo.chi', legacy: 'demo.chi', firstName: 'Chi', lastName: 'Lê Minh' },
  { username: 'demo.dung', legacy: 'demo.dung', firstName: 'Dũng', lastName: 'Phạm Quốc' },
  { username: 'demo.em', legacy: 'demo.em', firstName: 'Em', lastName: 'Hoàng Thu' },
  { username: 'demo.giang', legacy: 'demo.giang', firstName: 'Giang', lastName: 'Vũ Hương' },
  // Chỉ có trong bộ demo website (scripts/seed-demo-website.sql).
  { username: 'demo.hai', legacy: 'demo.hai', firstName: 'Hải', lastName: 'Đỗ Minh' },
  { username: 'demo.khanh', legacy: 'demo.khanh', firstName: 'Khánh', lastName: 'Bùi Gia' },
  { username: 'demo.linh', legacy: 'demo.linh', firstName: 'Linh', lastName: 'Ngô Thùy' },
];

const ok = (s) => console.log(`  \x1b[32m✓\x1b[0m ${s}`);
const skip = (s) => console.log(`  \x1b[90m·\x1b[0m ${s}`);
const warn = (s) => console.log(`  \x1b[33m!\x1b[0m ${s}`);

let adminToken = null;

async function kc(method, path, body) {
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

function psql(sql) {
  const res = spawnSync('docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', DB_NAME,
      '-v', 'ON_ERROR_STOP=1', '-At', '-F', '|'],
    { input: sql, encoding: 'utf8' });
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`psql thất bại (mã ${res.status}):\n${res.stderr || res.stdout}`);
  return res.stdout.trim();
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** keycloak_id đang có trong bảng users (ưu tiên dòng đã mang tên mới). */
function existingSub(u) {
  const out = psql(`SELECT keycloak_id FROM users WHERE username IN (${q(u.username)}, ${q(u.legacy)})
                    ORDER BY (username = ${q(u.username)}) DESC LIMIT 1;`);
  return out || null;
}

/** @returns {Promise<string>} sub của tài khoản Keycloak */
async function ensureKeycloakUser(u, wantedId) {
  const found = await kc('GET', `/users?username=${encodeURIComponent(u.username)}&exact=true`);
  if (found.length > 0) {
    const id = found[0].id;
    if (wantedId && wantedId !== id) {
      warn(`${u.username} — đã có trong Keycloak với id ${id}, KHÁC keycloak_id trong CSDL (${wantedId}). `
        + 'Xoá tài khoản Keycloak này rồi chạy lại để giữ dữ liệu demo.');
    } else {
      skip(`${u.username} — đã có trong Keycloak (${id})`);
    }
    return id;
  }

  const user = {
    ...(wantedId ? { id: wantedId } : {}),
    username: u.username,
    email: `${u.username}@datn.local`,
    firstName: u.firstName,
    lastName: u.lastName,
    enabled: true,
    emailVerified: true,
    credentials: [{ type: 'password', value: PASSWORD, temporary: false }],
    realmRoles: ['USER'],
  };
  // POST /users bỏ qua trường id; partialImport thì giữ nguyên.
  await kc('POST', '/partialImport', { ifResourceExists: 'FAIL', users: [user] });

  const created = await kc('GET', `/users?username=${encodeURIComponent(u.username)}&exact=true`);
  if (!created.length) throw new Error(`Đã import ${u.username} nhưng không tìm thấy lại`);
  ok(`${u.username} — đã tạo (${created[0].id})${wantedId ? ', giữ id cũ của ' + u.legacy : ''}`);
  return created[0].id;
}

async function ensureRealmRole(userId, roleName) {
  const assigned = await kc('GET', `/users/${userId}/role-mappings/realm`);
  if (assigned.some((r) => r.name === roleName)) return;
  const role = await kc('GET', `/roles/${encodeURIComponent(roleName)}`);
  await kc('POST', `/users/${userId}/role-mappings/realm`, [{ id: role.id, name: role.name }]);
}

/** Đổi tên dòng demo cũ (nếu có) hoặc chèn mới; giữ nguyên users.id để workspace_members vẫn khớp. */
function syncDatabase(u, sub) {
  psql(`
BEGIN;
UPDATE users SET username = ${q(u.username)}, email = ${q(u.username + '@datn.local')},
       keycloak_id = ${q(sub)}, first_name = ${q(u.firstName)}, last_name = ${q(u.lastName)},
       status = 'ACTIVE', updated_at = now()
WHERE username = ${q(u.legacy)}
  AND NOT EXISTS (SELECT 1 FROM users WHERE username = ${q(u.username)});

INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
VALUES (gen_random_uuid(), ${q(sub)}, ${q(u.username)}, ${q(u.username + '@datn.local')},
        ${q(u.firstName)}, ${q(u.lastName)}, 'ACTIVE', now(), now())
ON CONFLICT (username) DO UPDATE
    SET keycloak_id = EXCLUDED.keycloak_id, email = EXCLUDED.email, status = 'ACTIVE', updated_at = now();

INSERT INTO user_roles (user_id, role)
SELECT id, 'USER' FROM users u WHERE u.username = ${q(u.username)}
  AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'USER');
COMMIT;`);
}

async function main() {
  console.log(`Keycloak: ${KEYCLOAK} · realm ${REALM}`);
  console.log(`CSDL    : container ${DB_CONTAINER} · ${DB_NAME}\n`);
  await login();

  for (const u of USERS) {
    const wanted = existingSub(u);
    const sub = await ensureKeycloakUser(u, wanted);
    try {
      await ensureRealmRole(sub, 'USER');
    } catch (e) {
      warn(`${u.username} — không gán được realm role USER: ${e.message}`);
    }
    syncDatabase(u, sub);
  }

  console.log('\nBảng users:');
  console.log(psql(`SELECT username, email, keycloak_id, status FROM users
                    WHERE username IN (${USERS.map((u) => q(u.username)).join(', ')}) ORDER BY username;`)
    .split('\n').map((l) => '  ' + l).join('\n'));
  console.log(`\n\x1b[1mXong.\x1b[0m Đăng nhập: ${USERS.map((u) => u.username).join(', ')} — mật khẩu ${PASSWORD}`);
}

main().catch((e) => {
  console.error(`\n\x1b[31mLỗi:\x1b[0m ${e.message}`);
  process.exit(1);
});
