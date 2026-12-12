# Triển khai DATN-2026 bằng Kubernetes (k3s)

Chuyển server `datn_server` (`i-092c0df1e4ce0d95a`, Elastic IP `16.179.211.188`) từ docker compose sang Kubernetes. Tên miền, image Docker Hub, `secrets.env`, `public.env`, cấu hình Spring profile `prod` và GitHub Actions **giữ nguyên**.

> **Trạng thái (12/12/2026):** đã làm thật B2 → B6 trên server với bản `062e042`: dữ liệu chuyển đủ, HTTPS hoạt động, reboot tự chạy lại. B7 xong: GitHub Actions deploy `90e07b8` lên k8s, work-service 2 bản, cả hai cùng nghe kênh Redis `datn:work:realtime`. Phần C (Discord): C4 đã bật trên server, C2 và C3 (cách 2) đã viết vào workflow.

---

# PHẦN A. KẾ HOẠCH

## A1. Lựa chọn công nghệ

| Hạng mục | Chọn | Lý do |
|---|---|---|
| Bản Kubernetes | **k3s**, 1 node | Nhẹ; có sẵn Traefik, cân bằng tải (ServiceLB), metrics-server, lưu trữ `local-path`, NetworkPolicy |
| Ingress | **Traefik** (đi kèm k3s) | Không phải cài thêm; `ingress-nginx` đã ngừng bảo trì từ 03/2026 |
| HTTPS | **cert-manager** + Let's Encrypt | Tự xin và gia hạn, thay Nginx + certbot trên máy chủ |
| Đóng gói manifest | **Kustomize** (có sẵn trong `kubectl`) | Không cần Helm; 2 cấu hình 8 GB / 16 GB dùng chung một bộ gốc |
| CI/CD | GitHub Actions như cũ | Chỉ đổi 1 dòng `tar` và thay `deploy.sh` trên server |

## A2. Kiến trúc

```
Internet ──80/443──> Traefik (Ingress, TLS)
                       ├─ app.…      ──> Service frontend ──> pod frontend ×2
                       │                    └─> Service api-gateway ×2 ──> identity ×2, work ×2,
                       │                                                   workspace, notification, ai
                       ├─ sso.…      ──> Service keycloak ×1
                       └─ pgadmin.…  ──> Service pgadmin ×1
Trong cụm: postgres, kafka, redis, minio, mailpit (mỗi thứ ×1, có PVC nếu cần giữ dữ liệu)
```

Cân bằng tải ở 2 tầng: Traefik chia request giữa các pod frontend; Service ClusterIP chia kết nối giữa các pod backend.

## A3. Số replica

| Thành phần | 8 GB (server hiện tại) | 16 GB | Ghi chú |
|---|---|---|---|
| frontend, api-gateway | 2 | 2 → 4 (HPA) | không trạng thái |
| identity-service | 2 | 2 | |
| work-service | 2 | 2 | **cần bản vá realtime** (B7) |
| workspace-service, notification-service | 1 | 2 | notification đã hỗ trợ nhiều bản qua Redis |
| ai-service | 1 | 1 | khoá hội thoại nằm trong bộ nhớ, 2 bản có thể chạy một hành động hai lần |
| postgres, kafka, redis, minio, keycloak, pgadmin, mailpit | 1 | 1 | có trạng thái; nhân bản cần cụm riêng |

## A4. RAM

Server hiện tại là `m7i-flex.large` (2 vCPU / 8 GiB). Cột 8 GB là **số đo thật** ngay sau khi deploy, chưa có tải người dùng; cột 16 GB là ước tính.

| | 8 GB (đo) | 16 GB (ước tính) |
|---|---|---|
| Pod đang chạy | 9 JVM Spring Boot + hạ tầng | 11 JVM + hạ tầng |
| RAM các pod + k3s | ≈ 5,0 GB (66%) | ≈ 6 GB |
| Còn khả dụng | ≈ 2,6 GB | ≈ 9 GB |

Mỗi JVM dùng khoảng 150–370 MB lúc rảnh. CPU lúc rảnh dưới 10%.

**Kế hoạch mặc định: chạy trên server hiện tại với cấu hình `8gb`** (đã chạy được). Nếu tài khoản AWS cho phép `m7i-flex.xlarge` (4 vCPU / 16 GiB, giá theo giờ khoảng gấp đôi) thì nên đổi để mọi service đủ 2 bản; trước đây tài khoản bị giới hạn ở cỡ 2 vCPU / 8 GB nên có thể không đổi được. Đổi loại khi instance đang **Stopped**; Elastic IP và ổ đĩa giữ nguyên.

