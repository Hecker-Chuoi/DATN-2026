# Triển khai lại DATN-2026 lên server mới

> Đã chạy thật theo tài liệu này ngày 05/12/2026 (bản `7a1219d`, 14 container `healthy`).

Bản rút gọn cho trường hợp: tạo EC2 mới, **giữ nguyên Elastic IP `16.179.211.188`**. Kiến trúc và yêu cầu như cũ (`../cac_buoc/`).

| Còn dùng lại được | Phải làm lại |
|---|---|
| Tên miền `app.` / `sso.16-179-211-188.sslip.io` trong `public.env` | Docker, Nginx, chứng chỉ HTTPS |
| 7 image trên Docker Hub, tag `7a1219d` (bản `main` hiện tại) | User `deployer`, `deploy.sh` |
| `secret/datn-secrets.env` (mật khẩu cũ) | Khoá SSH của GitHub Actions và 2 secret trên GitHub |

Dữ liệu cũ (người dùng, dự án, file đính kèm) nằm trên ổ đĩa của máy cũ. Máy mới bắt đầu từ cơ sở dữ liệu trống.

## Địa chỉ sau khi triển khai

| Địa chỉ | Dùng để | Đăng nhập |
|---|---|---|
| https://app.16-179-211-188.sslip.io | Ứng dụng | tài khoản thử hoặc tài khoản tự đăng ký |
| https://sso.16-179-211-188.sslip.io/admin/ | Keycloak Admin Console | `KEYCLOAK_ADMIN_USERNAME` / `KEYCLOAK_ADMIN_PASSWORD` |
| https://pgadmin.16-179-211-188.sslip.io | pgAdmin (xem database) | `PGADMIN_EMAIL` / `PGADMIN_PASSWORD` |
| http://localhost:18025 (qua đường hầm SSH, mục 6) | Mailpit (hộp thư) | không cần |

Giá trị các khoá nằm trong `secret/datn-secrets.env`.

**Tài khoản thử** được tự tạo mỗi lần `identity-service` khởi động: `admin_test` (quyền ADMIN), `owner01`, `wsadmin01`, `padmin01`, `member01`, `member02`, `viewer01`, `outsider01`, cùng mật khẩu `Test@12345`. Giữ theo chủ ý để tiện demo. Lưu ý mật khẩu này nằm trong mã nguồn, ai đọc được repo đều đăng nhập được; muốn tắt thì thêm `APP_SEED_ENABLED: "false"` vào `x-spring-env` của compose **và** vô hiệu hoá các tài khoản đã tạo trong Keycloak.

**Ký hiệu**

- 🪟 **Git Bash trên Windows** (không phải PowerShell)
- 🐧 **Phiên SSH trên server** (`ubuntu@...:~$`)

Mỗi khi mở cửa sổ Git Bash mới, chạy trước:

```bash
cd /d/DATN-2026
KEY=~/.ssh/datn-ec2-key.pem
IP=16.179.211.188
```

---

## 0. Kiểm tra trên AWS

- Security Group của instance có inbound: **22**, **80**, **443** (pgAdmin đi qua 443, không mở thêm cổng). Để Actions deploy được, cổng 22 mở cho `0.0.0.0/0`.
- Elastic IP `16.179.211.188` đã gắn vào instance mới.
- Ổ đĩa khoảng **50 GiB**. 🐧 `df -h /` : nếu chỉ khoảng 8 GB thì vào EC2 → Volumes → Modify volume trước khi làm tiếp, rồi reboot.

## 1. Chuẩn bị máy 🐧

🪟 Vào server: `ssh -i $KEY ubuntu@$IP`

```bash
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a     # không hiện hộp thoại hỏi khi nâng cấp
sudo -E apt-get update && sudo -E apt-get -y upgrade
sudo -E apt-get install -y curl wget unzip git ca-certificates
sudo timedatectl set-timezone Asia/Ho_Chi_Minh
sudo hostnamectl set-hostname datn-app
echo '127.0.1.1 datn-app' | sudo tee -a /etc/hosts           # tránh cảnh báo "unable to resolve host"

# Swap 4 GB
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-datn-memory.conf && sudo sysctl --system | grep swappiness

# Tường lửa (cho phép SSH TRƯỚC khi enable)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

## 2. Cài Docker, Nginx, certbot 🐧

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

sudo usermod -aG docker ubuntu
sudo tee /etc/docker/daemon.json > /dev/null <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
EOF
sudo systemctl restart docker

sudo apt-get install -y nginx certbot python3-certbot-nginx jq
sudo systemctl enable --now nginx
```

