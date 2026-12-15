# Gắn tên miền `taskcentral.id.vn` cho DATN-2026 (đã chạy trên k3s)

Chuyển ứng dụng từ `*.16-179-211-188.sslip.io` sang tên miền thật mua ở **Mắt Bão**. Điều kiện đầu: k3s, Traefik, cert-manager đã chạy như `DEPLOY_KUBERNETES.md`.

**Ký hiệu:** 🌐 trang quản trị Mắt Bão · 🪟 Git Bash/PowerShell trên Windows · 🐧 phiên SSH trên server · 🖥️ trình duyệt

## 0. Kết quả cuối cùng

| Dịch vụ | Trước | Sau |
|---|---|---|
| Ứng dụng | `app.16-179-211-188.sslip.io` | `app.taskcentral.id.vn` |
| Keycloak (đăng nhập, Admin Console) | `sso.16-179-211-188.sslip.io` | `sso.taskcentral.id.vn` |
| pgAdmin | `pgadmin.16-179-211-188.sslip.io` | `pgadmin.taskcentral.id.vn` |

Giữ cách đặt tên `app.` / `sso.` / `pgadmin.` vì `set-public-host.sh`, Ingress, cert-manager đã làm sẵn theo kiểu này, không phải sửa manifest.

## 1. Cần biết trước khi làm

- **Đổi tên miền = Keycloak đổi `iss` của token**: mọi người dùng bị đăng xuất và đăng nhập lại một lần. Dữ liệu không mất.
- **Image frontend nhận `VITE_KEYCLOAK_URL` lúc build** (`build-push.sh` đọc từ `public.env`), nên luôn đi qua GitHub Actions, không sửa tay trên server. Bản hiện tại của `App.jsx` khai báo biến này nhưng bundle không còn dùng (đăng nhập đi qua backend), nên bundle không chứa tên `sso.…` là bình thường.
- **Keycloak chỉ import realm khi realm chưa tồn tại**. Realm đã nằm trong DB, nên `redirectUris` / `webOrigins` của client `datn-backend` vẫn là tên sslip.io. Phải sửa bằng kcadm hoặc Admin Console (mục 6.2); Keycloak cũng phải restart để nhận hostname mới (mục 6.1). Quên bước này thì đăng nhập báo `Invalid parameter: redirect_uri`.
- Sau khi đổi, tên sslip.io **ngừng chạy** (Ingress chỉ còn tên mới). Cần chắc chắn trước khi bấm push.
- Web chập chờn vài phút trong lúc deploy và xin chứng chỉ. Làm ngoài giờ dùng.

## 2. Trỏ DNS ở Mắt Bão 🌐

Giữ nguyên **Name Server mặc định** (`ns1.matbao.vn`, `ns2.matbao.vn`) như màn hình đang chọn; không cần đổi sang Name Server tuỳ chỉnh.

1. Vào trang quản lý `taskcentral.id.vn` → tab **Bản ghi DNS** (cạnh tab Name Server).
2. Bấm **Tạo bản ghi**, điền Host / Loại / Giá trị / TTL rồi **Thêm bản ghi**; lặp lại cho đủ 3 bản ghi, giá trị là Elastic IP của server (`16.179.211.188`):

| Loại | Tên máy (Host) | Giá trị | TTL |
|---|---|---|---|
| A | `app` | `16.179.211.188` | Mặc định (3600) |
| A | `sso` | `16.179.211.188` | Mặc định (3600) |
| A | `pgadmin` | `16.179.211.188` | Mặc định (3600) |

   - Ô Host chỉ điền `app`, không điền `app.taskcentral.id.vn` (một số giao diện tự nối đuôi, điền đầy đủ sẽ thành `app.taskcentral.id.vn.taskcentral.id.vn`). Nếu giao diện hiện sẵn tên đầy đủ sau khi lưu mà bị lặp đuôi thì sửa lại.
   - **Không** thêm bản ghi `AAAA` (IPv6): server không có IPv6, Let's Encrypt ưu tiên IPv6 sẽ xin chứng chỉ thất bại.
   - Xoá bản ghi `app`/`sso` cũ nếu Mắt Bão đã tạo sẵn bản ghi mẫu trỏ chỗ khác.