## A5. Các giai đoạn

| # | Việc | Bước | Web ngừng |
|---|---|---|---|
| 1 | Chuẩn bị, sao lưu | B1–B2 | có (từ B2) |
| 2 | Dựng k3s, cert-manager, quyền cho `deployer` | B3–B4 | có |
| 3 | Chuyển dữ liệu, deploy bằng tay | B5 | có |
| 4 | Kiểm tra replica, cân bằng tải | B6 | không |
| 5 | Vá realtime, nối lại GitHub Actions | B7 | không |
| 6 | Thông báo Discord: CI/CD, web ngừng, sự cố trong server | C1–C5 | không |

## A6. Giới hạn cần biết

- **1 node:** replica giúp chịu được pod lỗi và cập nhật không gián đoạn, **không** chịu được hỏng cả server.
- Trên cấu hình 8 GB, service chỉ có 1 bản sẽ ngừng vài phút mỗi lần deploy.
- Rollback không hoàn tác migration database.
- Quay về docker compose được (B9), nhưng dữ liệu ghi sau khi chuyển sẽ không theo về.

---

# PHẦN B. HƯỚNG DẪN

**Ký hiệu:** 🪟 Git Bash trên Windows · 🐧 phiên SSH trên server

🪟 Mỗi cửa sổ Git Bash mới:

```bash
cd /d/DATN-2026
KEY=~/.ssh/datn-ec2-key.pem
IP=16.179.211.188
```

## B0. Các file đã chuẩn bị

```
infrastructure/k8s/
  cluster/          namespace, quyền deployer, cấu hình Traefik, ClusterIssuer   (cài 1 lần)
  base/data/        postgres, kafka, redis, minio, mailpit
  base/platform/    keycloak, pgadmin, CronJob sao lưu
  base/apps/        6 service Spring Boot + frontend
  base/edge/        Ingress, chuyển HTTP→HTTPS, NetworkPolicy
  overlays/8gb|16gb số replica, PodDisruptionBudget, HPA
  deploy.sh         data | deploy | rollback | check
  monitor.sh        cảnh báo Discord (phần C)
docs/cicd/deploy_kubernetes/work-service-realtime.patch
```

Tên Service trong Kubernetes **trùng tên service trong compose** (`postgres`, `keycloak`, `api-gateway`…), nên `prod/spring/*/application-prod.yaml` dùng lại nguyên.

## B1. Chuẩn bị

1. AWS: (tuỳ chọn, nếu tài khoản cho phép) **Actions → Instance settings → Change instance type → `m7i-flex.xlarge`**. Sau đó **Start instance**.
2. AWS: tạo **snapshot ổ đĩa** (Storage → Volume → Create snapshot). Đây là đường lui chắc nhất.
3. Security Group giữ nguyên 22, 80, 443. **Không** mở 6443.
4. Nếu chọn 16 GB: thêm dòng `K8S_PROFILE=16gb` vào `infrastructure/prod/public.env`. Không thêm thì chạy `8gb`.
5. 🪟 Vào server `ssh -i $KEY ubuntu@$IP`, rồi 🐧 ghi lại tag đang chạy:

```bash
sudo cat /home/deployer/datn/state/current_tag     # ghi lại, dùng ở B5
df -h /                                            # cần trống ít nhất ~15 GB
# Số dòng để đối chiếu sau khi chuyển (users|workspaces|projects|work_items)
docker exec datn-postgres-1 psql -U postgres -d datn_main_db -Atc "select (select count(*) from users),(select count(*) from workspaces),(select count(*) from projects),(select count(*) from work_items)"
```

## B2. Sao lưu và dừng bản compose 🐧

Web ngừng từ đây.

```bash
cd /      # user deployer không đọc được /home/ubuntu, đứng ở đó một số lệnh sẽ lỗi
stop_svc() { for s in "$@"; do docker ps -q --filter label=com.docker.compose.project=datn \
  --filter label=com.docker.compose.service=$s | xargs -r docker stop; done; }

# Dừng nơi ghi dữ liệu trước, để bản sao lưu nhất quán
stop_svc frontend api-gateway identity-service work-service workspace-service notification-service ai-service keycloak pgadmin

sudo -u deployer /home/deployer/datn/current/prod/scripts/backup-postgres.sh
sudo ls -lh /home/deployer/datn/backups | tail -4

docker ps -q --filter label=com.docker.compose.project=datn | xargs -r docker stop
sudo tar czf /home/ubuntu/truoc-k8s.tar.gz \
  /var/lib/docker/volumes/datn_minio_data/_data /home/deployer/datn/backups /home/deployer/datn/secrets.env /home/deployer/datn/realm.json
sudo chown ubuntu /home/ubuntu/truoc-k8s.tar.gz
```

