# CHƯƠNG 4. CÀI ĐẶT, KIỂM THỬ VÀ ĐÁNH GIÁ HỆ THỐNG

Chương này trình bày quá trình đưa hệ thống từ thiết kế ở Chương 3 sang môi trường chạy được. Phần đầu mô tả môi trường phát triển, cách cài đặt hệ thống trên máy cá nhân và cách triển khai lên máy chủ bằng quy trình tự động. Tiếp theo là kiểm thử hệ thống theo kịch bản và kiểm thử đơn vị, kèm kết quả chạy thật và độ phủ mã nguồn đo bằng công cụ. Cuối chương là phần minh họa các màn hình chính và đánh giá ưu điểm, hạn chế của hệ thống.

## 4.1. Cài đặt hệ thống

### 4.1.1. Môi trường phát triển và công cụ sử dụng

Hệ thống được phát triển và chạy thử trên máy cá nhân (Windows) trước khi triển khai lên máy chủ. Các thành phần hạ tầng chạy trong container, còn các dịch vụ ứng dụng chạy trực tiếp từ môi trường phát triển để thuận tiện gỡ lỗi.

**Bảng 4.1: Môi trường và công cụ sử dụng**

| Hạng mục | Phiên bản / công cụ | Ghi chú |
| :--- | :--- | :--- |
| Ngôn ngữ backend | Java 21 | Cấu hình `java.version = 21` |
| Khung backend | Spring Boot 3.5.4, Spring Cloud 2025.0.0 | Maven nhiều module: `common`, `api-gateway`, `identity-service`, `work-service`, `workspace-service`, `notification-service`, `ai-service` |
| Frontend | React 19, Vite 8, JavaScript thuần | Cần Node `^20.19` hoặc `>=22.12` |
| Cơ sở dữ liệu | PostgreSQL 15 | Một cơ sở dữ liệu chung `datn_main_db`, mỗi dịch vụ sở hữu bảng riêng |
| Xác thực | Keycloak 24.0.1 | Realm `datn-realm` |
| Bộ nhớ đệm | Redis 7 | Hạn mức lượt gọi AI, khóa công việc định kỳ, đẩy WebSocket nhiều bản sao |
| Hàng đợi sự kiện | Apache Kafka 3.8.0 (KRaft) | Topic `notification-events` |
| Lưu tệp | MinIO | Bucket `work-attachments` |
| Thư điện tử (phát triển) | Mailpit | SMTP cổng 1025, giao diện web cổng 8025 |
| Đóng gói và triển khai | Docker, Docker Compose (phát triển), Kubernetes k3s (máy chủ) | |
| IDE | IntelliJ IDEA (backend), Visual Studio Code (frontend) | |
| Kiểm soát phiên bản | Git, GitHub | Quy trình CI/CD bằng GitHub Actions |

Các công cụ chính trong quá trình phát triển gồm IntelliJ IDEA cho các dịch vụ Java (chạy và gỡ lỗi từng dịch vụ) và Visual Studio Code cho giao diện React. Mã nguồn được quản lý bằng Git và GitHub, toàn bộ hệ thống nằm trong một kho mã duy nhất; thư viện được quản lý bằng Maven cho backend và npm cho frontend. Cơ sở dữ liệu PostgreSQL được xem bằng pgAdmin có sẵn trong Docker Compose, còn các thành phần hạ tầng chạy trong Docker Desktop.

Cấu trúc kho mã gồm bốn thư mục chính: `backend/` (Maven nhiều module), `frontend/`, `infrastructure/` (các tệp Docker Compose, cấu hình Keycloak, thư mục `prod/` chứa cấu hình chạy thật và `k8s/` chứa manifest Kubernetes) và `docs/` (tài liệu).

### 4.1.2. Cài đặt các thành phần hạ tầng với Docker Compose

Để các thành viên có cùng một môi trường chạy, nhóm dùng Docker Compose để dựng toàn bộ hạ tầng. Nguyên tắc: hạ tầng cốt lõi được định nghĩa hoàn toàn trong tệp `infrastructure/docker-compose.infra.yml`; cơ sở dữ liệu, Keycloak, Kafka, Redis, MinIO và máy chủ thư chạy dưới dạng các container độc lập, tách biệt khỏi máy của lập trình viên.

**Bảng 4.2: Các thành phần hạ tầng trong Docker Compose**

| Thành phần | Ảnh Docker | Vai trò |
| :--- | :--- | :--- |
| PostgreSQL | `postgres:15-alpine` | Lưu dữ liệu của cả năm dịch vụ có cơ sở dữ liệu |
| Keycloak | `quay.io/keycloak/keycloak:24.0.1` | Máy chủ định danh, cấp và xác minh mã đăng nhập |
| Apache Kafka | `apache/kafka:3.8.0` | Chuyển sự kiện thông báo từ Work Service và Workspace Service sang Notification Service |
| Redis | `redis:7-alpine` | Bộ đếm, khóa, kênh đẩy WebSocket |
| MinIO | `cgr.dev/chainguard/minio` | Lưu tệp đính kèm công việc |
| Mailpit | `axllent/mailpit:v1.34.0` | Máy chủ thư giả lập cho môi trường phát triển |

Khởi động hạ tầng chỉ cần một lệnh:

```bash
cd infrastructure
docker compose -f docker-compose.infra.yml up -d
```

Sau khi các container chạy, cần nạp cấu hình Keycloak. Tệp xuất realm (`infrastructure/keycloak/realm-export_08082026.json`) được nhập vào Keycloak qua giao diện quản trị hoặc API (`POST /admin/realms` với mã quản trị của realm master). Bước này tạo sẵn realm `datn-realm`, client `datn-backend` và các vai trò `ADMIN`, `USER`, `USER_CREATE`. Đăng nhập bằng Google cần thêm cấu hình nhà cung cấp danh tính và địa chỉ chuyển hướng trong Google Console. Khóa bí mật của client `datn-backend` phải khớp nhau ở ba nơi: cấu hình identity-service, tệp Compose và tệp xuất realm.

Thư điện tử ở môi trường phát triển được chuyển tới Mailpit nên có thể xem nội dung thư (xác thực tài khoản, đặt lại mật khẩu, thông báo) tại cổng 8025 mà không gửi ra ngoài. Khi cần gửi thư thật, cấu hình SMTP bằng các biến môi trường `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` của notification-service. Kafka có hai địa chỉ quảng bá: `localhost:9092` cho dịch vụ chạy trực tiếp trên máy và `kafka:29092` cho dịch vụ chạy trong container; dữ liệu Kafka nằm trên volume riêng nên tạo lại container không làm mất sự kiện.

Cách làm này có ba lợi ích. Hạ tầng khởi động nhanh, vì một lệnh `docker compose up -d` dựng xong toàn bộ môi trường phát triển. Môi trường đồng nhất, vì mọi thành viên dùng cùng phiên bản hạ tầng nên tránh được lỗi "chạy được trên máy tôi". Cuối cùng, môi trường được tách biệt, vì các thành phần chạy trong container không làm thay đổi hệ điều hành của lập trình viên.

### 4.1.3. Cài đặt và chạy ứng dụng Backend và Frontend