3. Dấu chấm than đỏ cạnh tên `taskcentral.id.vn` trong ảnh: rê chuột vào xem lý do. Thường là tên miền `.vn` chưa hoàn tất xác thực chủ thể hoặc chưa kích hoạt. Tên miền chưa kích hoạt thì DNS **không phân giải**; xử lý xong mới làm tiếp.

### Kiểm tra DNS đã đúng 🪟

PowerShell (hỏi thẳng DNS Google để khỏi dính cache máy):

```powershell
foreach ($h in 'app','sso','pgadmin') { Resolve-DnsName "$h.taskcentral.id.vn" -Type A -Server 8.8.8.8 | Select Name,IPAddress }
```

Cả ba phải ra `16.179.211.188`. Thường mất 5–30 phút, đôi khi vài giờ. **Chưa ra thì dừng ở đây**, không làm các bước sau.

Phân biệt "chưa lan" với "chưa tạo bản ghi": hỏi thẳng Name Server của Mắt Bão (không qua cache):

```powershell
foreach ($s in 'ns1.matbao.vn','ns2.matbao.vn') { foreach ($h in 'app','sso','pgadmin') { try { "$s $h -> " + (Resolve-DnsName "$h.taskcentral.id.vn" -Type A -Server $s -ErrorAction Stop).IPAddress } catch { "$s $h : $($_.Exception.Message)" } } }
```

- Name Server trả `DNS name does not exist` → bản ghi **chưa được tạo/lưu** ở Mắt Bão (hoặc tên miền chưa kích hoạt): quay lại bước 2, đừng chờ.
- Name Server trả đúng IP mà `8.8.8.8` chưa ra → chỉ là chưa lan, chờ thêm.

## 3. Mở cổng và kiểm tra server 🐧

Security Group AWS đã mở 22, 80, 443 ở bước B1 của `DEPLOY_KUBERNETES.md`; không cần thêm gì. Chỉ cần chắc Traefik đang nghe:

```bash
sudo k3s kubectl get pods -n kube-system | grep traefik      # Running
curl -sI http://127.0.0.1/ -H "Host: app.taskcentral.id.vn" | head -1    # 301 (chuyển HTTPS) là đúng
```

## 4. Sửa cấu hình trong repo 🪟

Ở gốc repo `D:\DATN-2026` (Git Bash):

```bash
cd /d/DATN-2026
bash infrastructure/prod/scripts/set-public-host.sh taskcentral.id.vn https yamaaaaaaaa
git diff infrastructure/prod/public.env
```

Kết quả mong đợi trong `infrastructure/prod/public.env`:

```
SCHEME=https
APP_HOST=app.taskcentral.id.vn
SSO_HOST=sso.taskcentral.id.vn
PGADMIN_HOST=pgadmin.taskcentral.id.vn
REGISTRY=docker.io/yamaaaaaaaa
COOKIE_SECURE=true
```

Sửa tiếp **file duy nhất còn ghi cứng tên cũ**: `.github/workflows/uptime.yml` (bộ theo dõi báo Discord). Nếu không sửa, nó sẽ báo "🔴 Không truy cập được" liên tục:

```diff
-          for url in https://app.16-179-211-188.sslip.io/identity/actuator/health \
-                     https://sso.16-179-211-188.sslip.io/realms/datn-realm/.well-known/openid-configuration; do
+          for url in https://app.taskcentral.id.vn/identity/actuator/health \
+                     https://sso.taskcentral.id.vn/realms/datn-realm/.well-known/openid-configuration; do
```

Mọi thứ khác (ConfigMap `datn-env`: `APP_PUBLIC_URL`, `APP_CORS_ALLOWED_ORIGINS`, `KEYCLOAK_PUBLIC_URL`, `KEYCLOAK_ISSUER_URI`, `GITHUB_REDIRECT_URI`, `GITHUB_WEBHOOK_URL`; Ingress; chứng chỉ; build frontend) đều đọc từ `public.env` nên tự đổi theo khi deploy.

## 5. Deploy 🪟 → 🐧

1. 🐧 Xoá `realm.json` cũ để lần deploy sinh lại với tên miền mới (chỉ có tác dụng nếu sau này phải import realm mới; không ảnh hưởng realm đang chạy):

   ```bash
   sudo rm -f /home/deployer/datn/realm.json
   ```

2. 🪟 Commit (không có dòng đồng tác giả, viết như bạn tự viết) và đẩy:

   ```bash
   git add infrastructure/prod/public.env .github/workflows/uptime.yml
   git commit -m "chore(deploy): chuyển sang tên miền taskcentral.id.vn"
   git push origin develop
   ```