🪟 Tải bản sao lưu về máy (chứa mật khẩu, để trong `secret/`):

```bash
scp -i $KEY ubuntu@$IP:truoc-k8s.tar.gz secret/
```

🐧 Tắt Nginx, certbot và cron sao lưu cũ (Traefik sẽ dùng cổng 80/443):

```bash
sudo systemctl disable --now nginx certbot.timer
( sudo -u deployer crontab -l 2>/dev/null | grep -v backup-postgres ) | sudo -u deployer crontab -
```

## B3. Cài k3s và cert-manager 🐧

Bản đã chạy: k3s `v1.37.3+k3s1`, cert-manager `v1.21.0`.

```bash
# Tường lửa: cho mạng nội bộ của pod và service
sudo ufw allow from 10.42.0.0/16 to any
sudo ufw allow from 10.43.0.0/16 to any
sudo ufw route allow from 10.42.0.0/16
sudo ufw route allow to 10.42.0.0/16

curl -sfL https://get.k3s.io | INSTALL_K3S_CHANNEL=stable sh -s - --write-kubeconfig-mode 600

sudo k3s kubectl get nodes                 # STATUS = Ready
sudo k3s kubectl get pods -A               # sau ~1 phút: coredns, traefik, metrics-server, local-path, svclb-traefik Running

# cert-manager (xem bản mới hơn tại github.com/cert-manager/cert-manager/releases)
sudo k3s kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.21.0/cert-manager.yaml
sudo k3s kubectl -n cert-manager rollout status deploy/cert-manager-webhook --timeout=5m
```

## B4. Namespace, Traefik, chứng chỉ, quyền deploy

🪟

```bash
ssh -i $KEY ubuntu@$IP 'rm -rf /tmp/cluster /tmp/deploy.sh'     # chạy lại lần 2 thì scp không lồng thư mục
scp -i $KEY -r infrastructure/k8s/cluster infrastructure/k8s/deploy.sh ubuntu@$IP:/tmp/
```

🐧

```bash
sed -i 's/\r$//' /tmp/cluster/*.yaml /tmp/deploy.sh
sudo k3s kubectl apply -f /tmp/cluster/namespace.yaml
sudo k3s kubectl apply -f /tmp/cluster/

# kubeconfig cho user deployer: chỉ có quyền trong namespace datn
TOKEN=$(sudo k3s kubectl -n datn get secret deployer-token -o jsonpath='{.data.token}' | base64 -d)
CA=$(sudo k3s kubectl -n datn get secret deployer-token -o jsonpath='{.data.ca\.crt}')
( umask 077; cat > /tmp/kubeconfig <<EOF
apiVersion: v1
kind: Config
clusters: [{ name: datn, cluster: { server: "https://127.0.0.1:6443", certificate-authority-data: "$CA" } }]
users: [{ name: deployer, user: { token: "$TOKEN" } }]
contexts: [{ name: datn, context: { cluster: datn, user: deployer, namespace: datn } }]
current-context: datn
EOF
)
sudo install -o deployer -g deployer -m 600 /tmp/kubeconfig /home/deployer/datn/kubeconfig && rm /tmp/kubeconfig

# Thay deploy.sh, giữ bản compose để quay lại
[ -f /home/deployer/deploy-compose.sh ] || sudo cp /home/deployer/deploy.sh /home/deployer/deploy-compose.sh
sudo install -m 755 -o root -g root /tmp/deploy.sh /home/deployer/deploy.sh
sudo -u deployer /home/deployer/deploy.sh check      # chưa có deployment, không báo lỗi quyền
```

## B5. Chuyển dữ liệu và deploy lần đầu

### B5.1 Dựng tầng dữ liệu

🪟 `TAG` là giá trị ghi ở B1 (image đã có trên Docker Hub):

```bash
TAG=<tag đang chạy>
tar cz -C infrastructure k8s prod keycloak \
  | ssh -i $KEY -o ServerAliveInterval=30 ubuntu@$IP "sudo -u deployer /home/deployer/deploy.sh data $TAG"
```

### B5.2 Khôi phục Postgres 🐧

Phải làm **trước** khi Keycloak và các service khởi động.

