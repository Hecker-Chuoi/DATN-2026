#!/usr/bin/env bash
# Giám sát bên trong server, gửi cảnh báo về Discord. Cron của user `deployer` chạy 5 phút một lần:
#   */5 * * * * /home/deployer/monitor.sh >> /home/deployer/datn/monitor.log 2>&1
# Cấu hình $DATN_HOME/monitor.env (quyền 600):  DISCORD_WEBHOOK=...   và tuỳ chọn  DISCORD_MENTION=<id role cần tag khi 🔴>
# Chỉ báo khi trạng thái THAY ĐỔI (mới hỏng, nặng lên, đã hồi phục). Dùng: monitor.sh [test]
set -uo pipefail
PATH="$PATH:/usr/local/bin"   # cron không có sẵn thư mục chứa kubectl của k3s
DATN_HOME="${DATN_HOME:-/home/deployer/datn}"
export KUBECONFIG="${KUBECONFIG:-$DATN_HOME/kubeconfig}"
STATE="$DATN_HOME/state/alerts"; mkdir -p "$STATE"
env_get() { sed -n "s/^$1=//p" "$DATN_HOME/monitor.env" 2>/dev/null | head -1 | tr -d '\r"'; }
WEBHOOK="$(env_get DISCORD_WEBHOOK)"; MENTION="$(env_get DISCORD_MENTION)"
[ -n "$WEBHOOK" ] || { echo "Thiếu DISCORD_WEBHOOK trong $DATN_HOME/monitor.env"; exit 1; }
k() { kubectl -n datn --request-timeout=20s "$@"; }

send() {   # send <nội dung> [tag=1]
  local text="**[$(hostname)]** $1" roles='[]'
  if [ "${2:-0}" = 1 ] && [ -n "$MENTION" ]; then text="<@&$MENTION> $text"; roles="[\"$MENTION\"]"; fi
  jq -n --arg c "${text:0:1900}" --argjson r "$roles" '{content:$c, allowed_mentions:{parse:[], roles:$r}}' \
    | curl -fsS --max-time 15 -H 'Content-Type: application/json' -d @- "$WEBHOOK" > /dev/null
}

[ "${1:-}" = test ] && { send "🟢 Thử cảnh báo: script giám sát đã kết nối Discord."; exit $?; }

declare -A SEEN
# alert <khoá> <mức 1=🟡 2=🔴> <nội dung>. Chỉ ghi trạng thái khi gửi được, lỗi mạng thì lần sau gửi lại.
alert() {
  local key="$1" level="$2" msg="$3" file="$STATE/$1" old=0 icon=🟡 tag=0
  SEEN[$key]=1; rm -f "$file.ok"
  [ -f "$file" ] && old="$(head -1 "$file")"
  [ "$level" -gt "$old" ] || return 0
  [ "$level" = 2 ] && { icon=🔴; tag=1; }
  send "$icon $msg" "$tag" && printf '%s\n%s\n' "$level" "$msg" > "$file"
}

# ── Ổ đĩa ──
disk="$(df --output=pcent / | tail -1 | tr -dc '0-9')"
if   [ "$disk" -ge 90 ]; then alert disk 2 "Ổ đĩa đã dùng ${disk}% (ngưỡng 90%)"
elif [ "$disk" -ge 80 ]; then alert disk 1 "Ổ đĩa đã dùng ${disk}% (ngưỡng 80%)"
fi

# ── RAM: trên 90% ba lần liên tiếp (15 phút) ──
ram="$(free | awk '/^Mem:/ {printf "%d", ($2-$7)*100/$2}')"
cnt_file="$DATN_HOME/state/ram_count"; cnt=0
if [ "$ram" -ge 90 ]; then cnt=$(( $(cat "$cnt_file" 2>/dev/null || echo 0) + 1 )); fi
echo "$cnt" > "$cnt_file"
[ "$cnt" -ge 3 ] && alert ram 1 "RAM đã dùng ${ram}% suốt 15 phút"