3. Đưa lên `main` (nhánh này kích hoạt deploy). Cách thường dùng là mở Pull Request `develop` → `main` trên GitHub rồi Merge. Tự làm bằng dòng lệnh: `main` thường có thêm các merge commit nên `git push origin develop:main` bị từ chối (`non-fast-forward`); khi đó gộp `main` vào `develop` trước (chỉ thêm merge commit, không đổi nội dung):

   ```bash
   git fetch origin
   git merge origin/main -m "Merge branch 'main' vào develop"
   git push origin develop
   git push origin develop:main
   ```

   GitHub Actions: test → build 7 image → `deploy.sh` áp cấu hình mới → kiểm tra HTTPS. Lần chạy thật mất khoảng **15–25 phút**. Theo dõi ở tab Actions, hoặc 🐧 `sudo cat /home/deployer/datn/state/current_tag` đổi sang SHA mới là deploy xong.

4. Cert-manager tự cấp chứng chỉ mới ngay khi Ingress đổi tên máy (lần chạy thật: xong trong ~3 phút, trước khi bước "Kiểm tra công khai qua HTTPS" chạy nên workflow xanh). Nếu bước này đỏ vì chứng chỉ chưa kịp cấp: kiểm tra mục 7 rồi **Re-run failed jobs**.

## 6. Khởi động lại và sửa Keycloak sau deploy 🐧

**Cả hai việc đều bắt buộc.** Làm khi `kubectl get certificate` đã `READY` (mục 7).

### 6.1 Khởi động lại Keycloak

`deploy.sh` đã cập nhật ConfigMap `datn-env` (có `KC_HOSTNAME_URL`) nhưng pod Keycloak **không tự khởi động lại** (các service Spring thì có, Keycloak không). Không restart thì Keycloak vẫn tự nhận là `sso.…sslip.io`: `iss` của token và mọi đường dẫn đăng nhập vẫn là tên cũ, các service từ chối token (401).

```bash
alias k='sudo k3s kubectl -n datn'
k exec deploy/keycloak -- printenv KC_HOSTNAME_URL     # còn tên cũ nghĩa là chưa restart
k rollout restart deploy/keycloak && k rollout status deploy/keycloak --timeout=10m    # ~1–2 phút, đăng nhập tạm ngừng
curl -s https://sso.taskcentral.id.vn/realms/datn-realm/.well-known/openid-configuration | grep -o '"issuer":"[^"]*"'
```

`issuer` phải là `https://sso.taskcentral.id.vn/realms/datn-realm`.

### 6.2 Sửa client `datn-backend`

Realm đã có trong DB nên Keycloak không import lại; `redirectUris` / `webOrigins` vẫn là tên cũ. Có hai cách, chọn một.

**Cách A: dòng lệnh (đã chạy thật).** `kcadm.sh` nằm sẵn trong pod; dùng chính tài khoản admin trong biến môi trường của pod nên không phải gõ mật khẩu:

```bash
k exec deploy/keycloak -- bash -c '
K=/opt/keycloak/bin/kcadm.sh
$K config credentials --server http://localhost:8080 --realm master --user "$KEYCLOAK_ADMIN" --password "$KEYCLOAK_ADMIN_PASSWORD"
ID=$($K get clients -r datn-realm -q clientId=datn-backend --fields id --format csv --noquotes)
$K update clients/$ID -r datn-realm \
  -s "redirectUris=[\"https://app.taskcentral.id.vn/*\",\"https://app.taskcentral.id.vn/auth/callback\"]" \
  -s "webOrigins=[\"https://app.taskcentral.id.vn\"]"
$K get clients/$ID -r datn-realm --fields redirectUris,webOrigins
'
```

**Cách B: giao diện.** Mở `https://sso.taskcentral.id.vn/admin/`, đăng nhập admin Keycloak (`KEYCLOAK_ADMIN_USERNAME` / `KEYCLOAK_ADMIN_PASSWORD` trong `secrets.env`) → realm **datn-realm** → **Clients** → **datn-backend** → **Settings**:
- **Valid redirect URIs**: xoá hai dòng sslip.io, thêm `https://app.taskcentral.id.vn/*` và `https://app.taskcentral.id.vn/auth/callback`
- **Web origins**: `https://app.taskcentral.id.vn`
- **Save**