```bash
for db in datn_main_db keycloak; do
  F=$(sudo sh -c "ls -1t /home/deployer/datn/backups/$db-*.dump | head -1")
  echo "== $db <- $F"
  sudo cat "$F" | sudo k3s kubectl -n datn exec -i postgres-0 -- pg_restore -U postgres -d $db --clean --if-exists
done
sudo k3s kubectl -n datn exec postgres-0 -- psql -U postgres -d datn_main_db -c "select count(*) from users"
```

Đối chiếu với số dòng ghi ở B1 (lần chạy thật: `18|6|33|696`, `pg_restore` không cảnh báo). Kiểm tra cả bốn cột:

```bash
sudo k3s kubectl -n datn exec postgres-0 -- psql -U postgres -d datn_main_db -Atc "select (select count(*) from users),(select count(*) from workspaces),(select count(*) from projects),(select count(*) from work_items)"
```

### B5.3 Khôi phục file đính kèm (MinIO) 🐧

```bash
sudo k3s kubectl -n datn scale statefulset minio --replicas=0
sudo k3s kubectl -n datn wait --for=delete pod/minio-0 --timeout=2m
DST=$(sudo sh -c 'ls -d /var/lib/rancher/k3s/storage/pvc-*_datn_data-minio-0')
sudo cp -a /var/lib/docker/volumes/datn_minio_data/_data/. "$DST"/
sudo k3s kubectl -n datn scale statefulset minio --replicas=1
```

### B5.4 Deploy toàn bộ

🪟

```bash
tar cz -C infrastructure k8s prod keycloak \
  | ssh -i $KEY -o ServerAliveInterval=30 ubuntu@$IP "sudo -u deployer /home/deployer/deploy.sh deploy $TAG"
```

Lần chạy thật mất khoảng 8 phút (identity → work → workspace khởi động nối tiếp nhau); script chờ tối đa 25 phút. Theo dõi ở cửa sổ SSH khác:

```bash
watch -n 5 'sudo k3s kubectl -n datn get pods'
```

Xong khi thấy `✅ DATN-2026@… đã chạy`. Cảnh báo `Startup probe failed` trong `get events` lúc này là bình thường (JVM chưa mở cổng).

Nếu chưa làm B7, hạ work-service còn 1 bản để bình luận realtime không bị mất (🐧):

```bash
sudo k3s kubectl -n datn scale deploy work-service --replicas=1
```

### B5.5 Chứng chỉ HTTPS 🐧

```bash
sudo k3s kubectl -n datn get certificate          # datn-tls READY = True
curl -sI https://app.16-179-211-188.sslip.io/ | head -1
curl -sI http://app.16-179-211-188.sslip.io/  | head -1     # 301 hoặc 308
```

Chưa `True`: `sudo k3s kubectl -n datn describe challenge`.

## B6. Kiểm tra

### B6.1 Chức năng

1. Mở `https://app.16-179-211-188.sslip.io`, đăng nhập tài khoản cũ, mở dự án, tải một file đính kèm cũ.
2. Upload file mới, đăng ký tài khoản mới, hỏi trợ lý AI.
3. Admin Console `https://sso.…/admin/`, pgAdmin `https://pgadmin.…` (mật khẩu như cũ).
4. Mailpit, 🪟 giữ cửa sổ rồi mở `http://localhost:18025`:
   ```bash
   ssh -i $KEY -L 18025:127.0.0.1:8025 ubuntu@$IP "sudo k3s kubectl -n datn port-forward svc/mailpit 8025:8025"
   ```

WebSocket qua Traefik (🪟, cả hai phải trả `101`):

```bash
for p in notification/ws work/ws-work; do
  curl -s -o /dev/null --http1.1 --max-time 8 -w "$p %{http_code}\n" -H "Connection: Upgrade" -H "Upgrade: websocket" \
    -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
    -H "Origin: https://app.16-179-211-188.sslip.io" https://app.16-179-211-188.sslip.io/$p
done
```

### B6.2 Replica và cân bằng tải 🐧

```bash
alias k='sudo k3s kubectl -n datn'
k get deploy                                        # READY đúng bảng A3
k get endpointslices                                # api-gateway, frontend... có 2 địa chỉ
k get ingress,pdb,hpa
k top pods; sudo k3s kubectl top node; free -h      # kiểm tra còn RAM
```

**Thử tự phục hồi và không gián đoạn.** Cửa sổ 1 (🪟):

```bash
while true; do curl -s -o /dev/null -w "%{http_code} " https://app.16-179-211-188.sslip.io/identity/actuator/health; sleep 1; done
```

Cửa sổ 2 (🐧):

```bash
k delete pod $(k get pods -l app=api-gateway -o name | head -1 | cut -d/ -f2)
k rollout restart deploy/identity-service
```