# ── Cụm Kubernetes ──
deploying=0   # deploy.sh tạo file này; quá 45 phút coi như sót lại
[ -n "$(find "$DATN_HOME/state/deploying" -mmin -45 2>/dev/null)" ] && deploying=1
# Vừa khởi động máy: cả cụm cần khoảng 8-10 phút mới lên đủ, coi như đang deploy trong 15 phút đầu
read -r up _ < /proc/uptime 2>/dev/null || up=999999
[ "${up%.*}" -lt 900 ] && deploying=1

cluster_ok=1
if ! pods="$(k get pods -o json 2>/dev/null)"; then
  cluster_ok=0; alert cluster 2 "Không gọi được Kubernetes (k3s dừng hoặc treo)"
elif [ "$deploying" = 0 ]; then
  # Gộp theo app (không theo tên pod, vì tên đổi mỗi lần tạo lại)
  while IFS=$'\t' read -r key level msg; do
    [ -n "$key" ] && alert "$key" "$level" "$msg"
  done < <(jq -r '
    def age: now - (. | fromdateiso8601);
    .items[] | select(.status.phase != "Succeeded") | (.metadata.labels.app // .metadata.name) as $app
    | select(.metadata.labels."batch.kubernetes.io/job-name" == null)
    | ((.status.containerStatuses // [])[]
        | (if (.state.waiting.reason // "") | test("CrashLoopBackOff|ImagePullBackOff")
             then "pod-\($app)\t2\t\($app): \(.state.waiting.reason) (đã khởi động lại \(.restartCount) lần)" else empty end),
          (if .lastState.terminated.reason == "OOMKilled" and (.lastState.terminated.finishedAt | age) < 900
             then "oom-\($app)\t2\t\($app): hết RAM (OOMKilled)" else empty end)),
      (.status.conditions // [] | .[] | select(.type == "Ready" and .status != "True" and (.lastTransitionTime | age) > 300)
        | "notready-\($app)\t1\t\($app): chưa sẵn sàng quá 5 phút")
  ' <<< "$pods")
fi

if [ "$cluster_ok" = 1 ]; then
  # ── Sao lưu 02:00: quá 26 giờ không có lần thành công ──
  cj="$(k get cronjob backup-postgres -o json 2>/dev/null || true)"
  if [ -n "$cj" ] && jq -e '.status as $s | $s.lastScheduleTime != null and
        (if $s.lastSuccessfulTime then (now - ($s.lastSuccessfulTime | fromdateiso8601)) > 93600
         else (now - ($s.lastScheduleTime | fromdateiso8601)) > 3600 end)' <<< "$cj" > /dev/null; then
    alert backup 1 "Sao lưu database không thành công hơn 1 ngày (xem: kubectl -n datn get jobs)"
  fi
  # ── Chứng chỉ HTTPS còn dưới 14 ngày = tự gia hạn đã hỏng ──
  crt="$(k get secret datn-tls -o jsonpath='{.data.tls\.crt}' 2>/dev/null | base64 -d 2>/dev/null || true)"
  if [ -n "$crt" ] && ! openssl x509 -checkend $((14 * 86400)) -noout <<< "$crt" > /dev/null; then
    alert cert 1 "Chứng chỉ HTTPS còn dưới 14 ngày"
  fi
fi

# ── Hồi phục: khoá không còn lỗi ở HAI lần liên tiếp (pod CrashLoop có lúc trông như đang chạy) ──
for file in "$STATE"/*; do
  [ -f "$file" ] || continue
  case "$file" in *.ok) continue ;; esac
  key="${file##*/}"
  [ -n "${SEEN[$key]:-}" ] && continue
  # Không kiểm tra được thì không kết luận là đã hồi phục
  case "$key" in
    pod-*|oom-*|notready-*) { [ "$cluster_ok" = 1 ] && [ "$deploying" = 0 ]; } || continue ;;
    backup|cert) [ "$cluster_ok" = 1 ] || continue ;;
  esac
  if [ ! -f "$file.ok" ]; then touch "$file.ok"; continue; fi
  send "🟢 Đã hồi phục: $(sed -n 2p "$file")" && rm -f "$file" "$file.ok"
done