Root URL / Home URL / Admin URL của client đang để trống, không cần đổi. **Frontend URL** của realm cũng để trống (hostname đã đặt qua `KC_HOSTNAME_URL`).

## 7. Kiểm tra chứng chỉ HTTPS 🐧

cert-manager thấy Ingress đổi tên máy sẽ tự cấp lại chứng chỉ `datn-tls` cho 3 tên mới (thường 1–3 phút):

```bash
alias k='sudo k3s kubectl -n datn'
k get certificate                      # datn-tls READY = True
k get ingress                          # HOSTS hiện *.taskcentral.id.vn
curl -sI https://app.taskcentral.id.vn/ | head -1
curl -s https://sso.taskcentral.id.vn/realms/datn-realm/.well-known/openid-configuration | grep -o '"issuer":"[^"]*"'
```

`issuer` phải là `https://sso.taskcentral.id.vn/realms/datn-realm`.

Chứng chỉ chưa `True` sau 5 phút:

```bash
k describe challenge                   # xem lý do (thường: DNS chưa trỏ đúng, hoặc có bản ghi AAAA)
k get certificaterequest,order
```

Nếu DNS vừa sửa xong, buộc cấp lại:

```bash
k delete certificate datn-tls          # ingress-shim tự tạo lại
k delete secret datn-tls --ignore-not-found
```

Let's Encrypt giới hạn 5 lần thất bại / giờ cho cùng một tên: đừng xoá liên tục, hãy sửa DNS trước rồi thử lại.

## 8. Cập nhật dịch vụ bên ngoài

| Dịch vụ | Việc cần làm |
|---|---|
| **Google Cloud Console** (OAuth client dùng đăng nhập Google) | **Authorized redirect URIs**: thêm `https://sso.taskcentral.id.vn/realms/datn-realm/broker/google/endpoint`. Giữ dòng sslip.io cũ cũng được. Thiếu dòng này thì nút "Đăng nhập bằng Google" báo `redirect_uri_mismatch`. |
| **GitHub OAuth App** (tích hợp GitHub) | **Homepage URL**: `https://app.taskcentral.id.vn`. **Redirect URIs** → **Add redirect URI**: `https://app.taskcentral.id.vn/integrations/github/callback` (giữ dòng sslip.io cũ đến khi chuyển xong; không tick wildcard / Device Flow) → **Update application**. Webhook GitHub cũ đăng ký theo URL sslip.io; dự án nào đã kết nối cần ngắt rồi kết nối lại để đăng ký webhook mới `https://app.taskcentral.id.vn/work/api/v1/work/integrations/github/webhook`. |
| **GitHub Actions secrets** | Không đổi: `DEPLOY_HOST` là IP server, không phải tên miền. |
| **Discord / uptime** | Đã sửa ở mục 4. |
| **SMTP thật** (nếu dùng Gmail) | Link trong email lấy từ `APP_PUBLIC_URL` nên tự dùng tên miền mới. Mailpit mặc định không gửi đi thật. |

## 9. Nghiệm thu 🖥️

1. Mở cửa sổ ẩn danh `https://app.taskcentral.id.vn`: có ổ khoá, không cảnh báo chứng chỉ.
2. Đăng nhập tài khoản cũ → vào được workspace, dự án, mở file đính kèm cũ.
3. Đăng nhập bằng Google (nếu đang dùng).
4. Mở cùng một công việc ở 2 trình duyệt, bình luận bên này hiện bên kia (WebSocket qua `wss://`).
5. Đăng ký tài khoản mới: link xác thực trong thư (Mailpit) bắt đầu bằng `https://app.taskcentral.id.vn`.
6. `https://sso.taskcentral.id.vn/admin/` và `https://pgadmin.taskcentral.id.vn` vào được.
7. Chạy lại workflow `uptime.yml` (tab Actions → Run workflow): xanh.

## 10. Lỗi thường gặp

