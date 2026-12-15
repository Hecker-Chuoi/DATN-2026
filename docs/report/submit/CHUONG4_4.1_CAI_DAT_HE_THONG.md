## 4.1. Cài đặt hệ thống

Mục này mô tả cách đưa hệ thống từ mã nguồn sang trạng thái chạy được, theo hai môi trường. Môi trường phát triển chạy trên máy cá nhân của từng thành viên, trong đó hạ tầng nằm trong container còn các dịch vụ ứng dụng chạy trực tiếp từ môi trường phát triển để thuận tiện gỡ lỗi. Môi trường chạy thật là một máy chủ AWS EC2 chạy Kubernetes (k3s), được triển khai tự động bằng quy trình CI/CD. Hai môi trường dùng chung một bộ mã nguồn và cùng một tập ảnh Docker, chỉ khác nhau ở cấu hình.

### 4.1.1. Môi trường phát triển và công cụ sử dụng

Hệ thống được phát triển và chạy thử trên máy cá nhân chạy Windows trước khi triển khai lên máy chủ. Bảng 4.1 liệt kê các phiên bản và công cụ chính.

###### Bảng 4.1: Môi trường và công cụ sử dụng

| Hạng mục | Phiên bản / công cụ | Ghi chú |
| :---: | :---: | :---: |
| Ngôn ngữ backend | Java 21 | Cấu hình `java.version = 21` |
| Khung backend | Spring Boot 3.5.4, Spring Cloud 2025.0.0 | Maven nhiều module: common, api-gateway, identity-service, work-service, workspace-service, notification-service, ai-service |
| Frontend | React 19, Vite 8, JavaScript thuần | Cần Node ^20.19 hoặc >=22.12 |
| Cơ sở dữ liệu | PostgreSQL 15 | Một cơ sở dữ liệu chung `datn_main_db`, mỗi dịch vụ sở hữu bảng riêng |
| Xác thực | Keycloak 24.0.1 | Realm `datn-realm` |
| Bộ nhớ đệm | Redis 7 | Hạn mức lượt gọi AI, khóa công việc định kỳ, đẩy WebSocket khi chạy nhiều bản sao |
| Hàng đợi sự kiện | Apache Kafka 3.8.0 (chế độ KRaft) | Chủ đề `notification-events` |
| Lưu tệp | MinIO | Bucket `work-attachments` |
| Thư điện tử (phát triển) | Mailpit | SMTP cổng 1025, giao diện web cổng 8025 |
| Đóng gói và triển khai | Docker, Docker Compose (phát triển), Kubernetes k3s (máy chủ) | Ảnh Docker đẩy lên Docker Hub |
| IDE | IntelliJ IDEA (backend), Visual Studio Code (frontend) | |
| Kiểm soát phiên bản | Git, GitHub | Quy trình CI/CD bằng GitHub Actions |

Về công cụ, nhóm dùng IntelliJ IDEA để chạy và gỡ lỗi từng dịch vụ Java, Visual Studio Code cho giao diện React, Git và GitHub để quản lý mã nguồn với toàn bộ hệ thống nằm trong một kho mã duy nhất, Maven và npm để quản lý thư viện của backend và frontend, pgAdmin (có sẵn trong Docker Compose) để xem PostgreSQL, và Docker Desktop để chạy các thành phần hạ tầng. Kho mã gồm bốn thư mục chính: `backend/` (Maven nhiều module), `frontend/`, `infrastructure/` (các tệp Docker Compose, cấu hình Keycloak, thư mục `prod/` chứa cấu hình chạy thật và thư mục `k8s/` chứa manifest Kubernetes) và `docs/` (tài liệu).

### 4.1.2. Cài đặt các thành phần hạ tầng với Docker Compose

Để các thành viên có cùng một môi trường chạy, nhóm dùng Docker Compose để dựng toàn bộ hạ tầng. Hạ tầng được định nghĩa hoàn toàn trong tệp `infrastructure/docker-compose.infra.yml`; cơ sở dữ liệu, Keycloak, Kafka, Redis, MinIO và máy chủ thư chạy dưới dạng các container độc lập, tách biệt khỏi máy của lập trình viên. Bảng 4.2 liệt kê các thành phần này.

###### Bảng 4.2: Các thành phần hạ tầng trong Docker Compose (môi trường phát triển)

