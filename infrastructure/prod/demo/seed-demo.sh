#!/usr/bin/env bash
# Tạo dữ liệu demo "Quản lý tiến độ" trên SERVER (production): tài khoản Keycloak + bảng users + workspace/7 dự án.
# deploy.sh gọi script này SAU KHI deploy thành công. Chạy lại bao nhiêu lần cũng được: đã có workspace demo-tien-do thì bỏ qua.
# Lỗi ở đây KHÔNG làm hỏng deploy (deploy.sh chỉ in cảnh báo).
#
#   seed-demo.sh <secrets.env> <postgres-container> [keycloak-url]
#
# Tắt: đặt SEED_DEMO=false trong secrets.env.  Mật khẩu 7 tài khoản demo: DEMO_PASSWORD trong secrets.env (mặc định 123456).
# Cần: curl, jq, docker (đều đã có trên server vì make-realm.sh / deploy.sh dùng).
set -euo pipefail

SECRETS="${1:?Cách dùng: $0 <secrets.env> <postgres-container> [keycloak-url]}"
PG="${2:?thiếu <postgres-container>}"
KC="${3:-http://127.0.0.1:8080}"; KC="${KC%/}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REALM=datn-realm

env_get() { sed -n "s/^$2=//p" "$1" | head -1 | sed -e 's/^"//' -e 's/"$//'; }
[ "$(env_get "$SECRETS" SEED_DEMO)" = false ] && { echo "== Bỏ qua dữ liệu demo (SEED_DEMO=false)"; exit 0; }
PASS="$(env_get "$SECRETS" DEMO_PASSWORD)"; PASS="${PASS:-123456}"
KC_ADMIN="$(env_get "$SECRETS" KEYCLOAK_ADMIN_USERNAME)"; KC_ADMIN_PASS="$(env_get "$SECRETS" KEYCLOAK_ADMIN_PASSWORD)"

psql_run() { docker exec -i "$PG" psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1 -At "$@"; }

if [ "$(psql_run -c "SELECT count(*) FROM workspaces WHERE slug='demo-tien-do'")" != 0 ]; then
  echo "== Dữ liệu demo đã có (workspace demo-tien-do), bỏ qua"; exit 0
fi
# Cần các bảng do work-service / identity-service tạo (Flyway V22 + ddl-auto)
[ "$(psql_run -c "SELECT count(*) FROM information_schema.columns WHERE table_name='projects' AND column_name='progress_unit'")" != 0 ] \
  || { echo "Chưa có cột projects.progress_unit (work-service chưa chạy V22)"; exit 1; }

TOKEN="$(curl -fsS --max-time 20 -d client_id=admin-cli -d grant_type=password \
  --data-urlencode "username=$KC_ADMIN" --data-urlencode "password=$KC_ADMIN_PASS" \
  "$KC/realms/master/protocol/openid-connect/token" | jq -r .access_token)"
[ -n "$TOKEN" ] && [ "$TOKEN" != null ] || { echo "Không lấy được token admin Keycloak ($KC)"; exit 1; }
kc() { curl -fsS --max-time 30 -H "Authorization: Bearer $TOKEN" "$@"; }

# username|tên|họ
USERS=$'tien|Tiến|Nguyễn\nuser1|An|Nguyễn Văn\nuser2|Bình|Trần Thị\ndemo.chi|Chi|Lê Minh\ndemo.dung|Dũng|Phạm Quốc\ndemo.em|Em|Hoàng Thu\ndemo.giang|Giang|Vũ Hương'

while IFS='|' read -r U FIRST LAST; do
  ID="$(kc "$KC/admin/realms/$REALM/users?username=$U&exact=true" | jq -r '.[0].id // empty')"
  if [ -z "$ID" ]; then
    jq -n --arg u "$U" --arg f "$FIRST" --arg l "$LAST" --arg p "$PASS" '{
        username:$u, email:($u+"@datn.local"), firstName:$f, lastName:$l, enabled:true, emailVerified:true,
        credentials:[{type:"password", value:$p, temporary:false}]}' \
      | kc -X POST -H 'Content-Type: application/json' -d @- "$KC/admin/realms/$REALM/users"
    ID="$(kc "$KC/admin/realms/$REALM/users?username=$U&exact=true" | jq -r '.[0].id')"
    echo "   + Keycloak $U ($ID)"
  fi
  ROLE="$(kc "$KC/admin/realms/$REALM/roles/USER")"
  jq -n --argjson r "$ROLE" '[{id:$r.id, name:$r.name}]' \
    | kc -X POST -H 'Content-Type: application/json' -d @- "$KC/admin/realms/$REALM/users/$ID/role-mappings/realm" || true
  # Dòng users của identity-service: khớp theo username; keycloak_id = sub để mọi bảng nghiệp vụ nối đúng
  psql_run -v u="$U" -v id="$ID" -v f="$FIRST" -v l="$LAST" <<'SQL'
INSERT INTO users (id, keycloak_id, username, email, first_name, last_name, status, created_at, updated_at)
VALUES (gen_random_uuid(), :'id', :'u', :'u' || '@datn.local', :'f', :'l', 'ACTIVE', now(), now())
ON CONFLICT (username) DO UPDATE SET keycloak_id = EXCLUDED.keycloak_id, status = 'ACTIVE', updated_at = now();
INSERT INTO user_roles (user_id, role)
SELECT id, 'USER' FROM users u WHERE u.username = :'u'
  AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'USER');
SQL
done <<< "$USERS"

echo "== Nạp workspace demo-tien-do (7 dự án)"
psql_run -v owner=tien -q < "$HERE/seed-demo-tien-do.sql" > /dev/null
echo "✅ Dữ liệu demo sẵn sàng: đăng nhập tien / user1 / user2 ... (mật khẩu: DEMO_PASSWORD, mặc định 123456)"