Sau khi hạ tầng sẵn sàng, các thành phần ứng dụng được cài đặt và vận hành như sau.

**a. Backend**

Mỗi dịch vụ là một ứng dụng Spring Boot độc lập. Nhóm chọn chạy trực tiếp các dịch vụ trên máy thay vì trong container ở giai đoạn phát triển để gỡ lỗi và sửa mã nhanh hơn. Quy trình gồm bốn việc. Về thư viện, Maven đọc `pom.xml` cha và các module con; module `common` chứa hợp đồng sự kiện dùng chung nên phải được cài đặt (`install`) trước, nếu thiếu sẽ gặp lỗi `NoClassDefFoundError` khi chạy dịch vụ khác. Về cấu hình kết nối, mỗi dịch vụ trỏ tới PostgreSQL, Keycloak, Kafka, Redis và MinIO do Docker Compose dựng, với các cổng mặc định là gateway 8081, identity 8082, work 8083, ai-service 8084, workspace 8087 và notification 9994. Về vận hành, các dịch vụ được khởi chạy từ IDE hoặc bằng tập lệnh `start-dev.ps1` để mở lần lượt các dịch vụ và theo dõi nhật ký. Về cơ sở dữ liệu, work-service, workspace-service, notification-service và ai-service tự áp dụng các migration Flyway khi khởi động, còn identity-service tự tạo bảng bằng JPA.

```bash
cd backend
mvn -pl common install -DskipTests                 # cài module dùng chung
mvn -pl work-service -am spring-boot:run           # ví dụ chạy work-service
```

Mỗi dịch vụ có Dockerfile riêng, dùng ngữ cảnh build là thư mục `backend/` và sao chép đủ các tệp `pom.xml` của mọi module (vì pom cha liệt kê toàn bộ module) rồi build nhiều giai đoạn. Thêm một module mới đòi hỏi cập nhật cả các Dockerfile còn lại.

**b. Frontend**

Giao diện được chạy bằng Vite ở chế độ phát triển, gửi yêu cầu tới API Gateway:

```bash
cd frontend
npm install
npm run dev        # cổng 5173, proxy /identity, /work, /workspace, /ai, /notification tới gateway
npm run build
npm run lint
```

Máy chủ Vite chuyển tiếp các đường dẫn `/identity`, `/work`, `/workspace`, `/ai`, `/notification` (kể cả WebSocket) và có thể trỏ tới địa chỉ gateway khác bằng biến `VITE_GATEWAY_URL`. Cấu hình CORS của gateway chỉ cho phép nguồn `localhost:5173` và `localhost:3000`, nên cần mở frontend bằng `localhost` chứ không dùng `127.0.0.1`.

### 4.1.4. Triển khai production và quy trình CI/CD