| Triệu chứng | Nguyên nhân / xử lý |
|---|---|
| `DNS_PROBE_FINISHED_NXDOMAIN` | DNS chưa lan hoặc tên miền chưa kích hoạt (dấu chấm than đỏ). Kiểm tra mục 2 |
| Trình duyệt báo chứng chỉ không an toàn (`TRAEFIK DEFAULT CERT`) | Chứng chỉ chưa cấp xong; xem mục 7 |
| Đăng nhập báo `Invalid parameter: redirect_uri` | Chưa sửa client `datn-backend` (mục 6.2) |
| `issuer` của Keycloak vẫn là `sso.…sslip.io`, API trả 401 | Chưa restart Keycloak (mục 6.1) |
| Trang trắng, console báo CORS / gọi tên sslip.io | Trình duyệt còn cache bản cũ (Ctrl+Shift+R), hoặc workflow chưa build lại: log bước build in `VITE_KEYCLOAK_URL: https://sso.taskcentral.id.vn` |
| API trả 401 sau khi đăng nhập | `iss` lệch: `k get cm datn-env -o yaml \| grep KEYCLOAK` phải ra tên miền mới và Keycloak đã restart (mục 6.1). Pod Spring chưa nạp cấu hình mới thì `k rollout restart deploy` |
| Đăng nhập Google lỗi `redirect_uri_mismatch` | Chưa thêm URI ở Google Cloud Console (mục 8) |
| WebSocket không nối được (thông báo, bình luận realtime) | Origin bị chặn: `APP_CORS_ALLOWED_ORIGINS` phải là `https://app.taskcentral.id.vn`; kiểm tra bằng lệnh `curl` WebSocket ở mục B6.1 của `DEPLOY_KUBERNETES.md`, đổi tên miền |
| Bước "Kiểm tra công khai qua HTTPS" của Actions đỏ | Chứng chỉ chưa kịp cấp; chờ `READY` rồi Re-run failed jobs |

## 11. Quay lại tên sslip.io (nếu cần)

🪟 Chạy lại `set-public-host.sh 16-179-211-188.sslip.io https yamaaaaaaaa`, hoàn lại `uptime.yml`, commit, push `main`; sau đó sửa lại `redirectUris` / `webOrigins` của client `datn-backend` ở Keycloak về tên sslip.io. Người dùng lại đăng nhập một lần.

## 12. Tuỳ chọn

- **Tên miền gốc `taskcentral.id.vn` (không có `app.`)**: thêm bản ghi A `@` → `16.179.211.188`, rồi thêm vào Ingress một rule chuyển hướng sang `app.`. Chưa làm vì cần sửa `infrastructure/k8s/base/edge/ingress.yaml` và chứng chỉ; chỉ làm khi cần.
- **Bản ghi wildcard `*`**: tiện khi sau này thêm dịch vụ mới (`grafana.`, `api.`…), nhưng cũng làm mọi tên bậc con đều phân giải về server; chứng chỉ vẫn cấp theo từng tên.
- **Bảo vệ pgAdmin**: pgAdmin đang mở công khai bằng mật khẩu; cân nhắc chỉ cho IP của bạn vào (Security Group không chặn theo tên miền được, cần middleware Traefik `ipAllowList`).

## 13. Kết quả chạy thật (15/12/2026)

- DNS: Name Server Mắt Bão trả đúng ngay; `8.8.8.8` còn giữ cache "không tồn tại" thêm vài phút (cache âm), `1.1.1.1` đúng sớm hơn.
- Deploy `7cd17f2` qua Actions: xanh, gồm cả bước kiểm tra HTTPS công khai. Chứng chỉ Let's Encrypt mới cấp trong ~3 phút cho cả 3 tên (hạn 15/03/2027).
- Sau deploy: `issuer` Keycloak vẫn là tên cũ cho đến khi restart (mục 6.1); client `datn-backend` sửa bằng kcadm (mục 6.2).
- Đã kiểm tra: `/identity|work|workspace/actuator/health` 200; WebSocket `notification/ws` và `work/ws-work` trả 101; HTTP → HTTPS trả 308; đăng nhập sai mật khẩu trả 401 (backend nói chuyện được với Keycloak); `google/init` trả URL `sso.taskcentral.id.vn`; Keycloak chấp nhận `redirect_uri` mới.
- Chưa tự kiểm tra được (cần tài khoản thật, làm tay ở mục 9): đăng nhập mật khẩu và Google trên trình duyệt, bình luận realtime giữa 2 phiên, thư xác thực, kết nối lại GitHub.
- Ghi chú cải tiến (chưa làm): thêm annotation `datn/config-sum` cho Deployment Keycloak để lần đổi tên miền sau tự restart.