Mong đợi: cửa sổ 1 toàn `200` (lần chạy thật: 103/103), pod bị xoá được tạo lại.

### B6.3 Sao lưu 🐧

```bash
k create job --from=cronjob/backup-postgres backup-thu
k wait --for=condition=complete job/backup-thu --timeout=3m && k logs job/backup-thu
k delete job backup-thu       # không xoá thì lần thử sau báo trùng tên
```

Bản sao lưu nằm cùng ổ đĩa với dữ liệu; định kỳ tạo snapshot EBS hoặc chép về máy.

### B6.4 Reboot (giống Stop / Start instance) 🐧

```bash
sudo reboot
```

Không cần thao tác gì: k3s tự chạy, container compose cũ vẫn đứng yên, Nginx vẫn tắt. Lần chạy thật web trở lại sau **khoảng 8 phút**. Mỗi pod có 1 `RESTARTS` (frontend có thể 2 vì khởi động trước khi DNS nội bộ sẵn sàng): bình thường.

## B7. Vá realtime và nối lại GitHub Actions

**Vì sao cần vá:** work-service đẩy bình luận realtime bằng broker trong bộ nhớ. Với 2 bản, người nối vào pod A không nhận được thay đổi do pod B xử lý. Bản vá cho tín hiệu đi qua Redis Pub/Sub (cách notification-service đang làm); chạy 1 bản hay ở máy dev thì hành vi không đổi.

Trước khi vá, work-service đang được hạ còn 1 bản (B5.4). Lần deploy đầu tiên qua Actions có bản vá sẽ tự đưa về 2 bản.

Từ lúc chuyển sang k8s tới khi xong B7, **đừng push vào `main`**: workflow cũ gửi gói không có `k8s/`, `deploy.sh` mới sẽ từ chối (web không bị ảnh hưởng, chỉ lượt chạy bị đỏ).

🪟

```bash
git apply docs/cicd/deploy_kubernetes/work-service-realtime.patch
```

Sửa `.github/workflows/ci-cd.yml`, bước **Deploy**:

```diff
-          tar cz -C infrastructure docker-compose.prod.yml prod keycloak \
+          tar cz -C infrastructure k8s prod keycloak \
```

Trước khi commit, kiểm tra không có file nào trong `infrastructure/k8s/` bị git bỏ qua: `git ls-files --others -i --exclude-standard infrastructure/k8s` phải in rỗng. `.gitignore` gốc có dòng `data/` nên từng loại mất cả `k8s/base/data/` (bước Deploy báo đỏ, server giữ bản cũ); `infrastructure/k8s/base/.gitignore` (`!data/`) sửa việc này.

Nếu bước **Build + push 7 image** lỗi thì server chưa bị đụng tới: mở log của bước đó, rồi **Re-run failed jobs**. Nếu bước **Deploy** lỗi, `deploy.sh` tự về bản trước; khi bản trước chưa có bản vá realtime thì hạ lại work-service còn 1 bản.

Commit bản vá, `infrastructure/k8s/`, workflow (và `public.env` nếu đã sửa), push `develop`, merge vào `main`. Actions test → build 7 image → gọi `deploy.sh` mới → kiểm tra HTTPS. Secret trên GitHub **không đổi**.

Kiểm tra realtime: mở cùng một công việc ở 2 trình duyệt, 2 tài khoản; bình luận bên này phải hiện bên kia. Thử vài công việc khác nhau.

## B8. Vận hành hằng ngày 🐧

| Việc | Lệnh (`k` = `sudo k3s kubectl -n datn`) |
|---|---|
| Xem log mọi bản | `k logs -l app=work-service --prefix --tail=100 -f` |
| Vì sao pod lỗi | `k describe pod <tên>` · `k get events --sort-by=.lastTimestamp` |
| Đổi số bản tạm thời | `k scale deploy api-gateway --replicas=3` (lần deploy sau trở lại theo overlay) |
| Rollback | `sudo -u deployer /home/deployer/deploy.sh rollback` |
| Sau Stop / Start instance | không cần làm gì, chờ khoảng 8 phút |
| Đổi mật khẩu / `secrets.env` | sửa file rồi deploy lại (app tự khởi động lại; mật khẩu Postgres, Keycloak phải đổi thêm trong chính nó) |

### Lỗi thường gặp