| Thành phần | Ảnh Docker | Cổng trên máy | Vai trò |
| :---: | :---: | :---: | :---: |
| PostgreSQL (dữ liệu ứng dụng) | postgres:15-alpine | 5433 | Lưu dữ liệu của năm dịch vụ có cơ sở dữ liệu: identity, work, workspace, notification và ai |
| PostgreSQL (Keycloak) | postgres:15-alpine | không mở | Lưu dữ liệu riêng của Keycloak |
| Keycloak | quay.io/keycloak/keycloak:24.0.1 | 8088 | Máy chủ định danh, cấp và xác minh mã đăng nhập |
| Apache Kafka | apache/kafka:3.8.0 | 9092 | Chuyển sự kiện thông báo từ Work Service và Workspace Service sang Notification Service |
| Redis | redis:7-alpine | 6380 | Bộ đếm, khóa, kênh đẩy WebSocket |
| MinIO | cgr.dev/chainguard/minio | 9000 (API), 9001 (giao diện) | Lưu tệp đính kèm công việc; một container khởi tạo tạo sẵn bucket |
| Mailpit | axllent/mailpit | 1025 (SMTP), 8025 (web) | Máy chủ thư giả lập cho môi trường phát triển |
| pgAdmin | dpage/pgadmin4 | 5050 | Giao diện xem cơ sở dữ liệu |

Khởi động hạ tầng chỉ cần chạy lệnh sau trong thư mục `infrastructure/`:

```
docker compose -f docker-compose.infra.yml up -d
```

Sau khi các container chạy, cần nạp cấu hình Keycloak. Tệp xuất realm `infrastructure/keycloak/realm-export_08082026.json` được nhập vào Keycloak qua giao diện quản trị hoặc qua API (`POST /admin/realms` với mã quản trị của realm master). Bước này tạo sẵn realm `datn-realm`, client `datn-backend` và các vai trò ADMIN, USER, USER_CREATE. Đăng nhập bằng Google cần thêm cấu hình nhà cung cấp danh tính trong Keycloak và địa chỉ chuyển hướng trong Google Console. Khóa bí mật của client `datn-backend` phải khớp nhau ở ba nơi là cấu hình của identity-service, tệp Compose và tệp xuất realm.

Thư điện tử ở môi trường phát triển được chuyển tới Mailpit nên có thể xem nội dung thư xác thực tài khoản, đặt lại mật khẩu và thông báo tại cổng 8025 mà không gửi ra ngoài. Khi cần gửi thư thật, chỉ cần cấu hình SMTP bằng các biến môi trường `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` và `MAIL_FROM` của notification-service. Kafka có hai địa chỉ quảng bá: `localhost:9092` cho các dịch vụ chạy trực tiếp trên máy và `kafka:29092` cho các dịch vụ chạy trong container; dữ liệu Kafka nằm trên một volume riêng nên việc tạo lại container không làm mất sự kiện. Cách làm này giúp mọi thành viên khởi động toàn bộ môi trường chỉ bằng một lệnh, cùng dùng một phiên bản hạ tầng nên tránh được lỗi "chạy được trên máy tôi", và không làm thay đổi hệ điều hành của lập trình viên vì mọi thành phần chạy trong container.

### 4.1.3. Cài đặt và chạy ứng dụng Backend và Frontend

Sau khi hạ tầng sẵn sàng, các thành phần ứng dụng được cài đặt và chạy như sau.

#### a. Backend

Mỗi dịch vụ là một ứng dụng Spring Boot độc lập, được chạy trực tiếp trên máy ở giai đoạn phát triển để gỡ lỗi và sửa mã nhanh hơn. Maven đọc `pom.xml` cha và các module con; module `common` chứa hợp đồng sự kiện dùng chung nên phải được cài đặt (install) trước, nếu thiếu thì các dịch vụ khác sẽ gặp lỗi `NoClassDefFoundError` khi chạy. Mỗi dịch vụ được cấu hình trỏ tới PostgreSQL, Keycloak, Kafka, Redis và MinIO do Docker Compose dựng, với các cổng mặc định là API Gateway 8081, identity-service 8082, work-service 8083, ai-service 8084, workspace-service 8087 và notification-service 9994. Các dịch vụ được khởi chạy từ IDE hoặc bằng tập lệnh `start-dev.ps1` để mở lần lượt từng dịch vụ và theo dõi nhật ký. Về cơ sở dữ liệu, work-service, workspace-service, notification-service và ai-service tự áp dụng các migration Flyway khi khởi động, còn identity-service tự tạo bảng bằng JPA.

