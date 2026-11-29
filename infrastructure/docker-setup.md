# Hướng dẫn Khởi chạy Môi trường Hạ tầng (Infrastructure) & Dọn dẹp Docker

Thư mục này chứa cấu hình Docker cho toàn bộ hạ tầng (Databases, Keycloak, Redis, Kafka, pgAdmin) và ứng dụng:

- **[`docker-compose.infra.yml`](file:///d:/DATN-2026/infrastructure/docker-compose.infra.yml)**: Chứa các service hạ tầng gồm PostgreSQL (cho App `datn_main_db` & Keycloak), Keycloak Server 24, pgAdmin 4, Redis 7, Apache Kafka 3.8.
- **[`docker-compose.app.yml`](file:///d:/DATN-2026/infrastructure/docker-compose.app.yml)**: Đóng gói toàn bộ backend và frontend nếu muốn chạy containerized.

---

## 🧹 I. Hướng dẫn Xóa sạch Docker (Container, Image, Volume, Network)

Khi muốn reset toàn bộ môi trường về trạng thái trắng (sạch hoàn toàn dữ liệu cũ):

### Cách 1: Xóa nhanh theo file `docker-compose.infra.yml` (Khuyên dùng)
Dừng toàn bộ container, xóa mạng, xóa sạch các volume chứa data cũ và gỡ images:
```powershell
cd d:\DATN-2026\infrastructure
docker compose -f docker-compose.infra.yml down -v --rmi all
```

> **Giải thích tham số:**
> - `down`: Dừng và gỡ bỏ containers, networks.
> - `-v` (`--volumes`): **Xóa sạch toàn bộ data volumes** (Xóa sạch DB cũ của PostgreSQL, Keycloak, Redis, Kafka).
> - `--rmi all`: Xóa toàn bộ images đã pull/build của compose này.

---

### Cách 2: Dọn sạch triệt để toàn bộ Docker trên máy (Xóa tất cả)

Nếu muốn xóa triệt để mọi thứ đang tồn đọng trong Docker daemon:

#### 1. Dừng và xóa toàn bộ Containers đang có:
```powershell
# Dừng tất cả container đang chạy
docker stop $(docker ps -aq)

# Xóa tất cả container
docker rm -f $(docker ps -aq)
```

#### 2. Xóa toàn bộ Volumes (Dữ liệu database lưu trữ cục bộ):
```powershell
# Xóa tất cả các volume không còn container nào dùng
docker volume prune -f

# Hoặc xóa đích danh các volume của dự án:
docker volume rm keycloak_data app_db_data redis_data kafka_data
```

#### 3. Xóa toàn bộ Images (Ảnh docker đã tải về):
```powershell
# Xóa toàn bộ images không dùng:
docker image prune -a -f

# Hoặc ép xóa toàn bộ image hiện có:
docker rmi -f $(docker images -q)
```

#### 4. Lệnh dọn dẹp "1 chạm" toàn diện:
```powershell
docker system prune -a --volumes -f
```

---

## 🚀 II. Hướng dẫn Cài đặt & Khởi chạy Môi trường Hạ tầng (Docker Infra)

### Bước 1: Khởi động các Service Hạ tầng
Mở PowerShell tại thư mục `infrastructure`:
```powershell
cd d:\DATN-2026\infrastructure
docker compose -f docker-compose.infra.yml up -d
```

### Bước 2: Kiểm tra trạng thái các Container
Chờ khoảng 20-30 giây để PostgreSQL và Keycloak khởi động hoàn tất (chuyển sang trạng thái `healthy`):
```powershell
docker compose -f docker-compose.infra.yml ps
```

Các dịch vụ sẽ mở tại các cổng:
- **Keycloak Server**: [http://localhost:8088](http://localhost:8088) (Tài khoản: `admin` / `admin`)
- **PostgreSQL App DB (`datn_main_db`)**: `localhost:5433` (Tài khoản: `postgres` / `123456`)
- **pgAdmin 4**: [http://localhost:5050](http://localhost:5050) (Tài khoản: `admin@admin.com` / `admin`)
- **Redis**: `localhost:6380`
- **Apache Kafka**: `localhost:9092`
- **MinIO S3 Storage**: `localhost:9000` (API) & [http://localhost:9001](http://localhost:9001) (Console UI - User: `minioadmin` / `minioadminpassword`)
- **Mailpit (SMTP dev)**: SMTP `localhost:1025`, xem mail tại [http://localhost:8025](http://localhost:8025). notification-service (:9994, chỉ bind 127.0.0.1) gửi mail qua đây.

---

### Bước 3: Realm Keycloak (tự động import)

Compose đã mount [`realm-export_08082026.json`](keycloak/realm-export_08082026.json) và chạy Keycloak với `--import-realm`, nên **lần chạy đầu trên volume trống** realm `datn-realm` (client `datn-backend`, roles, Google Provider) được nạp tự động, không cần import tay.

- Kiểm tra: http://localhost:8088 → đăng nhập `admin` / `admin` → realm `datn-realm` phải có sẵn.
- Realm đã tồn tại thì Keycloak bỏ qua, không ghi đè. Muốn nạp lại từ đầu phải xóa volume `keycloak_data` (mục I).
- Import tay (dự phòng): xem [`keycloak-setup.md`](keycloak-setup.md).

---

## 💻 III. Khởi chạy Ứng dụng (Chạy trực tiếp trên máy qua Maven & NPM)

Bạn có thể chọn **1 trong 3 cách** dưới đây để khởi chạy các dịch vụ:

---

### ⚡ Cách 1: Khởi chạy "1 Chạm" bằng Script (Khuyên dùng - Nhanh nhất)

Tại thư mục gốc `d:\DATN-2026\`:

- **Khởi chạy toàn bộ 6 Backend Services cùng lúc (gateway, identity, workspace, work, notification, ai):**
  ```powershell
  .\start-dev.ps1
  ```
  *(Tự động mở các cửa sổ PowerShell riêng biệt cho từng service. Bạn cũng có thể double click vào file `start-dev.bat`)*.

- **Khởi chạy cả Backend lẫn Frontend:**
  ```powershell
  .\start-dev.ps1 -WithFrontend
  ```

- **Dừng / Tắt toàn bộ các Service cùng lúc:**
  ```powershell
  .\stop-dev.ps1
  ```
  *(Hoặc double click file `stop-dev.bat` để giải phóng các cổng 8081, 8082, 8083, 8087, 9994, 8084, 5173)*.

---

### 🛠️ Cách 2: Khởi chạy bằng IntelliJ IDEA (Compound Run Configuration)

Dành cho bạn nào thích dùng giao diện của IntelliJ IDEA để debug và xem log từng service riêng biệt:

1. Trên thanh menu của IntelliJ: Vào **Run** ➔ **Edit Configurations...**
2. Bấm nút dấu **`+`** (Add New Configuration) ở góc trên bên trái ➔ Chọn **Compound**.
3. Đặt tên: `All Backend Services`.
4. Tại phần danh sách cấu hình con bên dưới, bấm nút **`+`** và thêm lần lượt 5 Spring Boot Applications:
   - `ApiGatewayApplication` (Module `api-gateway`, cổng 8081)
   - `IdentityServiceApplication` (Module `identity-service`, cổng 8082)
   - `WorkServiceApplication` (Module `work-service`, cổng 8083)
   - `WorkspaceServiceApplication` (Module `workspace-service`, cổng 8087)
   - `NotificationServiceApplication` (Module `notification-service`, cổng 9994)
5. Bấm **Apply** ➔ **OK**.
6. Lúc này trên thanh công cụ của IntelliJ, chỉ cần chọn cấu hình `All Backend Services` và bấm nút **▶️ Run** (hoặc **Debug**). Toàn bộ 5 services sẽ khởi động trong tab **Services / Run Dashboard** của IntelliJ.

---

### 🖥️ Cách 3: Khởi chạy thủ công từng Terminal riêng biệt

Nếu muốn bật riêng từng service để tiện theo dõi log:

#### 1. Khởi chạy Backend Services:
Mở 5 terminal riêng biệt tại thư mục `backend/`:

- **Terminal 1 - API Gateway (Cổng 8081)**:
  ```powershell
  cd d:\DATN-2026\backend
  ./mvnw spring-boot:run -pl api-gateway
  ```

- **Terminal 2 - Identity Service (Cổng 8082)**:
  ```powershell
  cd d:\DATN-2026\backend
  ./mvnw spring-boot:run -pl identity-service
  ```

- **Terminal 3 - Work Service (Cổng 8083)**:
  ```powershell
  cd d:\DATN-2026\backend
  ./mvnw spring-boot:run -pl work-service
  ```

- **Terminal 4 - Workspace Service (Cổng 8087)**:
  ```powershell
  cd d:\DATN-2026\backend
  ./mvnw spring-boot:run -pl workspace-service
  ```

- **Terminal 5 - Notification Service (Cổng 9994)**:
  ```powershell
  cd d:\DATN-2026\backend
  ./mvnw spring-boot:run -pl notification-service
  ```
  *(Dịch vụ gửi email xác thực tài khoản, đặt lại mật khẩu, lời mời thành viên. Mặc định gửi vào Mailpit xem tại [http://localhost:8025](http://localhost:8025))*.

#### 2. Khởi chạy Frontend:
Mở terminal tại thư mục `frontend/`:
```powershell
cd d:\DATN-2026\frontend
npm install
npm run dev
```
Truy cập ứng dụng: **[http://localhost:5173](http://localhost:5173)**

---

## ⚠️ IV. Lưu ý khi cài từ đầu / đổi nhánh

- **Schema tự tạo:** không cần chạy SQL tay. Flyway chạy khi service khởi động (work 16 migration, workspace 6, notification 2, ai 2); identity tự tạo bảng bằng `ddl-auto: update`.
- **Thứ tự khởi động:** `start-dev.ps1` bật workspace-service trước và chờ cổng 8087 rồi mới bật work-service, vì bảng `workspaces` thuộc workspace-service. Chạy tay thì làm đúng thứ tự: identity → workspace → work → notification → ai → gateway.
- **Lỗi `NoClassDefFoundError` lúc khởi động service** (ví dụ `BoardColumnSync$Layout`): `target/` còn file `.class` mồ côi từ nhánh khác. Chạy `.\mvnw.cmd clean -pl <module>` trong `backend/` rồi chạy lại.
- **Đổi nhánh mà DB cũ còn migration của nhánh kia** (`flyway_*_schema_history` có version mà code hiện tại không có): xóa volume `app_db_data` để tạo lại DB sạch.