Môi trường chạy thật là một máy chủ AWS EC2 `m7i-flex.large` (2 vCPU, 8 GB RAM) chạy k3s, một bản phân phối Kubernetes gọn nhẹ, trên một nút. Toàn bộ tài nguyên được khai báo bằng tệp manifest và ghép bằng Kustomize trong `infrastructure/k8s/`; Docker Compose chỉ còn dùng cho môi trường phát triển. Hệ thống chạy 18 pod, thuộc ba nhóm. Nhóm **ứng dụng** gồm bảy Deployment: frontend, API Gateway, Identity và Work chạy hai bản sao, còn Workspace, Notification và AI Service chạy một bản; mỗi dịch vụ có probe khởi động, sẵn sàng và còn sống, kèm mức RAM, CPU yêu cầu và giới hạn. Nhóm **hạ tầng** gồm PostgreSQL, Kafka, Redis, MinIO, Keycloak, Mailpit và pgAdmin, với dữ liệu nằm trên các volume riêng. Nhóm **đường vào** là Traefik Ingress, nhận HTTPS (chứng chỉ Let's Encrypt do cert-manager cấp) và chuyển theo ba tên miền con tới frontend, Keycloak và pgAdmin; API Gateway và các dịch vụ còn lại chỉ truy cập được bên trong cụm, và NetworkPolicy giới hạn kết nối giữa các pod.

Khi cập nhật, Kubernetes thay pod lần lượt (rolling update). Dịch vụ có hai bản sao luôn còn một bản phục vụ; ba dịch vụ một bản gián đoạn ngắn trong lúc thay pod. Khi kiểm tra thật, trong lúc xóa một pod và khởi động lại identity-service, cả 103 trên 103 yêu cầu đều trả mã 200. Sau khi khởi động lại máy chủ, hệ thống tự phục hồi sau khoảng 8 phút.

**Hình 4.1: Quy trình CI/CD và kiến trúc máy chủ triển khai**

![Hình 4.1: Quy trình CI/CD và kiến trúc máy chủ triển khai](../img/cicd_trien_khai.png)

Quy trình CI/CD (`.github/workflows/ci-cd.yml`) có bốn công việc. Lần đẩy mã chỉ đổi tài liệu thì không chạy quy trình.

**Bảng 4.3: Các công việc của quy trình CI/CD**

| Công việc | Khi nào chạy | Nội dung |
| :--- | :--- | :--- |
| Test backend | Pull request và push `main` | JDK 21, `mvn verify` bỏ các `*ApplicationTests` (cần cơ sở dữ liệu thật); tải lên báo cáo kiểm thử |
| Lint và build frontend | Pull request và push `main` | `npm ci`, `npm run lint`, `npm run build` |
| Build, push và deploy | Chỉ push `main` (hoặc chạy tay có chọn deploy) | Gắn thẻ ảnh bằng 7 ký tự đầu của git SHA; build và đẩy 7 ảnh lên Docker Hub; gửi gói cấu hình qua SSH; `deploy.sh` áp manifest vào cụm, chờ cập nhật xong và kiểm tra; kiểm tra công khai qua HTTPS |
| Báo Discord | Sau lượt chạy trên `main`, kể cả khi lỗi | Gửi kết quả kiểm thử và triển khai về kênh Discord của nhóm |

Quy trình có một số quyết định thiết kế đáng chú ý. Về khóa SSH, khóa riêng của GitHub Actions trên máy chủ bị hạn chế, chỉ chạy được `deploy.sh` với bốn lệnh `data`, `deploy <tag>`, `rollback` và `check`, và thẻ ảnh phải là chuỗi SHA hợp lệ. Về cấu hình, mỗi lần triển khai gửi gói gồm manifest, cấu hình và realm theo đúng commit nên cấu hình và ảnh luôn đồng bộ; mật khẩu nằm ở `secrets.env` trên máy chủ, được nạp thành Secret của Kubernetes, không đi theo gói và không nằm trong kho mã. Về kiểm tra và quay lui, `deploy.sh` kiểm tra sức khỏe của identity, work, workspace, ai-service và trang chủ, nếu lỗi thì tự quay về bản trước (cấu trúc cơ sở dữ liệu đã chuyển đổi không được hoàn tác) và giữ năm bản phát hành gần nhất. Pull request chỉ chạy kiểm thử và build, không dùng secret và không triển khai, còn lượt chạy trên `main` không bị hủy giữa chừng. Cuối cùng, về sao lưu và giám sát, một CronJob sao lưu PostgreSQL lúc 02:00 hằng ngày, tập lệnh `monitor.sh` trên máy chủ kiểm tra đĩa, RAM, pod, bản sao lưu và chứng chỉ mỗi 5 phút, và một quy trình GitHub Actions riêng kiểm tra website từ bên ngoài mỗi 10 phút; mọi cảnh báo được gửi về Discord.

Hướng dẫn từng bước nằm ở `docs/cicd/deploy_kubernetes/DEPLOY_KUBERNETES.md`. Bản triển khai thật đã chạy được chuỗi đăng ký, xác thực email, đăng nhập và tạo Workspace qua HTTPS.

## 4.2. Kiểm thử hệ thống

### 4.2.1. Môi trường kiểm thử

Hệ thống được kiểm thử trên Windows 11 với Chrome và Edge, đủ hạ tầng (PostgreSQL, Keycloak, Kafka, Redis, MinIO, Mailpit), đủ các dịch vụ Spring và frontend. Mỗi kịch bản dùng ba tài khoản thuộc ba vai trò (quản trị viên dự án, thành viên, người xem) mở ở ba cửa sổ trình duyệt độc lập, với dữ liệu từ dự án "Mộc Coffee" (sinh từ mẫu F&B) và dự án Blog.

### 4.2.2. Các chức năng được kiểm thử

Dựa trên các use case và luồng nghiệp vụ ở Chương 3, nhóm xây dựng kịch bản cho năm nhóm chức năng. Cột "Kiểm chứng tự động" ghi tên lớp kiểm thử đơn vị đã chạy đạt (mục 4.3.5) nếu quy tắc đó có bài kiểm thử; ghi "Thủ công" nếu chỉ kiểm bằng thao tác trên giao diện.

**Bảng 4.4: Bảng thống kê số lượng test case hệ thống**

| STT | Chức năng chính | Bảng test case | Tổng số case | Có test đơn vị | Thủ công |
| :-: | :--- | :-: | :-: | :-: | :-: |
| 1 | Xác thực và phân quyền | Bảng 4.5 | 5 | 2 | 3 |
| 2 | Công việc, quy trình, phân cấp | Bảng 4.6 | 5 | 5 | 0 |
| 3 | Giai đoạn, bảng tiến độ, báo cáo | Bảng 4.7 | 5 | 3 | 2 |
| 4 | Hoàn thành, đóng góp, thông báo | Bảng 4.7 | 5 | 2 | 3 |
| 5 | Dự án mẫu | Bảng 4.7 | 3 | 2 | 1 |
| | **Tổng** | | **23** | **14** | **9** |

### 4.2.3. Một số test case hệ thống chi tiết

**Bảng 4.5: Các kịch bản kiểm thử xác thực và phân quyền**

| Mã | Kịch bản | Kết quả mong đợi | Kiểm chứng tự động |
| :-: | :--- | :--- | :--- |
| TC-A01 | Đăng ký, mở thư trong Mailpit, bấm liên kết xác thực | Tài khoản `INACTIVE` cho đến khi xác thực, sau đó đăng nhập được | Thủ công |
| TC-A02 | Đăng nhập bằng tài khoản chưa xác thực | Bị từ chối mã 403, báo cần xác thực email | Thủ công |
| TC-A03 | Quên mật khẩu, mở liên kết, đặt mật khẩu mới | Đăng nhập được bằng mật khẩu mới; liên kết hết hạn sau 30 phút | Thủ công |
| TC-A04 | Người không có vai trò trong dự án mở dự án | 403, không lộ dữ liệu (mặc định từ chối) | `ProjectMemberServiceTest` |
| TC-A05 | Người xem tạo công việc | 403 do thiếu quyền `ISSUE_CREATE` | `ProjectMemberServiceTest`, `ProjectPermissionGuardTest` |

**Bảng 4.6: Các kịch bản kiểm thử công việc, quy trình, phân cấp**

| Mã | Kịch bản | Kết quả mong đợi | Kiểm chứng tự động |
| :-: | :--- | :--- | :--- |
| TC-W01 | Gắn Sub-task trực tiếp vào Epic | Bị từ chối kèm lý do (`InvalidHierarchyException`) | `StrictHierarchyValidatorTest` |
| TC-W02 | Chuyển trạng thái; kéo thẻ tới cột không có bước chuyển | Bước hợp lệ: đổi trạng thái và ghi nhật ký; không có bước: lỗi 400 giải thích | `WorkflowEngineServiceTest`, `BoardServiceTest` |
| TC-W03 | Chuyển công việc đang bị `BLOCKS` bởi việc chưa xong | Bị từ chối | `WorkflowEngineServiceTest` |
| TC-W04 | A chặn B, B chặn C, thêm C chặn A | Bị từ chối kèm chu trình `A -> B -> C -> A` | `DependencyCycleDetectorTest` |
| TC-W05 | Mở lại Sub-task khi Task cha đã DONE | Task cha tự mở lại sang "Đang làm" | `WorkflowEngineServiceTest` |

**Bảng 4.7: Các kịch bản kiểm thử giai đoạn, hoàn thành, thông báo và dự án mẫu**

| Mã | Kịch bản | Kết quả mong đợi | Kiểm chứng tự động |
| :-: | :--- | :--- | :--- |
| TC-S01 | Bắt đầu giai đoạn khi đã có giai đoạn `ACTIVE` | 409 kèm tên giai đoạn đang chạy | `SprintServiceTest` |
| TC-S02 | Hoàn tất giai đoạn, chuyển việc chưa xong về Backlog | Việc xong giữ nguyên giai đoạn; việc chưa xong về Backlog, Sub-task đi theo cha | `SprintServiceTest` |
| TC-S03 | Kéo thẻ vào cột đã đạt WIP tối đa | Bị chặn; kéo thẻ ra khỏi cột vẫn được | `WIPLimitGuardTest` |
| TC-S04 | Mở Burndown của giai đoạn đang chạy | Có đường lý tưởng, đường thực tế, vùng đổi phạm vi (dựng từ nhật ký) | Thủ công |
| TC-S05 | Đổi tên trạng thái rồi mở báo cáo giai đoạn đã đóng | Số liệu không đổi (đọc từ bản chụp) | Thủ công |
| TC-N01 | Thành viên chuyển công việc sang DONE | Trạng thái giữ nguyên, hiện "Chờ duyệt HT"; quản trị viên nhận thông báo | `WorkflowEngineServiceTest` |
| TC-N02 | Quản trị viên xác nhận hoặc từ chối kèm lý do | Xác nhận: sang DONE, ghi điểm; từ chối: giữ trạng thái, lý do thành bình luận | `WorkItemCompletionServiceTest` |
| TC-N03 | Hoàn thành việc 5 điểm trễ 2 ngày | Ghi 4,0 điểm, ghi chú "Trễ 2 ngày (-20%)" | Thủ công |
| TC-N04 | Giao việc cho người đang mở ứng dụng | Số trên chuông tăng ngay không tải lại trang; bấm mở đúng công việc | Thủ công |
| TC-N05 | Tắt notification-service, giao việc, bật lại | Thông báo vẫn đến, không trùng | Thủ công (`OutboxRelayTest` cho phần relay) |
| TC-T01 | Tạo dự án `MOC` từ mẫu F&B | Đủ trạng thái, quy trình, giai đoạn, công việc; ngày dời theo ngày bắt đầu mới | `ProjectCloneEngineTest` |
| TC-T02 | So sánh thành viên dự án mới với dự án mẫu | Dự án mới chỉ có người tạo | Thủ công |
| TC-T03 | Đánh dấu dự án thiếu nhóm trạng thái DONE làm mẫu | Báo lỗi mức ERROR, không cho dùng làm mẫu | `TemplateIntegrityValidatorTest` |

**Ghi chú.** Các test case "Thủ công" là kết quả mong đợi theo quy tắc nghiệp vụ, chưa có biên bản ghi nhận từng ca. Kịch bản đầy đủ nằm ở `docs/services/work_service/DEMO/` và `docs/services/work_service/test/`. Riêng hệ thống thông báo có đợt kiểm thử tích hợp được ghi nhận đạt trong `docs/services/notification/3_TRIEN_KHAI_VA_KIEM_THU.md`: 33 kiểm tra với Kafka và PostgreSQL thật, 52 kiểm tra giao diện bằng trình duyệt tự động với ba người dùng, 24 kiểm tra cài đặt và kiểm tra hai bản sao dùng chung Redis.

### 4.2.4. Kịch bản kiểm thử đa ngành

Để kiểm tra mô hình công việc có đủ tổng quát, nhóm đóng vai 20 người dùng ở 20 ngành (phần mềm, xây dựng, F&B, y tế, luật, game, kiểm toán…), mỗi ngành dựng một dự án đại diện và đối chiếu từng thao tác với mã nguồn work-service (`docs/scenario_test/`), chấm thang 10 theo tám tiêu chí. Kết quả: 6 ngành từ 8 điểm trở lên (Phần mềm 9,5; Game 9,2; Marketing 8,8; F&B 8,5), 11 ngành từ 5 đến dưới 8 và 3 ngành dưới 5 (Luật 4,5; Sản xuất 4,0; Xây dựng 3,5). Các điểm nghẽn gồm: giới hạn cứng ba tầng phân cấp, chỉ ba nhóm trạng thái, một người thực hiện mỗi công việc, đơn vị đo chỉ có điểm và thời gian. Đây là đánh giá nội bộ bằng đối chiếu mã nguồn và mô phỏng, không phải khảo sát người dùng thật.

## 4.3. Kiểm thử đơn vị

### 4.3.1. Các đơn vị và các hàm được chọn kiểm thử

Các đơn vị được chọn theo hai tiêu chí: chứa quy tắc nghiệp vụ hoặc thuật toán dễ sai, và kiểm thử cô lập được không cần cơ sở dữ liệu hay Keycloak.

**Bảng 4.8: Các đơn vị được chọn kiểm thử**

| Dịch vụ | Đơn vị (lớp) | Lý do chọn |
| :--- | :--- | :--- |
| work-service | `ProjectMemberServiceImpl`, `ProjectPermissionGuard`, `WorkspaceAccessGuard` | Quyết định và cưỡng chế quyền |
| work-service | `WorkflowEngineServiceImpl`, `WorkItemCompletionGate`, `StrictHierarchyValidator`, `DependencyCycleDetector`, `LexoRankService` | Máy trạng thái, cổng hoàn thành, thuật toán lõi |
| work-service | `SprintServiceImpl`, `BoardServiceImpl`, `WIPLimitGuard`, `ProjectCloneEngine`, `OutboxRelay`, `MemberWorkloadAnalyzer`, các lớp GitHub | Giai đoạn, tiến độ, bảng tiến độ, nhân bản, hộp thư sự kiện, bảo mật tích hợp |
| workspace-service | `WorkspaceServiceImpl`, `WorkspaceMemberServiceImpl`, `WorkspaceLastOwnerGuard` | Quyền và bảo vệ chủ cuối cùng |
| notification-service | `NotificationCatalog`, `NotificationIngestService`, `NotificationPreferenceService`, `StompAuthChannelInterceptor` | Dựng nội dung, chống trùng, cài đặt, xác thực WebSocket |
| ai-service | `ToolRegistry`, `HistoryWindow`, `MessageJson` | Đăng ký công cụ, cắt lịch sử hội thoại |

### 4.3.2. Phương pháp kiểm thử đơn vị

Kiểm thử đơn vị theo phương pháp hộp trắng (White-box Testing): bài kiểm thử viết dựa trên logic bên trong của mã nguồn để bao phủ các nhánh thành công, ngoại lệ và điều kiện biên. Công cụ gồm JUnit 5, Mockito (giả lập phụ thuộc), AssertJ và MockMvc độc lập cho controller; mỗi bài theo mẫu Arrange, Act, Assert.

Ưu điểm của phương pháp này là bảo đảm chất lượng logic, phát hiện lỗi sớm, chạy nhanh và chạy được trong CI vì không cần cơ sở dữ liệu, Keycloak hay Kafka. Nhược điểm là bài kiểm thử gắn chặt với cài đặt nên phải sửa khi mã đổi, và đối tượng giả lập không phát hiện được lỗi ở truy vấn thật hay cấu hình môi trường nên cần bổ sung kiểm thử hệ thống; các bài `*ApplicationTests` cần cơ sở dữ liệu thật nên bị loại khỏi lượt chạy CI.

### 4.3.3. Một số test case chính

**Bảng 4.9: Một số bài kiểm thử đơn vị tiêu biểu**

| Lớp kiểm thử | Tình huống kiểm tra | Số bài | Kết quả |
| :--- | :--- | :-: | :-: |
| `DependencyCycleDetectorTest` | Tự chặn, chu trình hai và nhiều nút, đồ thị hình thoi hợp lệ | 5 | Đạt |
| `LexoRankServiceTest` | 500 lần chèn giữa, đầu, cuối; thứ tự luôn nghiêm ngặt | 8 | Đạt |
| `ProjectMemberServiceTest` | Quyền của trưởng dự án, người ngoài, quản trị hệ thống, thành viên; xóa quản trị viên cuối cùng | 16 | Đạt |
| `WorkflowEngineServiceTest` | Bước chuyển bị chặn bởi `BLOCKS`, `ALL_SUBTASKS_DONE`; hoàn thành và mở lại dây chuyền; "Tạm hoàn thành" | 26 | Đạt |
| `SprintServiceTest` | Một giai đoạn đang chạy; bắt buộc ngày kết thúc; đóng giai đoạn chụp số liệu trước khi di chuyển | 13 | Đạt |
| `BoardServiceTest`, `WIPLimitGuardTest` | Kéo thả qua quy trình, vượt WIP, phiên bản thẻ cũ | 8, 7 | Đạt |
| `ProjectCloneEngineTest`, `TemplateIntegrityValidatorTest` | Ánh xạ ID, dời ngày, các lỗi toàn vẹn | 5, 11 | Đạt |
| `OutboxRelayTest` | Phân biệt lỗi môi giới (không tăng số lần thử) và lỗi dữ liệu (đến `FAILED`) | 5 | Đạt |
| `NotificationIngestServiceTest`, `NotificationCatalogTest` | Chống trùng bằng `dedup_key`, gộp, đóng "Cần xử lý"; dựng nội dung từng loại | 16, 78 | Đạt |
| `MemberWorkloadAnalyzerTest` | Khối lượng còn lại so với năng lực, xếp mức nguy cơ trễ của thành viên | 10 | Đạt |
| `WorkspaceLastOwnerGuardTest` | Không gian làm việc không mất chủ cuối cùng | 13 | Đạt |
| `GitHubTokenCipherTest`, `GitHubWebhookSignatureValidatorTest` | Mã hóa token; chữ ký webhook đúng và sai | 6, 5 | Đạt |

### 4.3.4. Ví dụ kịch bản kiểm thử mẫu

**Ví dụ 1: Test case thành công, hoàn tất giai đoạn phải chụp số liệu trước khi di chuyển công việc.** Nếu di chuyển trước, bản chụp sẽ ghi sai số liệu; `InOrder` của Mockito xác minh thứ tự.

**Hình 4.2: Test case thành công: chụp số liệu giai đoạn trước khi di chuyển công việc**

```java
@Test
@DisplayName("completeSprint: chụp snapshot TRƯỚC khi di chuyển công việc")
void completeSprint_snapshotsBeforeMoving() {
    sprint.setState(SprintState.ACTIVE);
    stubCompleteSprint(List.of(item(todoStatus, "3")));
    sprintService.completeSprint(sprintId, new CompleteSprintRequest(), UUID.randomUUID());
    InOrder inOrder = inOrder(snapshotEngine, workItemRepository);
    inOrder.verify(snapshotEngine).generateFinalSnapshot(any(), anyList(), any(), any(), any(), anyString(), anyList());
    inOrder.verify(workItemRepository).saveAll(anyList());
}
```

**Ví dụ 2: Test case ngoại lệ, phát hiện chu trình phụ thuộc nhiều nút.** Với `A→B`, `B→C`, `C→D` đã có, thêm `D` chặn `A` phải bị từ chối và nêu đường đi của chu trình.

**Hình 4.3: Test case ngoại lệ: phát hiện chu trình phụ thuộc nhiều nút**

```java
@Test
@DisplayName("validateNoCycle - Multi-node cycle (A -> B -> C -> D, then D -> A) is detected")
void testMultiNodeCycle() {
    // Liên kết đã có: A -> B, B -> C, C -> D (kiểu BLOCKS)
    when(workItemLinkRepository.findByLinkType(LinkType.BLOCKS)).thenReturn(existingLinks);
    // Thêm D chặn A -> mong đợi ném CyclicDependencyException, đường đi chứa cả bốn công việc
}
```

**Ví dụ 3: Test case bảo mật, người ngoài dự án không có quyền nào** (nguyên tắc từ chối mặc định).

**Hình 4.4: Test case bảo mật: người ngoài dự án nhận tập quyền rỗng**

```java
@Test
@DisplayName("getMyPermissions: Outsider (no role assignment) receives empty permissions")
void testGetMyPermissions_AsOutsider_EmptyPermissions() {
    when(roleAssignmentRepository.findByProjectIdAndUserId(projectId, outsiderId)).thenReturn(List.of());
    MyProjectPermissionsResponse response = projectMemberService.getMyPermissions(projectId, outsiderId, false);
    assertThat(response.getPermissions()).isEmpty();
}
```

### 4.3.5. Kết quả kiểm thử đơn vị

Toàn bộ bài kiểm thử được chạy bằng `mvn test` trên JDK 21.0.12 và Maven 3.9.16 (bỏ các `*ApplicationTests` như cấu hình CI).

**Hình 4.5: Kết quả chạy kiểm thử đơn vị của các dịch vụ (trích từ Maven)**

```text
[INFO] Tests run: 421, Failures: 0, Errors: 0, Skipped: 0     (work-service)
[INFO] Tests run: 48,  Failures: 0, Errors: 0, Skipped: 0     (workspace-service)
[INFO] Tests run: 154, Failures: 0, Errors: 0, Skipped: 0     (notification-service)
[INFO] Tests run: 9,   Failures: 0, Errors: 0, Skipped: 0     (ai-service)
[INFO] BUILD SUCCESS
```

**Bảng 4.10: Bảng tổng hợp kết quả kiểm thử đơn vị**

| Dịch vụ | Số tệp kiểm thử | Số bài kiểm thử | Đạt | Lỗi | Tỷ lệ đạt |
| :--- | :-: | :-: | :-: | :-: | :-: |
| work-service | 52 | 421 | 421 | 0 | 100% |
| workspace-service | 5 | 48 | 48 | 0 | 100% |
| notification-service | 15 | 154 | 154 | 0 | 100% |
| ai-service | 3 | 9 | 9 | 0 | 100% |
| **Tổng** | **75** | **632** | **632** | **0** | **100%** |

Cả 632 bài đều đạt, không có lỗi hay bài bị bỏ qua; quy trình CI chạy bộ bài này trước mỗi lần triển khai. Số bài của notification-service lớn hơn số phương thức `@Test` (95) do có bài tham số hóa. identity-service chỉ có một bài nạp ngữ cảnh cần cơ sở dữ liệu thật nên không nằm trong lượt chạy; phần nghiệp vụ của dịch vụ này được kiểm thử ở mức hệ thống.

### 4.3.6. Độ phủ kiểm thử

Dự án chưa cấu hình công cụ đo độ phủ trong `pom.xml`, nên nhóm chạy JaCoCo 0.8.12 từ dòng lệnh (không sửa `pom.xml`) cùng lượt chạy trên và đọc `jacoco.csv` của từng dịch vụ.

**Bảng 4.11: Độ phủ mã nguồn theo dịch vụ**

| Dịch vụ | Số dòng được phủ / tổng | Độ phủ dòng | Độ phủ nhánh |
| :--- | :-: | :-: | :-: |
| work-service | 5.435 / 12.211 | 44,5% | 36,4% |
| workspace-service | 371 / 738 | 50,3% | 43,6% |
| notification-service | 1.112 / 1.323 | 84,1% | 62,9% |
| ai-service | 110 / 1.083 | 10,2% | 11,0% |
| **Toàn bộ backend** | **7.028 / 15.355** | **45,8%** | **37,0%** |

**Bảng 4.12: Độ phủ dòng của một số lớp cốt lõi**

| Lớp | Độ phủ | Lớp | Độ phủ |
| :--- | :-: | :--- | :-: |
| `DependencyCycleDetector` | 98% | `NotificationCatalog` | 94% |
| `WorkItemCompletionGate` | 95% | `NotificationIngestService` | 95% |
| `StrictHierarchyValidator` | 93% | `ProjectCloneEngine` | 88% |
| `LexoRankService` | 87% | `WorkflowEngineServiceImpl` | 77% |
| `SprintServiceImpl` | 56% | `BoardServiceImpl` | 26% |

Độ phủ chung chưa cao vì bài kiểm thử đơn vị tập trung vào quy tắc nghiệp vụ và thuật toán, còn nhiều lớp (controller, cấu hình, ánh xạ dữ liệu, truy vấn JPA, báo cáo, các lớp gọi mô hình ngôn ngữ) ít được kiểm thử đơn vị. Ở các thuật toán và quy tắc lõi độ phủ đạt 87% đến 98%; notification-service cao nhất (84,1%). Điểm yếu rõ nhất là `BoardServiceImpl` (26%), các lớp báo cáo (dưới 1%) và phần lớn ai-service (10,2%), cần bổ sung kiểm thử (mục 4.5.4).

## 4.4. Demo và minh họa

Các hình dưới đây chụp từ ứng dụng đang chạy; mỗi mục nêu nội dung màn hình để khớp với phần phân tích ở Chương 3.

### 4.4.1. Giao diện đăng nhập, đăng ký và không gian làm việc

Trang giới thiệu: nơi khách truy cập xem tổng quan sản phẩm và chuyển sang đăng nhập hoặc đăng ký.

**Hình 4.6: Giao diện trang giới thiệu**

> [CHÈN ẢNH: Trang giới thiệu (LandingPage)]

Giao diện đăng ký và đăng nhập: người dùng đăng ký bằng thư điện tử và mật khẩu hoặc đăng nhập bằng tài khoản Google; bên phải có phần xem trước bảng công việc.

**Hình 4.7: Giao diện đăng ký và đăng nhập**

> [CHÈN ẢNH: Trang đăng nhập, đăng ký, kèm nút đăng nhập Google]

Thư xác thực: sau khi đăng ký, hệ thống gửi thư chứa liên kết xác thực; ở môi trường phát triển thư nằm trong Mailpit.

**Hình 4.8: Thư xác thực tài khoản trong Mailpit**

> [CHÈN ẢNH: Thư xác thực email trong Mailpit]

Danh sách không gian làm việc: người dùng thấy các không gian mình tham gia và các lời mời đang chờ.

**Hình 4.9: Giao diện danh sách không gian làm việc và lời mời**

> [CHÈN ẢNH: Danh sách Workspace và lời mời Workspace]

Thành viên và cài đặt không gian làm việc: Chủ sở hữu và Quản trị viên mời thành viên, đổi vai trò và chỉnh thông tin.

**Hình 4.10: Giao diện thành viên và cài đặt không gian làm việc**

> [CHÈN ẢNH: Thành viên Workspace và cài đặt Workspace]

### 4.4.2. Giao diện dự án: Backlog, bảng tiến độ, chi tiết công việc, quy trình

Danh sách dự án và thư viện mẫu: người dùng tạo dự án trống hoặc từ mẫu, xem trước mẫu qua bốn tab.

**Hình 4.11: Giao diện danh sách dự án và thư viện mẫu**

> [CHÈN ẢNH: Danh sách dự án, thư viện mẫu và xem trước mẫu]

Backlog: hiển thị giai đoạn đang chạy, các giai đoạn dự kiến, kho việc và khu giai đoạn đã hoàn tất.

**Hình 4.12: Giao diện Backlog và giai đoạn**

> [CHÈN ẢNH: Backlog với giai đoạn đang chạy, giai đoạn dự kiến, khu giai đoạn đã hoàn tất]

Hộp thoại hoàn tất giai đoạn: cho chọn nơi chuyển các việc chưa xong và nêu hậu quả của thao tác.

**Hình 4.13: Hộp thoại hoàn tất giai đoạn**

> [CHÈN ẢNH: Hộp thoại hoàn tất giai đoạn, chọn đích cho việc chưa xong]

Bảng tiến độ: các cột theo trạng thái, giới hạn việc đang làm (WIP) và phân làn; cột không thể kéo tới bị vô hiệu hóa.

**Hình 4.14: Giao diện bảng tiến độ**

> [CHÈN ẢNH: Board Scrum/Kanban với WIP và swimlane]

Chi tiết công việc: menu trạng thái, liên kết giữa các công việc, bình luận có nhắc tên, tệp đính kèm và lịch sử thay đổi.

**Hình 4.15: Giao diện chi tiết công việc**

> [CHÈN ẢNH: Chi tiết công việc: menu trạng thái, liên kết, bình luận, tệp đính kèm, lịch sử]

Tạm hoàn thành: khi thành viên chuyển việc sang DONE, công việc hiện khung chờ Quản trị viên xác nhận; Quản trị viên thấy nút "Chờ xác nhận HT" kèm số lượng.

**Hình 4.16: Giao diện "Tạm hoàn thành" chờ xác nhận**

> [CHÈN ẢNH: Khung "Tạm hoàn thành – chờ Admin xác nhận" và nút "Chờ xác nhận HT (n)"]

Cấu hình quy trình: quản lý trạng thái, bước chuyển, điều kiện, bộ kiểm tra và việc tự động sau khi chuyển.

**Hình 4.17: Giao diện cấu hình quy trình**

> [CHÈN ẢNH: Trang cấu hình quy trình (trạng thái, bước chuyển, điều kiện)]

### 4.4.3. Giao diện báo cáo, đóng góp, thành viên, thông báo và trợ lý AI

Báo cáo Burndown: đường lý tưởng, đường thực tế và vùng thay đổi phạm vi.

**Hình 4.18: Giao diện báo cáo Burndown**

> [CHÈN ẢNH: Báo cáo Burndown]

Báo cáo Velocity và luồng tích lũy (CFD).

**Hình 4.19: Giao diện báo cáo Velocity và CFD**

> [CHÈN ẢNH: Báo cáo Velocity và CFD]

Báo cáo đóng góp: điểm của từng thành viên và sổ ghi công chỉ thêm.

**Hình 4.20: Giao diện báo cáo đóng góp và sổ ghi công**

> [CHÈN ẢNH: Báo cáo đóng góp theo thành viên và sổ ghi công]

Cảnh báo nguy cơ chậm tiến độ của thành viên (mục 2.3.6): thẻ "Nguy cơ chậm tiến độ" của trang Báo cáo hiển thị số thành viên có nguy cơ, số việc quá hạn, số việc nguy cơ cao, tổng điểm còn lại, biểu đồ phân bổ khối lượng theo mức nguy cơ và đường áp lực hạn chót (DPR, gọi là "Năng suất" trên giao diện) của từng người, kèm lý do bằng lời cho mỗi thành viên.

**Hình 4.21: Giao diện cảnh báo nguy cơ chậm tiến độ theo thành viên**

> [CHÈN ẢNH: Thẻ "Nguy cơ chậm tiến độ": danh sách thành viên theo mức nguy cơ, biểu đồ áp lực hạn chót và bảng công việc của một thành viên]

Cách tính được kiểm chứng bằng các bài kiểm thử đơn vị của `MemberWorkloadAnalyzer` (ngày giả định là thứ Hai 16/11/2026). Bảng 4.13 nêu ba tình huống đã chạy: ở tình huống thứ nhất, hai việc 2 điểm hạn thứ Sáu và một việc 3 điểm hạn thứ Sáu tuần sau cho DPR lần lượt 0,8 và 0,7 nên thành viên ở mức An toàn; ở tình huống thứ hai, năng lực lấy từ lịch sử là 3 điểm mỗi ngày nhưng việc còn lại hạn vào ngày mai đưa DPR đúng bằng 1,0, tức mức Cần theo dõi; ở tình huống thứ ba, việc quá hạn vẫn được tính vào tải và đẩy DPR tại mốc hôm nay lên 3,0.

**Bảng 4.13: Kết quả minh họa chỉ số DPR từ kiểm thử đơn vị**

| Tình huống | Khối lượng còn lại W | Năng lực C đến mốc | DPR = W / C | Mức nguy cơ |
| :--- | :-: | :-: | :-: | :-: |
| 1. Chưa đủ lịch sử, dùng mặc định 1 điểm/ngày; hạn thứ Sáu (5 ngày làm việc) | 4 điểm | 5 điểm | 0,8 | An toàn |
| 1. Cùng thành viên, mốc thứ Sáu tuần sau (10 ngày làm việc) | 7 điểm | 10 điểm | 0,7 | An toàn |
| 2. Xong 3 việc × 10 điểm trong 10 ngày làm việc (năng lực 3 điểm/ngày); còn 6 điểm hạn ngày mai (2 ngày) | 6 điểm | 6 điểm | 1,0 | Cần theo dõi |
| 3. Việc 3 điểm đã quá hạn 2 ngày, tính tại mốc hôm nay (năng lực mặc định) | 3 điểm | 1 điểm | 3,0 | Quá hạn |

Thành viên dự án và ma trận quyền theo vai trò.

**Hình 4.22: Giao diện thành viên dự án và ma trận quyền**

> [CHÈN ẢNH: Thành viên dự án và ma trận quyền theo vai trò]

Chuông thông báo: số thông báo chưa đọc tăng ngay qua WebSocket; có tab "Cần xử lý".

**Hình 4.23: Giao diện chuông thông báo**

> [CHÈN ẢNH: Chuông thông báo và bảng thông báo (tab Cần xử lý)]

Trang thông báo và cài đặt: bật tắt theo nhóm và kênh, tắt tiếng từng dự án.

**Hình 4.24: Giao diện trang thông báo và cài đặt thông báo**

> [CHÈN ẢNH: Trang thông báo và cài đặt thông báo, tắt tiếng dự án]

Trang Lời mời: gộp lời mời vào dự án và vào không gian làm việc.

**Hình 4.25: Giao diện trang Lời mời**

> [CHÈN ẢNH: Trang Lời mời (gộp lời mời dự án và Workspace)]

Tích hợp GitHub: kết nối kho, liên kết pull request và Issue vào công việc.

**Hình 4.26: Giao diện tích hợp GitHub**

> [CHÈN ẢNH: Tích hợp GitHub: kết nối kho, liên kết pull request và Issue vào công việc]

Trợ lý AI: khung hội thoại trong dự án; thao tác ghi hiện thẻ xác nhận để người dùng duyệt trước khi thực hiện.

**Hình 4.27: Giao diện trợ lý AI**

> [CHÈN ẢNH: Khung trợ lý AI với thẻ xác nhận thao tác ghi]

### 4.4.4. Giao diện quản trị hệ thống

Trang quản trị dùng bộ phiên đăng nhập riêng: xem danh sách người dùng, gán vai trò, đặt lại mật khẩu.

**Hình 4.28: Giao diện quản trị hệ thống**

> [CHÈN ẢNH: Trang quản trị: danh sách người dùng, gán vai trò, đặt lại mật khẩu]

## 4.5. Đánh giá hệ thống

### 4.5.1. Đánh giá giao diện hệ thống

Giao diện được xây dựng bằng React 19 và JavaScript thuần, không dùng thư viện giao diện bên ngoài, theo phong cách tối giản kiểu Linear với bộ quy tắc thống nhất trong `frontend/DESIGN.md`.

**a. Các điểm tích cực**

Giao diện nhất quán và gọn: ít chữ, mỗi dòng một ý, một màu nhấn duy nhất, không đổ bóng và gradient, thao tác nguy hiểm được xác nhận bằng hộp thoại có mức nghiêm trọng (danger, warning) nêu rõ hậu quả. Giao diện phản ánh quyền của người dùng: nút không được phép bị ẩn hoặc làm mờ kèm lý do, và cột bảng tiến độ không thể tới được bị vô hiệu hóa trước khi kéo. Phản hồi của giao diện nhanh, vì thao tác kéo thả và công tắc dùng cập nhật lạc quan và hoàn lại nếu máy chủ từ chối, còn thông báo, chi tiết công việc và bình luận đang mở được cập nhật theo thời gian thực. Cuối cùng, giao diện dễ làm quen với người ngoài ngành phần mềm nhờ thuật ngữ được Việt hóa theo bộ quy ước chung (ví dụ Sprint hiển thị là "Giai đoạn").

**b. Các điểm hạn chế**

Giao diện chưa có kiểm thử tự động, việc kiểm tra hiện dựa vào thao tác tay và lint. Kênh thời gian thực riêng cho bảng tiến độ (nhiều người cùng thấy thẻ di chuyển ngay) mới ở mức thiết kế, hiện mới có thông báo và chi tiết công việc, bình luận đang mở là thời gian thực. Ngoài ra hệ thống chưa có ứng dụng di động.

### 4.5.2. Đánh giá tính năng hệ thống

**a. Các ưu điểm**

**Bảng 4.14: Đối chiếu mục tiêu và kết quả**

| Mục tiêu | Mức đạt | Căn cứ |
| :--- | :-: | :--- |
| Xác thực tập trung, đăng nhập Google, xác thực email | Đạt | Keycloak, `AccountVerificationService`; chạy được trên bản triển khai thật |
| Phân quyền mặc định từ chối theo từng dự án | Đạt | `ProjectPermissionGuard`, ma trận quyền động; test đơn vị cho các nhánh chính |
| Quản lý công việc ba tầng, quy trình cấu hình được, phụ thuộc không chu trình | Đạt | Mục 2.2; test đơn vị (độ phủ 87% đến 98% ở các thuật toán lõi) |
| Giai đoạn, Backlog, bảng tiến độ, WIP, phân làn | Đạt | Mục 2.2.12; test đơn vị |
| Báo cáo Burndown, Velocity, CFD không đổi theo thời gian | Đạt, thiếu test tự động | Bản chụp số liệu và phát lại nhật ký; lớp báo cáo chưa có test đơn vị |
| Cảnh báo nguy cơ chậm tiến độ theo thành viên (DPR) | Đạt | Mục 2.3.6; Hình 4.21, Bảng 4.13; `MemberWorkloadAnalyzerTest` (10 bài) |
| Theo dõi tiến độ dự án, cảnh báo thành viên có nguy cơ trễ | Đạt | `ProjectProgressController`, `MemberWorkloadAnalyzer`; test đơn vị |
| Xác nhận hoàn thành và đóng góp khách quan | Đạt | Cổng xác nhận, sổ ghi công chỉ thêm, phạt trễ hạn |
| Thông báo thời gian thực, không mất, không sai | Đạt | Outbox, Kafka, WebSocket; kiểm thử tích hợp, hai bản sao; độ phủ 84,1% |
| Dự án mẫu, nhân bản, kiểm tra toàn vẹn | Đạt | Mục 2.4; `ProjectCloneEngine` phủ 88% |
| Tích hợp GitHub | Đạt (cơ bản) | OAuth, webhook, đồng bộ Issue, liên kết pull request |
| Trợ lý AI hỗ trợ lập kế hoạch | Đạt (cơ bản) | AI Service chạy cùng hệ thống, công cụ đọc và ghi có xác nhận; mới có test cho phần lõi (10,2%) |
| Triển khai tự động, đóng gói Docker | Đạt | Quy trình CI/CD, bản chạy thật trên Kubernetes có HTTPS |
| Dịch vụ cộng đồng | Chưa làm | Chỉ có tài liệu thiết kế |

Về chất lượng kỹ thuật, ba điểm đáng chú ý là: (1) các quy tắc quan trọng được đưa vào đúng tầng cưỡng chế (aspect, máy trạng thái, ràng buộc cơ sở dữ liệu như chỉ mục duy nhất một giai đoạn đang chạy) thay vì chỉ dựa vào giao diện; (2) dữ liệu và sự kiện nhất quán nhờ hộp thư sự kiện (outbox); (3) số liệu báo cáo ổn định nhờ bản chụp và phát lại nhật ký.

**b. Các điểm hạn chế**

Về mô hình công việc, giới hạn cứng ba tầng phân cấp, chỉ ba nhóm trạng thái, một người thực hiện duy nhất và đơn vị đo chỉ là điểm hoặc thời gian khiến một số ngành (xây dựng, sản xuất, kiểm toán, luật) khó dùng; hệ thống chưa tự lập lịch theo đường găng và chưa có giao diện quản lý trường tùy chỉnh dù bảng dữ liệu đã có. Về thời gian thực, thông báo, chi tiết công việc và bình luận đang mở đã cập nhật tức thời, nhưng bảng tiến độ và danh sách công việc chưa tự cập nhật khi người khác thay đổi (đã có kế hoạch riêng ở `docs/services/work_service/realtime/`). Trợ lý AI phụ thuộc dịch vụ mô hình bên ngoài, nên có chi phí theo lượt gọi (đã giới hạn 40 lượt mỗi người mỗi ngày) và chất lượng câu trả lời chưa được đo bằng bộ kiểm thử tự động.

### 4.5.3. So sánh với Jira, Trello, ClickUp

**Bảng 4.15: So sánh với các công cụ quản lý công việc phổ biến**

| Tiêu chí | Jira | Trello | ClickUp | Hệ thống của đồ án |
| :--- | :--- | :--- | :--- | :--- |
| Quy trình và phân quyền chi tiết | Rất mạnh, cấu hình phức tạp | Hạn chế | Linh hoạt | Có quy trình, ma trận quyền theo dự án, cấu hình đơn giản |
| Giai đoạn, Backlog, báo cáo Agile | Đầy đủ | Thiếu (cần tiện ích) | Có | Có: Burndown, Velocity, CFD |
| Xác nhận hoàn thành bởi quản trị viên | Phải tự cấu hình bằng điều kiện bước chuyển | Không có | Có thể qua tự động hóa | Mặc định có, gắn với điểm đóng góp |
| Sổ ghi đóng góp, phạt trễ hạn | Không có sẵn | Không | Hạn chế | Có |
| Dự án mẫu kèm dời ngày | Có (mẫu dự án) | Mẫu bảng | Mẫu | Có, kèm kiểm tra toàn vẹn |
| Thông báo thời gian thực và email | Có | Có | Có | Có, 56 loại, gộp và tắt tiếng |
| Triển khai trên hạ tầng riêng | Phiên bản tự lưu trữ (tính phí) | Không | Không | Có, mã nguồn nằm trong tay người dùng |
| Trợ lý AI | Có (trả phí) | Có | Có | Có (cơ bản), thao tác ghi cần người dùng xác nhận |
| Mức hoàn thiện, hệ sinh thái | Rất cao | Rất cao | Cao | Phiên bản đồ án, chưa có tiện ích mở rộng |

Hệ thống không nhằm thay thế các sản phẩm thương mại mà tập trung vào một số khía cạnh: đơn giản hơn Jira, đủ chặt chẽ về phân quyền và hoàn thành, có đo lường đóng góp và có thể tự vận hành.

### 4.5.4. Hạn chế

Về kiểm thử, độ phủ dòng toàn backend mới đạt 45,8% (Bảng 4.11); `BoardServiceImpl`, lớp báo cáo và các công cụ của AI Service gần như chưa có kiểm thử, chưa có kiểm thử tự động cho frontend và kiểm thử đầu cuối trong CI, nhiều test case hệ thống mới dừng ở kịch bản thủ công và JaCoCo chưa được tích hợp vào Maven và CI. Về phát hiện chu trình, `DependencyCycleDetector` dựng đồ thị từ toàn bộ liên kết cùng loại trong cơ sở dữ liệu nên với dữ liệu lớn cần giới hạn theo dự án. Về dữ liệu, các dịch vụ chia sẻ một PostgreSQL theo lựa chọn đã nêu ở mục 1.2.1; tách hẳn mỗi dịch vụ một cơ sở dữ liệu sẽ giảm ràng buộc nhưng phải xử lý nhất quán phân tán. Về định danh, việc identity-service có thể ghi đè `keycloak_id` khi trùng email gây dữ liệu mồ côi nên cần ràng buộc chặt hơn. Về hạ tầng, cụm Kubernetes chỉ có một nút, chưa bật tự mở rộng và chưa chịu lỗi ở mức máy chủ, còn Mailpit đang là máy chủ thư của bản triển khai thử nên cần đổi sang SMTP thật khi dùng chính thức. Cuối cùng, về phạm vi, dịch vụ cộng đồng chưa được xây dựng và trợ lý AI mới ở mức cơ bản.

## Kết luận chương

Chương 4 đã hoàn thành giai đoạn cuối của đồ án gồm cài đặt, kiểm thử và đánh giá hệ thống. Hệ thống được cài đặt theo kiến trúc nhiều dịch vụ: hạ tầng dựng bằng Docker Compose, các dịch vụ Spring Boot và giao diện React chạy từ môi trường phát triển, và bản chạy thật là cụm Kubernetes (k3s) 18 pod trên một máy chủ AWS EC2, với quy trình CI/CD bằng GitHub Actions tự kiểm thử, đóng gói, triển khai và quay về bản trước khi lỗi.

Về kiểm thử, 23 test case hệ thống được xây dựng cho năm nhóm chức năng, trong đó 14 case có bài kiểm thử đơn vị tương ứng. Cả 632 bài kiểm thử đơn vị của bốn dịch vụ đều đạt trong lượt chạy thực tế. Độ phủ dòng đo bằng JaCoCo là 45,8% toàn backend, nhưng đạt 87% đến 98% ở các thuật toán và quy tắc lõi như phát hiện chu trình, phân cấp, cổng xác nhận hoàn thành, nhân bản dự án và dựng thông báo; các phần còn thiếu kiểm thử được nêu rõ để bổ sung.

Phần minh họa và đánh giá cho thấy hệ thống đáp ứng phần lớn mục tiêu đề ra: phân quyền chặt, quy trình cấu hình được, báo cáo ổn định, đóng góp khách quan, thông báo thời gian thực và trợ lý AI cơ bản. Hệ thống vẫn còn hạn chế về mô hình công việc cho một số ngành, cập nhật thời gian thực trên bảng tiến độ và độ phủ kiểm thử; đây là các hướng phát triển được trình bày trong phần Kết luận.