```
cd backend
mvn -pl common install -DskipTests          # cài module dùng chung
mvn -pl work-service -am spring-boot:run    # ví dụ chạy work-service
```

Mỗi dịch vụ có Dockerfile riêng, dùng ngữ cảnh build là thư mục `backend/` và sao chép đủ các tệp `pom.xml` của mọi module (vì pom cha liệt kê toàn bộ module) rồi build nhiều giai đoạn. Do đó khi thêm một module mới thì phải cập nhật cả các Dockerfile còn lại.

#### b. Frontend

Giao diện được chạy bằng Vite ở chế độ phát triển và gửi yêu cầu tới API Gateway:

```
cd frontend
npm install
npm run dev       # cổng 5173
npm run build
npm run lint
```

Máy chủ Vite chuyển tiếp các đường dẫn `/identity`, `/work`, `/workspace`, `/ai` và `/notification` (kể cả WebSocket) tới API Gateway, và có thể trỏ tới địa chỉ gateway khác bằng biến `VITE_GATEWAY_URL`. Cấu hình CORS của gateway chỉ cho phép nguồn `localhost:5173` và `localhost:3000`, nên cần mở giao diện bằng `localhost` chứ không dùng `127.0.0.1`.

### 4.1.4. Kiến trúc triển khai trên máy chủ

Môi trường chạy thật là một máy chủ AWS EC2 loại m7i-flex.large (2 vCPU, 8 GB RAM) chạy k3s, một bản phân phối Kubernetes gọn nhẹ, trên một nút duy nhất. Toàn bộ tài nguyên được khai báo bằng các tệp manifest và ghép bằng Kustomize trong thư mục `infrastructure/k8s/`, với một lớp cấu hình riêng cho máy chủ 8 GB; Docker Compose chỉ còn dùng cho môi trường phát triển. Máy chủ có một địa chỉ IP cố định (Elastic IP), và ứng dụng được truy cập qua tên miền `taskcentral.id.vn` đăng ký tại Mắt Bão, với ba tên miền con là `app.taskcentral.id.vn` cho ứng dụng, `sso.taskcentral.id.vn` cho Keycloak và `pgadmin.taskcentral.id.vn` cho pgAdmin.

Hệ thống chạy 18 pod. Về ứng dụng có bảy Deployment: Frontend, API Gateway, Identity và Work chạy hai bản sao, còn Workspace, Notification và AI Service chạy một bản; mỗi dịch vụ có probe khởi động, sẵn sàng và còn sống, kèm mức RAM và CPU yêu cầu và giới hạn. Về hạ tầng có bảy thành phần gồm PostgreSQL, Kafka, Redis, MinIO, Keycloak, Mailpit và pgAdmin, dữ liệu nằm trên các volume riêng. Việc chọn số bản sao dựa trên tính chất của từng dịch vụ: bốn dịch vụ không trạng thái hoặc nằm trên đường đi chính chạy hai bản để cập nhật không gián đoạn; AI Service chạy một bản vì khóa hội thoại nằm trong bộ nhớ, hai bản có thể thực hiện một thao tác hai lần; work-service chạy hai bản nhờ tín hiệu thời gian thực của bình luận được truyền qua Redis Pub/Sub để người dùng nối vào pod này vẫn nhận được thay đổi do pod kia xử lý.

Traefik Ingress, đi kèm k3s, là cổng vào duy nhất từ Internet: nó nhận HTTPS với chứng chỉ Let's Encrypt do cert-manager tự xin và gia hạn, rồi chuyển theo tên miền tới frontend, Keycloak và pgAdmin. API Gateway và các dịch vụ còn lại chỉ truy cập được bên trong cụm, có NetworkPolicy giới hạn kết nối giữa các pod. Khi cập nhật, Kubernetes thay pod lần lượt (rolling update), nên dịch vụ có hai bản sao luôn còn một bản phục vụ, còn ba dịch vụ một bản gián đoạn ngắn trong lúc thay pod. Khi kiểm tra thực tế, trong lúc xóa một pod API Gateway và khởi động lại identity-service, cả 103 trên 103 yêu cầu gửi liên tục đều trả mã 200. Sau khi khởi động lại cả máy chủ, hệ thống tự phục hồi sau khoảng 8 phút.