Gõ `exit`, SSH lại, rồi kiểm tra:

```bash
docker run --rm hello-world
docker compose version        # cần >= 2.20
```

## 3. Nginx và HTTPS

🪟 Chép cấu hình mẫu lên server:

```bash
scp -i $KEY infrastructure/prod/nginx/datn-app.conf ubuntu@$IP:/tmp/datn-app.conf
```

🐧

```bash
APP_HOST=app.16-179-211-188.sslip.io
SSO_HOST=sso.16-179-211-188.sslip.io
PGADMIN_HOST=pgadmin.16-179-211-188.sslip.io
sed -i 's/$//' /tmp/datn-app.conf
sed -e "s/__APP_HOST__/$APP_HOST/" -e "s/__SSO_HOST__/$SSO_HOST/" -e "s/__PGADMIN_HOST__/$PGADMIN_HOST/" /tmp/datn-app.conf | sudo tee /etc/nginx/sites-available/datn-app > /dev/null
sudo ln -sf /etc/nginx/sites-available/datn-app /etc/nginx/sites-enabled/datn-app
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d "$APP_HOST" -d "$SSO_HOST" -d "$PGADMIN_HOST" --redirect --non-interactive --agree-tos --register-unsafely-without-email
curl -sI "https://$APP_HOST/" | head -1     # 502 là ĐÚNG ở bước này
```

## 4. User `deployer` và mật khẩu

🐧

```bash
sudo adduser --disabled-password --gecos "" deployer
sudo usermod -aG docker deployer
sudo -u deployer install -d -m 700 /home/deployer/datn
```

🪟 Dùng lại file mật khẩu đã sao lưu. File phải có thêm 2 khoá của pgAdmin; lệnh dưới chỉ thêm khi còn thiếu:

```bash
f=secret/datn-secrets.env
[ -n "$(tail -c1 $f)" ] && echo >> $f
grep -q '^PGADMIN_EMAIL=' $f    || echo 'PGADMIN_EMAIL=admin@datn.com' >> $f
grep -q '^PGADMIN_PASSWORD=' $f || echo "PGADMIN_PASSWORD=$(openssl rand -hex 16)" >> $f
grep -c '=' $f                               # 19
scp -i $KEY secret/datn-secrets.env ubuntu@$IP:/tmp/secrets.env
```

🐧

```bash
sed -i 's/\r$//' /tmp/secrets.env
sudo install -o deployer -g deployer -m 600 /tmp/secrets.env /home/deployer/datn/secrets.env
shred -u /tmp/secrets.env
sudo grep -c '=' /home/deployer/datn/secrets.env     # 19
```

## 5. Deploy lần đầu (bằng tay)

🪟 Cài `deploy.sh`:

```bash
scp -i $KEY infrastructure/prod/scripts/deploy.sh ubuntu@$IP:/tmp/deploy.sh
ssh -i $KEY ubuntu@$IP "sed -i 's/\r$//' /tmp/deploy.sh && sudo install -m 755 -o root -g root /tmp/deploy.sh /home/deployer/deploy.sh && sudo -u deployer /home/deployer/deploy.sh check"
```

Kết quả đúng: in phiên bản Docker và `tag đang chạy: <chưa có>`.

🪟 Deploy:

```bash
tar cz -C infrastructure docker-compose.prod.yml prod keycloak \
  | ssh -i $KEY -o ServerAliveInterval=30 ubuntu@$IP "sudo -u deployer /home/deployer/deploy.sh deploy 7a1219d"
```

Lần chạy thật mất khoảng 5 phút (máy 2 vCPU / 8 GB), Keycloak và chuỗi identity → work → workspace lâu nhất. Xong khi thấy `✅ DATN-2026@7a1219d đã chạy`.

Theo dõi ở một cửa sổ SSH khác: `watch -n 5 'docker ps --format "table {{.Names}}\t{{.Status}}"'`

## 6. Kiểm tra trên trình duyệt

