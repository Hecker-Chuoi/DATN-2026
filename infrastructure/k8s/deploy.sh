#!/usr/bin/env bash
# Triển khai DATN-2026 lên k3s. CHẠY TRÊN SERVER bằng user `deployer`. Cùng cách gọi với prod/scripts/deploy.sh (bản compose).
#   data <tag>     chỉ dựng Postgres, Kafka, Redis, MinIO, Mailpit (dùng khi chuyển dữ liệu). STDIN = gói tar.gz
#   deploy <tag>   triển khai toàn bộ. STDIN = tar.gz chứa  k8s/  prod/  keycloak/
#   rollback       về bản chạy tốt ngay trước
#   check          trạng thái cụm (CI dùng để thử SSH)
# $DATN_HOME (/home/deployer/datn): secrets.env, kubeconfig, realm.json, releases/, state/
set -euo pipefail
cd /
DATN_HOME="${DATN_HOME:-/home/deployer/datn}"
export KUBECONFIG="$DATN_HOME/kubeconfig"
NS=datn
TIMEOUT="${DEPLOY_TIMEOUT:-1500}"
STATE="$DATN_HOME/state"; REL_ROOT="$DATN_HOME/releases"
read -r -a ARGS <<< "${SSH_ORIGINAL_COMMAND:-$*}"
CMD="${ARGS[0]:-}"; TAG="${ARGS[1]:-}"

die() { echo "❌ $*" >&2; exit 1; }
valid_tag() { [[ "${1:-}" =~ ^[0-9a-f]{7,40}$ ]]; }
k() { kubectl -n "$NS" "$@"; }
env_get() { sed -n "s/^$2=//p" "$1" | head -1 | sed -e 's/^"//' -e 's/"$//'; }

# render <tag> <rel> <thư-mục kustomize trong k8s/>
render() {
  local tag="$1" rel="$2" dir="$3" pub="$2/prod/public.env" sum
  sum="$(cat "$pub" "$DATN_HOME/secrets.env" | sha256sum | cut -c1-12)"
  kubectl kustomize --load-restrictor LoadRestrictionsNone "$rel/k8s/$dir" | sed \
    -e "s|__REGISTRY__|$(env_get "$pub" REGISTRY)|g" -e "s|__TAG__|$tag|g" -e "s|__CONFIG_SUM__|$sum|g" \
    -e "s|__APP_HOST__|$(env_get "$pub" APP_HOST)|g" -e "s|__SSO_HOST__|$(env_get "$pub" SSO_HOST)|g" \
    -e "s|__PGADMIN_HOST__|$(env_get "$pub" PGADMIN_HOST)|g"
}