### 4.1.5. Các bước cài đặt máy chủ

Việc dựng môi trường chạy thật được thực hiện theo các bước sau. Trước hết, người triển khai chuẩn bị máy chủ: giữ nguyên các cổng 22, 80, 443 trong Security Group (không mở cổng 6443 của Kubernetes), tạo ảnh chụp ổ đĩa (snapshot) làm đường lui, và điền tên miền, giao thức, tài khoản Docker Hub vào tệp `infrastructure/prod/public.env`, là nơi duy nhất ghi cấu hình công khai và không chứa bí mật. Các bí mật như mật khẩu cơ sở dữ liệu, khóa của Keycloak và khóa API nằm trong tệp `secrets.env` chỉ tồn tại trên máy chủ.

Bước kế tiếp là gắn tên miền: tại trang quản lý của nhà đăng ký, giữ Name Server mặc định và tạo ba bản ghi loại A cho `app`, `sso` và `pgadmin`, cùng trỏ về Elastic IP của máy chủ (không tạo bản ghi AAAA vì máy chủ không có IPv6, nếu có thì Let's Encrypt sẽ cấp chứng chỉ thất bại). Tên miền, giao thức và tài khoản Docker Hub được ghi vào `public.env` bằng tập lệnh `set-public-host.sh`, và chỉ cần tiến hành các bước sau khi DNS đã phân giải đúng. Tiếp theo, trên máy chủ cài k3s bằng tập lệnh cài đặt chính thức kèm quy tắc tường lửa cho mạng nội bộ của pod và service, rồi cài cert-manager. Sau đó áp các manifest ở mức cụm trong `infrastructure/k8s/cluster/` để tạo namespace `datn`, cấu hình Traefik, nhà phát hành chứng chỉ Let's Encrypt và tài khoản `deployer` có quyền chỉ trong namespace này. Tài khoản `deployer` là tài khoản duy nhất mà quy trình CI/CD dùng, và nó nhận một tệp kubeconfig riêng, tách biệt hoàn toàn khỏi quyền quản trị cụm.

Sau khi cụm sẵn sàng, tầng dữ liệu (PostgreSQL, Kafka, Redis, MinIO, Mailpit) được dựng trước bằng lệnh `deploy.sh data`. Với môi trường đã chạy bằng Docker Compose, dữ liệu được sao lưu, khôi phục vào PostgreSQL và MinIO của cụm rồi đối chiếu số dòng của các bảng chính (người dùng, không gian làm việc, dự án, công việc) để bảo đảm không mất dữ liệu. Cuối cùng, toàn bộ ứng dụng được triển khai bằng lệnh `deploy.sh deploy <tag>`, tập lệnh này chờ các dịch vụ khởi động nối tiếp nhau (lần chạy thật mất khoảng 8 phút), rồi cert-manager cấp chứng chỉ và HTTPS bắt đầu hoạt động. Vì Keycloak chỉ nạp tệp realm khi realm chưa tồn tại, nên sau lần triển khai đầu tiên với tên miền mới, quản trị viên phải vào Keycloak sửa tay các địa chỉ chuyển hướng hợp lệ (Valid redirect URIs) và Web origins của client `datn-backend` sang tên miền mới; đồng thời cập nhật địa chỉ chuyển hướng trong Google Console (đăng nhập Google) và trong GitHub OAuth App (tích hợp GitHub). Từ lần đó trở đi, mọi lần phát hành đều do quy trình CI/CD thực hiện mà người triển khai không phải thao tác thủ công.

Kết quả được kiểm tra ở ba mức. Về địa chỉ, chứng chỉ `datn-tls` phải ở trạng thái sẵn sàng và `issuer` của Keycloak phải đúng là `https://sso.taskcentral.id.vn/realms/datn-realm`. Về chức năng, đăng nhập, đăng ký có xác thực email, tạo không gian làm việc và kết nối WebSocket qua Traefik đều hoạt động qua HTTPS. Về tính sẵn sàng, các thử nghiệm xóa pod, khởi động lại dịch vụ và khởi động lại máy chủ đã nêu ở mục 4.1.4. Về sao lưu, một công việc định kỳ (CronJob) sao lưu PostgreSQL lúc 02:00 hằng ngày và giữ bản sao lưu bảy ngày, đồng thời đã được chạy thử thủ công thành công.

### 4.1.6. Quy trình CI/CD

Việc phát hành được tự động hóa bằng GitHub Actions, định nghĩa trong `.github/workflows/ci-cd.yml`. Để quy trình chạy được, cần tạo trên GitHub các secret `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `DEPLOY_SSH_KEY`, `DEPLOY_HOST` và `DISCORD_WEBHOOK_DEPLOY`. Quy trình gồm bốn công việc, được trình bày ở Hình 4.1 và Bảng 4.3. Một lần đẩy mã chỉ đổi tài liệu thì không chạy quy trình.

##### Hình 4.1: Quy trình CI/CD và kiến trúc máy chủ triển khai

###### Bảng 4.3: Các công việc của quy trình CI/CD

| Công việc | Khi nào chạy | Nội dung |
| :---: | :---: | :---: |
| Test backend | Pull request và push main | JDK 21, `mvn verify` bỏ các `*ApplicationTests` (cần cơ sở dữ liệu thật); tải lên báo cáo kiểm thử |
| Lint và build frontend | Pull request và push main | `npm ci`, `npm run lint`, `npm run build` |
| Build, push và deploy | Chỉ push main (hoặc chạy tay có chọn deploy) | Gắn thẻ ảnh bằng 7 ký tự đầu của git SHA; build và đẩy 7 ảnh lên Docker Hub; gửi gói cấu hình qua SSH; `deploy.sh` áp manifest vào cụm, chờ cập nhật xong và kiểm tra; kiểm tra công khai qua HTTPS |
| Báo Discord | Sau lượt chạy trên main, kể cả khi lỗi | Gửi kết quả kiểm thử và triển khai về kênh Discord của nhóm |

Khi mã được đưa vào nhánh chính, hai công việc kiểm thử backend và kiểm tra, build frontend chạy trước; chỉ khi cả hai đạt thì công việc phát hành mới chạy. Công việc này gắn thẻ ảnh bằng bảy ký tự đầu của mã băm commit, build bảy ảnh Docker (sáu dịch vụ backend và frontend) rồi đẩy lên Docker Hub. Địa chỉ Keycloak được nhúng vào gói frontend ngay lúc build nên được đọc từ `public.env`. Sau đó quy trình đóng gói thư mục `k8s`, `prod` và `keycloak` theo đúng commit, gửi qua SSH tới máy chủ để chạy `deploy.sh deploy <tag>`, và cuối cùng gọi thử địa chỉ kiểm tra tình trạng qua HTTPS cho tới khi dịch vụ phản hồi.

Quy trình được thiết kế với một số quyết định về an toàn. Khóa SSH của GitHub Actions trên máy chủ bị hạn chế, chỉ chạy được `deploy.sh` với bốn lệnh `data`, `deploy <tag>`, `rollback` và `check`, và thẻ ảnh phải là chuỗi SHA hợp lệ. Mỗi lần triển khai gửi kèm gói manifest, cấu hình và realm theo đúng commit nên cấu hình và ảnh luôn đồng bộ, còn mật khẩu nằm ở `secrets.env` trên máy chủ, được nạp thành Secret của Kubernetes, không đi theo gói và không nằm trong kho mã. Sau khi áp manifest, `deploy.sh` kiểm tra sức khỏe của identity, work, workspace, ai-service và trang chủ; nếu có lỗi thì tự quay về bản trước (cấu trúc cơ sở dữ liệu đã chuyển đổi thì không được hoàn tác) và báo job thất bại, đồng thời giữ lại năm bản phát hành gần nhất. Pull request chỉ chạy kiểm thử và build, không dùng secret và không triển khai, còn lượt chạy trên nhánh chính không bị hủy giữa chừng.

Về vận hành, ngoài CronJob sao lưu PostgreSQL, tập lệnh `monitor.sh` trên máy chủ kiểm tra đĩa, RAM, trạng thái pod, bản sao lưu và chứng chỉ mỗi 5 phút, còn một quy trình GitHub Actions riêng (`uptime.yml`) kiểm tra website từ bên ngoài mỗi 10 phút. Mọi cảnh báo được gửi về kênh Discord của nhóm. Hướng dẫn từng bước chi tiết nằm ở `docs/cicd/deploy_kubernetes/DEPLOY_KUBERNETES.md`. Bản triển khai thật đã chạy được chuỗi đăng ký, xác thực email, đăng nhập và tạo không gian làm việc qua HTTPS.