1. Mở `https://app.16-179-211-188.sslip.io`, đăng ký một tài khoản.
2. Thư xác thực nằm trong Mailpit. 🪟 Mở đường hầm và giữ cửa sổ này:
   ```bash
   ssh -i $KEY -L 18025:127.0.0.1:8025 ubuntu@$IP
   ```
   Vào `http://localhost:18025`, bấm link xác thực.
3. Đăng nhập, tạo workspace, dự án, công việc; thử đính kèm file.
4. Trang quản trị: đăng nhập bằng `admin_test`.
5. pgAdmin: mở `https://pgadmin.16-179-211-188.sslip.io`, đăng nhập bằng `PGADMIN_EMAIL` / `PGADMIN_PASSWORD`, bấm server **DATN-2026**, nhập mật khẩu database là `APP_DB_PASSWORD`. Database `datn_main_db`, bảng ở Schemas → public.

pgAdmin được khai trong `docker-compose.prod.yml` (service `pgadmin`), danh sách server ở `infrastructure/prod/pgadmin/servers.json`. Mật khẩu đăng nhập pgAdmin chỉ được đặt ở lần khởi tạo đầu; đổi sau thì đổi trong giao diện pgAdmin.

## 7. Nối lại GitHub Actions

Chỉ làm sau khi mục 6 đã chạy tốt.

> **Commit và merge cấu hình pgAdmin vào `main` TRƯỚC khi chạy Actions** (`docker-compose.prod.yml`, `prod/public.env`, `prod/nginx/`, `prod/pgadmin/`, `set-public-host.sh`). Actions deploy theo file trên GitHub với `--remove-orphans`: thiếu các thay đổi này thì container pgAdmin bị gỡ (dữ liệu trong volume vẫn còn).

🪟 Sinh khoá mới và đưa lên server:

```bash
ssh-keygen -t ed25519 -N "" -C "github-actions-deploy" -f secret/actions-deploy-key
ssh-keyscan -T 10 $IP 2>/dev/null | grep -v '^#' > secret/deploy-known-hosts.txt
scp -i $KEY secret/actions-deploy-key.pub ubuntu@$IP:/tmp/actions.pub
```

🐧

```bash
sudo -u deployer install -d -m 700 /home/deployer/.ssh
echo "command=\"/home/deployer/deploy.sh\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(tr -d '\r' < /tmp/actions.pub)" \
  | sudo -u deployer tee /home/deployer/.ssh/authorized_keys > /dev/null
sudo chmod 600 /home/deployer/.ssh/authorized_keys
```

🪟 Kiểm tra:

```bash
ssh -i secret/actions-deploy-key -o BatchMode=yes -o UserKnownHostsFile=secret/deploy-known-hosts.txt deployer@$IP check
```

Trên GitHub (repo → Settings → Secrets and variables → Actions), cập nhật:

| Secret | Giá trị |
|---|---|
| `DEPLOY_SSH_KEY` | toàn bộ nội dung `secret/actions-deploy-key` |
| `DEPLOY_KNOWN_HOSTS` | toàn bộ nội dung `secret/deploy-known-hosts.txt` |

`DEPLOY_HOST`, `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` giữ nguyên. Nếu thiếu cái nào thì xem `../cac_buoc/06_GITHUB_ACTIONS_CICD.md` mục 5.

Sau đó vào Actions → CI/CD → Run workflow trên `main` để thử. Code mới trên `develop` chỉ lên server khi đã push và merge vào `main`.

## 8. Sao lưu định kỳ 🐧

```bash
cd /
( sudo -u deployer crontab -l 2>/dev/null | grep -v backup-postgres; echo '0 2 * * * /home/deployer/datn/current/prod/scripts/backup-postgres.sh >> /home/deployer/datn/backup.log 2>&1' ) | sudo -u deployer crontab -
sudo -u deployer /home/deployer/datn/current/prod/scripts/backup-postgres.sh
```

## Khi gặp lỗi

- Deploy lỗi: đọc log mà `deploy.sh` in ra; bảng xử lý ở `../cac_buoc/05_TRIEN_KHAI_LAN_DAU.md` mục 10.
- Lỗi Actions: `../cac_buoc/06_GITHUB_ACTIONS_CICD.md` mục 10.
- **Không** chạy `docker compose down -v` hoặc `docker volume prune`: mất sạch dữ liệu.