| Triệu chứng | Xử lý |
|---|---|
| Pod `Pending`, `Insufficient memory` | Đổi sang 16 GB, hoặc giảm replica trong `overlays/8gb` |
| `OOMKilled` | Tăng `limits.memory` của service đó trong `base/apps/apps.yaml` |
| Pod đứng ở `Init:0/1` | Đang chờ phụ thuộc: `k logs <pod> -c wait-deps`, xem phụ thuộc đó |
| `ImagePullBackOff` | Sai tag hoặc image chưa push |
| 404 trên HTTPS | `k get ingress`; host phải khớp `public.env` |
| Chứng chỉ không cấp | Cổng 80 phải mở cho `0.0.0.0/0`; `k describe challenge` |

**Không chạy** `kubectl delete namespace datn`, `kubectl delete pvc` hoặc `k3s-uninstall.sh`: mất dữ liệu.

## B9. Quay về docker compose (khi k8s không ổn) 🐧

```bash
sudo /usr/local/bin/k3s-killall.sh
sudo systemctl disable k3s
sudo cp /home/deployer/deploy-compose.sh /home/deployer/deploy.sh
docker ps -aq --filter label=com.docker.compose.project=datn | xargs -r docker start
sudo systemctl enable --now nginx certbot.timer
```

`deploy.sh` giữ nguyên thư mục release của bản compose (container cũ đang mount file trong đó), nên `docker start` chạy được.

Trả lại dòng `tar` trong workflow nếu đã đổi. Khi k8s đã ổn định vài ngày, dọn đĩa bằng `docker image prune -a`; **giữ volume `datn_*`** đến khi chắc chắn không quay lại.

---

# PHẦN C. THÔNG BÁO DISCORD

Làm sau khi phần B đã chạy ổn. Mức: 🔴 xử lý ngay · 🟡 xem trong ngày · 🟢 để biết.

| Nguồn | Chạy ở | Báo khi | Kênh |
|---|---|---|---|
| CI/CD (C2) | GitHub Actions | deploy lỗi / đã rollback 🔴 · test, build lỗi 🟡 · deploy xong 🟢 | `#deploy` |
| Web ngừng (C3) | dịch vụ ngoài server | `app.…` hoặc `sso.…` không truy cập được 🔴 · hồi phục 🟢 | `#canh-bao` |
| Trong server (C4) | cron + `monitor.sh` | xem bảng dưới | `#canh-bao` |

`monitor.sh` kiểm tra 5 phút một lần:

| Trường hợp | Mức |
|---|---|
| Không gọi được Kubernetes | 🔴 |
| Pod `CrashLoopBackOff`, `ImagePullBackOff`, `OOMKilled` | 🔴 |
| Ổ đĩa ≥ 90% | 🔴 |
| Ổ đĩa ≥ 80% · RAM ≥ 90% suốt 15 phút | 🟡 |
| Pod không `Ready` quá 5 phút | 🟡 |
| Sao lưu database hơn 1 ngày không thành công | 🟡 |
| Chứng chỉ HTTPS còn dưới 14 ngày | 🟡 |

Script chỉ báo khi trạng thái thay đổi, báo "đã hồi phục" sau 2 lần kiểm tra sạch, và bỏ qua lỗi pod trong lúc `deploy.sh` đang chạy hoặc trong **15 phút đầu sau khi máy khởi động**. Dùng cron của máy chủ thay vì CronJob trong k3s để **k3s chết vẫn báo được**. Cả server sập thì C3 báo.

## C1. Tạo webhook Discord

1. Tạo 2 kênh `#deploy` và `#canh-bao`.
2. Mỗi kênh: **Edit Channel → Integrations → Webhooks → New Webhook → Copy Webhook URL**.
3. (Tuỳ chọn) Muốn 🔴 tag một nhóm: bật **User Settings → Advanced → Developer Mode**, rồi **Server Settings → Roles → chuột phải role → Copy Role ID**.

URL webhook là bí mật (ai có đều gửi được tin vào kênh): **không commit**, không dán vào log.

## C2. CI/CD → `#deploy`

GitHub → Settings → Secrets and variables → Actions:

| Loại | Tên | Giá trị |
|---|---|---|
| Secret | `DISCORD_WEBHOOK_DEPLOY` | URL webhook của `#deploy` |
| Variable (tuỳ chọn) | `DISCORD_MENTION` | Role ID |

**Chỉ đổi tài liệu thì không chạy CI/CD.** Trong phần `on:` của `ci-cd.yml`, cả `push` lẫn `pull_request` có:

```
    paths-ignore:
      - "docs/**"
      - "**.md"
      - ".gitignore"
```