# ConfigMap datn-env + Secret datn-secrets, datn-realm từ public.env và secrets.env
sync_config() {
  local rel="$1" pub="$1/prod/public.env" scheme app sso model
  scheme="$(env_get "$pub" SCHEME)"; app="$(env_get "$pub" APP_HOST)"; sso="$(env_get "$pub" SSO_HOST)"
  model="$(env_get "$DATN_HOME/secrets.env" AI_AGENT_MODEL)"
  k create configmap datn-env --dry-run=client -o yaml \
    --from-literal=SPRING_PROFILES_ACTIVE=prod \
    --from-literal=SPRING_CONFIG_ADDITIONAL_LOCATION=optional:file:/config/ \
    --from-literal="JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=50 -XX:+UseSerialGC -Xss512k -XX:TieredStopAtLevel=1 -XX:+ExitOnOutOfMemoryError" \
    --from-literal="APP_PUBLIC_URL=$scheme://$app" \
    --from-literal="APP_CORS_ALLOWED_ORIGINS=$scheme://$app" \
    --from-literal="APP_COOKIE_SECURE=$(env_get "$pub" COOKIE_SECURE)" \
    --from-literal="KEYCLOAK_PUBLIC_URL=$scheme://$sso" \
    --from-literal="KEYCLOAK_ISSUER_URI=$scheme://$sso/realms/datn-realm" \
    --from-literal=KEYCLOAK_JWK_SET_URI=http://keycloak:8080/realms/datn-realm/protocol/openid-connect/certs \
    --from-literal="MAIL_HOST=$(env_get "$pub" MAIL_HOST)" \
    --from-literal="MAIL_PORT=$(env_get "$pub" MAIL_PORT)" \
    --from-literal="MAIL_SMTP_AUTH=$(env_get "$pub" MAIL_SMTP_AUTH)" \
    --from-literal="MAIL_SMTP_STARTTLS=$(env_get "$pub" MAIL_SMTP_STARTTLS)" \
    --from-literal="MAIL_FROM=$(env_get "$pub" MAIL_FROM)" \
    --from-literal="GITHUB_CLIENT_ID=$(env_get "$pub" GITHUB_CLIENT_ID)" \
    --from-literal="GITHUB_REDIRECT_URI=$scheme://$app/integrations/github/callback" \
    --from-literal="GITHUB_WEBHOOK_URL=$scheme://$app/work/api/v1/work/integrations/github/webhook" \
    --from-literal="AI_AGENT_MODEL=${model:-claude-haiku-5-5}" \
    | k apply -f -
  k create secret generic datn-secrets --from-env-file=<(sed 's/\r$//' "$DATN_HOME/secrets.env") --dry-run=client -o yaml | k apply -f -
  [ -f "$DATN_HOME/realm.json" ] || "$rel/prod/scripts/make-realm.sh" \
    "$rel/keycloak/realm-export_08082026.json" "$DATN_HOME/realm.json" "$pub" "$DATN_HOME/secrets.env"
  k create secret generic datn-realm --from-file=realm.json="$DATN_HOME/realm.json" --dry-run=client -o yaml | k apply -f -
}