Lượt push chỉ gồm các file này không test, không build, không deploy, không báo Discord. Cần deploy thì bấm **Run workflow**. Nếu sau này bật bắt buộc check cho PR vào `main` thì bỏ khối này ở `pull_request`, không thì PR tài liệu sẽ treo.

Sửa tiếp `.github/workflows/ci-cd.yml` ba chỗ.

**1.** Trong job `deploy`, thêm `outputs` ngay dưới dòng `timeout-minutes: 75`:

```yaml
    outputs:
      outcome: ${{ steps.ssh.outputs.outcome }}
```

**2.** Thay toàn bộ step `Deploy` (để biết có rollback hay không):

```yaml
      - name: Deploy
        id: ssh
        shell: bash
        run: |
          code=0
          tar cz -C infrastructure k8s prod keycloak \
            | ssh -i ~/.ssh/deploy_key -o BatchMode=yes -o ServerAliveInterval=30 "deployer@$DEPLOY_HOST" "deploy $TAG" 2>&1 \
            | tee deploy.log || code=$?
          if [ "$code" != 0 ]; then
            if grep -q 'Đã về' deploy.log; then o=rolled_back
            elif grep -q 'Rollback cũng lỗi' deploy.log; then o=rollback_failed
            else o=no_rollback; fi
            echo "outcome=$o" >> "$GITHUB_OUTPUT"
          fi
          exit $code
```

**3.** Thêm job mới ở cuối file (thụt lề ngang với `deploy:`):

```yaml
  notify:
    name: Báo Discord
    needs: [backend, frontend, deploy]
    if: ${{ !cancelled() && github.event_name != 'pull_request' && (github.ref == 'refs/heads/main' || inputs.deploy) }}
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Gửi thông báo
        env:
          WEBHOOK: ${{ secrets.DISCORD_WEBHOOK_DEPLOY }}
          MENTION: ${{ vars.DISCORD_MENTION }}
          BACKEND: ${{ needs.backend.result }}
          FRONTEND: ${{ needs.frontend.result }}
          DEPLOY: ${{ needs.deploy.result }}
          OUTCOME: ${{ needs.deploy.outputs.outcome }}
          COMMIT_MSG: ${{ github.event.head_commit.message }}   # chỉ đưa qua env, không chèn thẳng vào script
          RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
        run: |
          [ -n "$WEBHOOK" ] || { echo "Chưa đặt DISCORD_WEBHOOK_DEPLOY, bỏ qua"; exit 0; }
          tag=0
          if [ "$BACKEND" = failure ] || [ "$FRONTEND" = failure ]; then
            title="🟡 Test / build lỗi, chưa deploy"
          elif [ "$DEPLOY" = success ]; then
            title="🟢 Deploy thành công"
          else
            tag=1
            case "$OUTCOME" in
              rolled_back)     title="🔴 Deploy lỗi, đã tự rollback về bản trước" ;;
              rollback_failed) title="🔴 Deploy lỗi và rollback cũng lỗi: kiểm tra server ngay" ;;
              no_rollback)     title="🔴 Deploy lỗi, không có bản nào được khôi phục: kiểm tra server" ;;
              *)               title="🔴 Lượt deploy không hoàn tất (build, SSH, kiểm tra HTTPS hoặc quá giờ)" ;;
            esac
          fi
          first_line=$(printf '%s' "$COMMIT_MSG" | head -1)
          text="**$title**
          Nhánh \`$GITHUB_REF_NAME\` · commit \`${GITHUB_SHA:0:7}\` · $GITHUB_ACTOR
          ${first_line:0:200}
          <$RUN_URL>"
          roles='[]'
          if [ "$tag" = 1 ] && [ -n "$MENTION" ]; then text="<@&$MENTION> $text"; roles="[\"$MENTION\"]"; fi
          jq -n --arg c "$text" --argjson r "$roles" '{content:$c, allowed_mentions:{parse:[], roles:$r}}' \
            | curl -fsS --max-time 15 -H 'Content-Type: application/json' -d @- "$WEBHOOK"
```

## C3. Web ngừng → `#canh-bao` (giám sát từ ngoài)

Hai địa chỉ cần theo dõi:

| Địa chỉ | Phát hiện |
|---|---|
| `https://app.16-179-211-188.sslip.io/identity/actuator/health` | Ingress, frontend, gateway, identity |
| `https://sso.16-179-211-188.sslip.io/realms/datn-realm/.well-known/openid-configuration` | Keycloak (đăng nhập) |

### Cách 1: UptimeRobot

1. Đăng ký tại uptimerobot.com → **Integrations** → thêm **Discord**, dán URL webhook `#canh-bao`.
2. **Add New Monitor** kiểu HTTP(s) cho từng địa chỉ, gắn integration Discord.

Gói miễn phí kiểm tra 5 phút một lần. **Chưa chắc gói miễn phí còn gửi được Discord** (các nguồn nói khác nhau); nếu trang tích hợp đòi nâng cấp thì dùng cách 2.

### Cách 2: GitHub Actions theo lịch

Tạo `.github/workflows/uptime.yml` và thêm secret `DISCORD_WEBHOOK_CANH_BAO`:

```yaml
name: Uptime
on:
  schedule:
    - cron: "*/10 * * * *"
  workflow_dispatch:
permissions:
  actions: read
  contents: read
concurrency:
  group: uptime
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - env:
          WEBHOOK: ${{ secrets.DISCORD_WEBHOOK_CANH_BAO }}
          GH_TOKEN: ${{ github.token }}
        run: |
          prev=$(gh run list -R "$GITHUB_REPOSITORY" --workflow=uptime.yml --status completed --limit 1 --json conclusion --jq '.[0].conclusion // "success"')
          send() { jq -n --arg c "$1" '{content:$c}' | curl -fsS -H 'Content-Type: application/json' -d @- "$WEBHOOK"; }
          bad=""
          for url in https://app.16-179-211-188.sslip.io/identity/actuator/health \
                     https://sso.16-179-211-188.sslip.io/realms/datn-realm/.well-known/openid-configuration; do
            ok=0
            for _ in 1 2 3; do curl -fsS -o /dev/null --max-time 15 "$url" && { ok=1; break; }; sleep 20; done
            [ "$ok" = 1 ] || bad="$bad <$url>"
          done
          if [ -n "$bad" ]; then
            [ "$prev" = failure ] || send "🔴 Không truy cập được:$bad"
            exit 1      # lượt chạy đỏ = đang hỏng, lượt sau dựa vào đó để không báo lặp
          elif [ "$prev" = failure ]; then
            send "🟢 Web đã truy cập được trở lại"
          fi
```

Lưu ý: lịch chỉ chạy từ nhánh `main` và GitHub có thể trễ vài phút. Repo **private** bị tính phút chạy, nên đổi thành `*/30` để khỏi hết hạn mức. Repo public không hoạt động 60 ngày thì GitHub tự tắt lịch.

## C4. Trong server → `#canh-bao`

`/home/deployer/monitor.sh`, `monitor.env` và cron 5 phút **đã được cài** ngày 12/12, tin thử tới `#canh-bao` thành công. Khối chép file dưới đây chỉ cần khi cài lại hoặc sửa script.

🪟

```bash
scp -i $KEY infrastructure/k8s/monitor.sh ubuntu@$IP:/tmp/monitor.sh
```

🐧

```bash
sed -i 's/\r$//' /tmp/monitor.sh
sudo install -m 755 -o root -g root /tmp/monitor.sh /home/deployer/monitor.sh

# Dán URL webhook #canh-bao vào file (hai dòng, DISCORD_MENTION có thể bỏ)
#   DISCORD_WEBHOOK=https://discord.com/api/webhooks/...
#   DISCORD_MENTION=123456789012345678
sudo -u deployer install -m 600 /dev/null /home/deployer/datn/monitor.env
sudo -u deployer nano /home/deployer/datn/monitor.env

sudo -u deployer /home/deployer/monitor.sh test        # kênh #canh-bao phải nhận được tin

( sudo -u deployer crontab -l 2>/dev/null | grep -v monitor.sh
  echo '*/5 * * * * /home/deployer/monitor.sh >> /home/deployer/datn/monitor.log 2>&1' ) | sudo -u deployer crontab -
```

`monitor.sh` không đi theo gói deploy: sửa script thì chép lại như trên.

## C5. Thử cảnh báo 🐧

| Thử | Cách làm | Mong đợi |
|---|---|---|
| Pod lỗi | `sudo k3s kubectl -n datn set image deploy/ai-service ai-service=khong-co:0` | 5–10 phút: 🔴 `ai-service: ImagePullBackOff` |
| Hồi phục | `sudo k3s kubectl -n datn rollout undo deploy/ai-service` | sau khoảng 10 phút: 🟢 |
| Web ngừng | `sudo k3s kubectl -n datn scale deploy frontend --replicas=0` (nhớ trả về `2`) | 🔴 từ C3, rồi 🟢 |
| CI/CD | Actions → CI/CD → Run workflow trên `main` | 🟢 ở `#deploy` |

Trợ lý AI và web ngừng trong lúc thử, nên làm khi không có người dùng.