# Giải nén gói từ stdin vào releases/<tag>
unpack() {
  valid_tag "$TAG" || die "Cần git SHA 7–40 ký tự hex thường (nhận: '$TAG')"
  [ -t 0 ] && die "Không có gói trên stdin: tar cz -C infrastructure k8s prod keycloak | ssh ... \"$CMD <tag>\""
  [ -f "$DATN_HOME/secrets.env" ] || die "Thiếu $DATN_HOME/secrets.env"
  [ -f "$KUBECONFIG" ] || die "Thiếu $KUBECONFIG"
  mkdir -p "$STATE" "$REL_ROOT"
  REL="$REL_ROOT/$TAG"
  # Thư mục của bản docker compose (cùng tag): giải nén đè, không xoá, để còn đường quay lại compose
  [ -f "$REL/docker-compose.prod.yml" ] || rm -rf "$REL"
  mkdir -p "$REL"
  tar xz -C "$REL" || die "Không giải nén được gói"
  for f in k8s/overlays prod/public.env keycloak/realm-export_08082026.json; do
    [ -e "$REL/$f" ] || die "Gói thiếu $f"
  done
  find "$REL" -type f \( -name '*.sh' -o -name '*.env' -o -name '*.yml' -o -name '*.yaml' \) -exec sed -i 's/\r$//' {} +
  chmod +x "$REL"/prod/scripts/*.sh
}

# Báo cho monitor.sh đừng cảnh báo pod trong lúc deploy / rollback
deploying_flag() { mkdir -p "$STATE"; touch "$STATE/deploying"; trap 'rm -f "$STATE/deploying"' EXIT; }

wait_rollout() {
  local r deadline=$((SECONDS + TIMEOUT)) left
  for r in $(k get statefulset,deployment -o name); do
    left=$((deadline - SECONDS)); [ $left -gt 10 ] || left=10
    k rollout status "$r" --timeout="${left}s" || return 1
  done
}

smoke() {   # qua Service frontend (giống 127.0.0.1:3000 của bản compose)
  local ip path deadline=$((SECONDS + 180))
  ip="$(k get svc frontend -o jsonpath='{.spec.clusterIP}')"
  for path in identity/actuator/health work/actuator/health workspace/actuator/health ai/actuator/health ""; do
    until curl -fsS -o /dev/null --max-time 10 "http://$ip/$path"; do
      [ $SECONDS -lt $deadline ] || { echo "Smoke test lỗi: /$path"; return 1; }
      sleep 5
    done
    echo "   OK  /$path"
  done
}

up() {      # up <tag> <rel>   (nối bằng && vì chạy trong `if`, set -e không có tác dụng)
  local tag="$1" rel="$2" profile
  profile="$(env_get "$rel/prod/public.env" K8S_PROFILE)"; profile="${profile:-8gb}"
  echo "== Áp cấu hình ($tag, overlay $profile)" &&
  sync_config "$rel" &&
  render "$tag" "$rel" "overlays/$profile" | k apply -f - &&
  echo "== Chờ rollout (tối đa ${TIMEOUT}s)" &&
  wait_rollout
}

diagnose() {
  k get pods -o wide || true
  k get events --sort-by=.lastTimestamp | tail -20 || true
  local p
  for p in $(k get pods --no-headers | awk '{split($2,a,"/"); if (a[1]!=a[2] && $3!="Completed") print $1}'); do
    echo "---- log $p (30 dòng cuối)"; k logs "$p" --all-containers --tail=30 || true
  done
}

case "$CMD" in
  check)
    # sed -n 1p đọc hết đầu vào nên không bị SIGPIPE như `| head -1` (pipefail làm check thoát ≠ 0 ngẫu nhiên)
    kubectl version --client | sed -n 1p
    k get deployment,statefulset
    k get pods
    echo "tag đang chạy: $(cat "$STATE/current_tag" 2>/dev/null || echo '<chưa có>')"
    ;;

  data)
    unpack
    sync_config "$REL"
    render "$TAG" "$REL" base/data | k apply -f -
    wait_rollout
    echo "✅ Đã dựng tầng dữ liệu"
    ;;

  deploy)
    unpack
    deploying_flag
    PREV="$(cat "$STATE/current_tag" 2>/dev/null || true)"
    echo "== Deploy $TAG (đang chạy: ${PREV:-<chưa có>})"
    if up "$TAG" "$REL" && smoke; then
      if [ -n "$PREV" ] && [ "$PREV" != "$TAG" ]; then echo "$PREV" > "$STATE/previous_tag"; fi
      echo "$TAG" > "$STATE/current_tag"; ln -sfn "$REL" "$DATN_HOME/current"
      keep="$(cat "$STATE/previous_tag" 2>/dev/null || true)"
      ls -1t "$REL_ROOT" | tail -n +6 | while read -r d; do
        [ "$d" = "$TAG" ] || [ "$d" = "$keep" ] || [ -f "$REL_ROOT/$d/docker-compose.prod.yml" ] || rm -rf "${REL_ROOT:?}/$d"
      done
      echo "✅ DATN-2026@$TAG đã chạy ($(env_get "$REL/prod/public.env" SCHEME)://$(env_get "$REL/prod/public.env" APP_HOST))"
    else
      echo "❌ Deploy $TAG lỗi — chẩn đoán:"; diagnose
      if [ -n "$PREV" ] && [ "$PREV" != "$TAG" ] && [ -d "$REL_ROOT/$PREV/k8s" ]; then
        echo "== Rollback về $PREV (migration DB đã chạy KHÔNG được hoàn tác)"
        if up "$PREV" "$REL_ROOT/$PREV"; then echo "↩️  Đã về $PREV"; else echo "Rollback cũng lỗi: kiểm tra tay"; fi
      fi
      exit 1
    fi
    ;;

  rollback)
    PREV="$(cat "$STATE/previous_tag" 2>/dev/null || true)"
    if ! valid_tag "$PREV" || [ ! -d "$REL_ROOT/$PREV/k8s" ]; then die "Không có bản Kubernetes trước để rollback"; fi
    CUR="$(cat "$STATE/current_tag")"
    deploying_flag
    up "$PREV" "$REL_ROOT/$PREV"; smoke
    echo "$CUR" > "$STATE/previous_tag"; echo "$PREV" > "$STATE/current_tag"; ln -sfn "$REL_ROOT/$PREV" "$DATN_HOME/current"
    echo "✅ Đang chạy $PREV"
    ;;

  *) die "Lệnh không hợp lệ: '${CMD}'. Dùng: data <tag> | deploy <tag> | rollback | check" ;;
esac
