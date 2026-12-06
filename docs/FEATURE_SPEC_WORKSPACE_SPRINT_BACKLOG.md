# 📗 ĐẶC TẢ CHỨC NĂNG: WORKSPACE & SPRINT BACKLOG
## DỰ ÁN: DATN-2026 — HỆ THỐNG QUẢN LÝ CÔNG VIỆC

> **Phân hệ:** `workspace-service` (Phần A) và `work-service` (Phần B)
> **Tài liệu liên quan:**
> - [`AUTHORIZATION.md`](./AUTHORIZATION.md) — mô hình phân quyền toàn hệ thống
> - [`services/workspace_service/WORKSPACE_AUTHZ_REVIEW.md`](./services/workspace_service/WORKSPACE_AUTHZ_REVIEW.md) — rà soát phân quyền workspace
> - [`services/work_service/7_WORK_BUSINESS_RULES_SPRINT_BOARD_REPORT.md`](./services/work_service/7_WORK_BUSINESS_RULES_SPRINT_BOARD_REPORT.md) — quy tắc nghiệp vụ Sprint/Board/Báo cáo
> - [`services/work_service/5_WORK_FRONTEND_UI_JIRA_SPEC.md`](./services/work_service/5_WORK_FRONTEND_UI_JIRA_SPEC.md) — đặc tả giao diện
>
> **Mục đích:** Mô tả **chi tiết từng chức năng** của hai phân hệ: tác nhân, điều kiện, luồng chính, luồng rẽ nhánh, quy tắc kiểm tra, API và mã lỗi. Dùng để lập trình, nghiệm thu và viết kịch bản kiểm thử.
>
> **Quy ước:** `UC-WS-xx` = chức năng Workspace · `UC-BL-xx` = chức năng Backlog/Sprint.

---
---

# PHẦN A — CHỨC NĂNG WORKSPACE

## A.1. Mục đích và phạm vi

Workspace là **ranh giới tổ chức cao nhất** của hệ thống. Mọi Nhóm và Dự án đều bắt buộc thuộc về đúng một workspace (`teams.workspace_id`, `projects.workspace_id` đều `NOT NULL`).

Phân hệ này trả lời câu hỏi **quản trị**: tổ chức nào tồn tại, ai là thành viên, mỗi người giữ vai trò gì. Nó **không** quyết định quyền bên trong từng dự án — việc đó thuộc mô hình `PermissionKey` của `work-service`.

**Ngoài phạm vi:** quản trị Nhóm và Dự án, phân quyền trong dự án, nội dung công việc.

## A.2. Thuật ngữ

| Thuật ngữ | Định nghĩa |
| :--- | :--- |
| **Workspace** | Không gian làm việc của một tổ chức. Chứa Nhóm và Dự án. |
| **Slug** | Định danh dạng chữ thường không dấu, **duy nhất toàn hệ thống**, dùng cho URL. |
| **Thành viên (Member)** | Một dòng `workspace_members` nối người dùng với workspace kèm vai trò. |
| **Lời mời (Invitation)** | Bản ghi `workspace_invitations` trạng thái `PENDING`. Chưa phải thành viên. |
| **Thùng rác** | Trạng thái xoá mềm: `workspaces.deleted_at` khác `NULL`. |

## A.3. Tác nhân và vai trò

Vai trò workspace là **thang bậc có thứ tự**, khác hẳn mô hình tập hợp quyền của dự án. Kiểm tra quyền là so sánh bậc qua `WorkspaceRole.atLeast()`.

```
OWNER  >  ADMIN  >  MEMBER  >  GUEST
```

| Chức năng | OWNER | ADMIN | MEMBER | GUEST |
| :--- | :---: | :---: | :---: | :---: |
| Xem workspace và danh sách thành viên | ✅ | ✅ | ✅ | ✅ |
| Tạo Nhóm / Dự án trong workspace | ✅ | ✅ | ✅ | ❌ |
| Sửa thông tin workspace | ✅ | ✅ | ❌ | ❌ |
| Mời thành viên, đổi vai trò, xoá thành viên | ✅ | ✅ | ❌ | ❌ |
| Cấp hoặc thu hồi vai trò **OWNER** | ✅ | ❌ | ❌ | ❌ |
| Xoá workspace vào thùng rác / khôi phục | ✅ | ❌ | ❌ | ❌ |
| Rời workspace | ✅¹ | ✅ | ✅ | ✅ |

¹ OWNER cuối cùng không rời được — xem **BR-WS-01**.

> **Lưu ý về vai trò `ADMIN` cấp hệ thống (realm role của Keycloak):** vai trò này bỏ qua mọi kiểm tra phân quyền *dự án*, nhưng **không** tự động là thành viên workspace.

## A.4. Danh sách chức năng

| Mã | Chức năng | Vai trò tối thiểu |
| :--- | :--- | :--- |
| UC-WS-01 | Tạo workspace | Người dùng đã đăng nhập |
| UC-WS-02 | Xem danh sách workspace của tôi | Người dùng đã đăng nhập |
| UC-WS-03 | Xem chi tiết workspace | Thành viên (GUEST) |
| UC-WS-04 | Cập nhật thông tin workspace | ADMIN |
| UC-WS-05 | Xem danh sách thành viên | Thành viên (GUEST) |
| UC-WS-06 | Mời người dùng vào workspace | ADMIN |
| UC-WS-07 | Xem lời mời đang chờ của workspace | ADMIN |
| UC-WS-08 | Chấp nhận / Từ chối lời mời | Người được mời |
| UC-WS-09 | Huỷ lời mời đã gửi | Người mời hoặc ADMIN |
| UC-WS-10 | Thay đổi vai trò thành viên | ADMIN |
| UC-WS-11 | Xoá thành viên khỏi workspace | ADMIN |
| UC-WS-12 | Rời workspace | Thành viên |
| UC-WS-13 | Xoá workspace (thùng rác) | OWNER |
| UC-WS-14 | Khôi phục workspace | OWNER |

---

## A.5. Mô tả chi tiết

### UC-WS-01 · Tạo workspace

| | |
| :--- | :--- |
| **Tác nhân** | Người dùng đã đăng nhập và đã xác thực email |
| **Điều kiện trước** | Không có. Mọi người dùng đều tạo được workspace riêng. |
| **Điều kiện sau** | Workspace tồn tại; người tạo là `OWNER`; workspace xuất hiện trong danh sách của họ. |
| **API** | `POST /workspace/api/v1/workspaces` |

**Dữ liệu vào**

| Trường | Bắt buộc | Ràng buộc |
| :--- | :---: | :--- |
| `name` | ✅ | Không rỗng, tối đa 255 ký tự |
| `slug` | ❌ | Chữ thường, không dấu; bỏ trống thì hệ thống tự sinh từ `name` |
| `description` | ❌ | Văn bản tự do |
| `avatarUrl` | ❌ | Tối đa 500 ký tự |

**Luồng chính**

1. Người dùng mở hộp thoại *Tạo workspace*, nhập tên.
2. Hệ thống xác định `slug`:
   - Người dùng có nhập → chuẩn hoá về chữ thường, kiểm tra trùng.
   - Bỏ trống → **sinh tự động** từ `name`: bỏ dấu tiếng Việt, thay khoảng trắng bằng `-`, cắt còn tối đa `MAX_SLUG_LENGTH`; nếu trùng thì nối thêm hậu tố.
3. Ghi bản ghi `workspaces`.
4. Ghi bản ghi `workspace_members` cho người tạo với vai trò `OWNER`.
5. Trả về workspace kèm `myRole = OWNER`, `memberCount = 1`, `ownerCount = 1`.

**Luồng rẽ nhánh**

| Mã | Tình huống | Xử lý |
| :--- | :--- | :--- |
| A1 | `slug` người dùng nhập đã tồn tại | `400` — *"Slug đã được sử dụng: …"* |
| A2 | `name` toàn ký tự đặc biệt, slugify ra rỗng | Hệ thống sinh slug dự phòng |

---

### UC-WS-02 · Xem danh sách workspace của tôi

| | |
| :--- | :--- |
| **API** | `GET /workspace/api/v1/workspaces/my` |
| **Trả về** | Danh sách workspace mà người gọi **có dòng `workspace_members`**, kèm `myRole`, `memberCount`, `ownerCount` |

**Quy tắc**

- Workspace đã vào thùng rác (`deleted_at` khác `NULL`) **không** xuất hiện.
- Không có workspace nào → trả danh sách rỗng. Giao diện chuyển sang màn hình *Bạn chưa thuộc workspace nào*, đồng thời hiện các **lời mời workspace đang chờ** để người mới có đường vào.

---

### UC-WS-03 · Xem chi tiết workspace

| | |
| :--- | :--- |
| **API** | `GET /workspace/api/v1/workspaces/{workspaceId}` |
| **Vai trò** | Thành viên bất kỳ |

**Quy tắc quan trọng — BR-WS-04:** người **không** phải thành viên nhận **`404 Not Found`**, không phải `403 Forbidden`. Workspace là ranh giới đa tổ chức (tenant); trả `403` sẽ tiết lộ rằng workspace đó có tồn tại.

---

### UC-WS-04 · Cập nhật thông tin workspace

| | |
| :--- | :--- |
| **API** | `PUT /workspace/api/v1/workspaces/{workspaceId}` |
| **Vai trò** | `ADMIN` trở lên (`@RequireWorkspaceRole(ADMIN)`) |
| **Sửa được** | `name`, `description`, `avatarUrl` |
| **Không sửa được** | `slug` (đã nằm trong URL và liên kết đã chia sẻ) |

---

### UC-WS-05 · Xem danh sách thành viên

| | |
| :--- | :--- |
| **API** | `GET /workspace/api/v1/workspaces/{workspaceId}/members` (phân trang) |
| **Bổ trợ** | `GET …/members/me` — vai trò của chính người gọi, dùng để bật/tắt nút quản trị trên giao diện |

Mỗi dòng trả về gồm: thông tin người dùng (lấy từ `identity-service`), vai trò, thời điểm tham gia, người đã mời.

---

### UC-WS-06 · Mời người dùng vào workspace

| | |
| :--- | :--- |
| **Tác nhân** | `ADMIN` trở lên |
| **API** | `POST /workspace/api/v1/workspaces/{workspaceId}/members` |
| **Điều kiện sau** | Tạo bản ghi `workspace_invitations` trạng thái `PENDING`. **Chưa** tạo `workspace_members`. |

**Luồng chính**

1. Người quản trị nhập email hoặc tên đăng nhập của người cần mời, chọn vai trò.
2. Hệ thống phân giải người dùng qua `identity-service`.
3. Kiểm tra bốn điều kiện (xem bảng rẽ nhánh).
4. Ghi `workspace_invitations` trạng thái `PENDING`.
5. Gửi email lời mời **bất đồng bộ** qua `InvitationMailer` → `notification-service`. Link trỏ tới `{app.frontend-url}/invitations`.
6. Trả về `WorkspaceInvitationResponse`. Người mời thấy lời mời trong danh sách đang chờ.

> **Thiết kế có chủ ý:** mời **không** thêm thẳng người vào workspace. Người được mời phải tự chấp nhận. Email là kênh phụ và **fail-safe** — lỗi gửi mail chỉ ghi log, không làm hỏng lời mời; người được mời vẫn thấy huy hiệu trên thanh bên.

**Luồng rẽ nhánh**

| Mã | Tình huống | Xử lý |
| :--- | :--- | :--- |
| A1 | Người được mời đã là thành viên | `400` — *"Người dùng đã là thành viên của workspace này"* |
| A2 | Đã có lời mời `PENDING` cho người này | `400` — *"Đã có lời mời đang chờ người dùng này trả lời"* |
| A3 | `ADMIN` cố cấp vai trò `OWNER` | `403` — *"Chỉ OWNER mới có thể cấp vai trò OWNER"* |
| A4 | Không tìm thấy người dùng theo email/username | `404` |
| A5 | `notification-service` lỗi | Lời mời **vẫn được tạo**; chỉ ghi log cảnh báo |

---

### UC-WS-07 · Xem lời mời đang chờ của workspace

| | |
| :--- | :--- |
| **API** | `GET /workspace/api/v1/workspaces/{workspaceId}/members/invitations` |
| **Vai trò** | `ADMIN` trở lên |

Chỉ trả lời mời trạng thái `PENDING`, sắp xếp mới nhất trước. Dùng cho khối *Lời mời đang chờ* trên trang Thành viên.

---

### UC-WS-08 · Chấp nhận hoặc Từ chối lời mời

| | |
| :--- | :--- |
| **Tác nhân** | Chính người được mời |
| **API** | `POST /workspace/api/v1/workspace-invitations/{id}/accept` · `…/decline` |
| **Điều kiện trước** | Lời mời tồn tại, trạng thái `PENDING`, và `invitee_user_id` khớp người gọi |

**Luồng chấp nhận**

1. Hệ thống nạp lời mời, xác minh người gọi đúng là người được mời và trạng thái còn `PENDING`.
2. Kiểm tra workspace còn tồn tại.
3. Ghi `workspace_members` với vai trò ghi trong lời mời.
4. Đổi trạng thái lời mời sang `ACCEPTED`.
5. Người dùng thấy workspace trong danh sách và vào được ngay.

**Luồng rẽ nhánh**

| Mã | Tình huống | Xử lý |
| :--- | :--- | :--- |
| A1 | Lời mời đã `ACCEPTED` / `DECLINED` / `CANCELLED` | `400` — không xử lý lại |
| A2 | Workspace đã bị xoá | `400` — *"Workspace không còn tồn tại"* |
| A3 | Người gọi không phải người được mời | `403` |

> **Giao diện:** frontend gộp **ba loại lời mời** (WORKSPACE / TEAM / PROJECT) trong `WorkspaceLayout.fetchInvitations`, hiện chung một huy hiệu trên thanh bên. Route phẳng `/invitations` chuyển hướng vào `/w/:id/invitations`.

---

### UC-WS-09 · Huỷ lời mời đã gửi

| | |
| :--- | :--- |
| **Tác nhân** | Người đã gửi lời mời, hoặc `ADMIN` của workspace |
| **API** | `POST /workspace/api/v1/workspace-invitations/{id}/cancel` |
| **Kết quả** | Trạng thái chuyển `CANCELLED`; lời mời biến mất khỏi danh sách chờ của cả hai phía |
| **Rẽ nhánh** | Không đủ quyền → `403` — *"Bạn không có quyền hủy lời mời này"* |

---

### UC-WS-10 · Thay đổi vai trò thành viên

| | |
| :--- | :--- |
| **Tác nhân** | `ADMIN` trở lên |
| **API** | `PUT /workspace/api/v1/workspaces/{workspaceId}/members/{userId}/role` |

**Quy tắc kiểm tra, theo đúng thứ tự**

1. **Không tự đổi vai trò của chính mình** → `400` *"Bạn không thể tự thay đổi vai trò của chính mình"*. Chặn kịch bản ADMIN tự nâng mình lên OWNER.
2. **Mọi thao tác chạm tới vai trò OWNER chỉ OWNER được làm** — hạ một OWNER xuống, hoặc nâng người khác lên OWNER → `403` nếu người gọi không phải OWNER.
3. **Không làm mất OWNER cuối cùng** (BR-WS-01). Chỉ kiểm tra khi thao tác thực sự làm *mất* một OWNER; đổi `OWNER → OWNER` là thao tác rỗng, luôn cho qua.

---

### UC-WS-11 · Xoá thành viên khỏi workspace

| | |
| :--- | :--- |
| **Tác nhân** | `ADMIN` trở lên |
| **API** | `DELETE /workspace/api/v1/workspaces/{workspaceId}/members/{userId}` |

**Quy tắc**

| Mã | Tình huống | Xử lý |
| :--- | :--- | :--- |
| A1 | Tự xoá chính mình | `400` — *"Bạn không thể tự xóa chính mình (dùng chức năng Rời workspace)"* |
| A2 | `ADMIN` cố xoá một `OWNER` | `403` — *"Chỉ OWNER mới có thể xóa một OWNER khác"* |
| A3 | Người bị xoá là OWNER cuối cùng | `400` — BR-WS-01 |

> **Hệ quả cần biết:** xoá khỏi workspace **không** gỡ người đó khỏi các Nhóm và Dự án bên trong. Các dòng `team_members` và `role_assignments` vẫn còn, nhưng người đó không còn nhìn thấy gì vì mọi truy vấn đều lọc theo workspace (xem A.7).

---

### UC-WS-12 · Rời workspace

| | |
| :--- | :--- |
| **Tác nhân** | Thành viên bất kỳ |
| **API** | `POST /workspace/api/v1/workspaces/{workspaceId}/leave` |
| **Rẽ nhánh** | Là OWNER cuối cùng → `400`, kèm hướng dẫn *"Hãy chuyển quyền sở hữu cho thành viên khác trước."* |

---

### UC-WS-13 · Xoá workspace (đưa vào thùng rác)

| | |
| :--- | :--- |
| **Tác nhân** | `OWNER` |
| **API** | `DELETE /workspace/api/v1/workspaces/{workspaceId}` |
| **Cơ chế** | **Xoá mềm** — chỉ đặt `workspaces.deleted_at = now()`. Không xoá dòng nào. |

**Những gì xảy ra**

- Workspace biến mất khỏi `GET /workspaces/my`.
- `work-service` gọi `getWorkspaceIds()` không còn nhận được id này, nên **toàn bộ Nhóm, Dự án, công việc bên trong trở nên không truy cập được** — kể cả khi có đường dẫn trực tiếp.
- **Danh sách thành viên được giữ nguyên:** các dòng `workspace_members` không bị đụng tới, nên khôi phục là mọi người có lại quyền cũ.

---

### UC-WS-14 · Khôi phục workspace

| | |
| :--- | :--- |
| **Tác nhân** | `OWNER` |
| **API** | `POST /workspace/api/v1/workspaces/{workspaceId}/restore` |
| **Cơ chế** | Đặt `deleted_at = NULL` |
| **Rẽ nhánh** | Workspace chưa bị xoá → `400` *"Workspace này chưa bị xóa"* |

> ⚠️ **Hạn chế đã biết:** hiện **chưa có màn hình thùng rác** và chưa có API liệt kê workspace đã xoá. Sau khi xoá, người dùng không còn đường nào lấy lại `workspaceId` qua giao diện; phải gọi API trực tiếp hoặc tra cơ sở dữ liệu. Cần bổ sung khi hoàn thiện.

---

## A.6. Bất biến và quy tắc nghiệp vụ

| Mã | Quy tắc | Cơ chế đảm bảo |
| :--- | :--- | :--- |
| **BR-WS-01** | Workspace **luôn có ít nhất một OWNER** | `assertNotLastOwner()` gọi trước mọi thao tác làm mất vai trò OWNER |
| **BR-WS-02** | Hai OWNER rời cùng lúc không được làm workspace về 0 OWNER | `lockOwners()` giữ `SELECT … FOR UPDATE` trên các dòng OWNER trong suốt giao dịch, nên lần đếm thứ hai phải chờ lần thứ nhất xong |
| **BR-WS-03** | `slug` duy nhất toàn hệ thống | Ràng buộc `uq_workspaces_slug` ở tầng CSDL |
| **BR-WS-04** | Không tiết lộ sự tồn tại của workspace cho người ngoài | Trả `404` thay vì `403` |
| **BR-WS-05** | Một người chỉ có một dòng thành viên trong một workspace | Ràng buộc `uq_workspace_member (workspace_id, user_id)` |
| **BR-WS-06** | Lỗi gọi `workspace-service` **không** được hiểu là "cho qua" | `WorkspaceAccessChecker` fail-closed: lỗi Feign hoặc hết giờ đều ném `ForbiddenException` |

## A.7. Ai nhìn thấy gì

Ba tầng lồng nhau về **phạm vi**, nhưng tư cách thành viên **không** tự truyền xuống.

| Thực thể | Thấy được khi | Chỉ là thành viên workspace thì sao |
| :--- | :--- | :--- |
| **Workspace** | Có dòng `workspace_members` | — đây là cửa đầu tiên |
| **Nhóm** | Là thành viên hoặc chủ **của chính nhóm đó** | Không thấy |
| **Dự án** | Có `role_assignment` / là trưởng dự án / là người tạo — **VÀ** dự án thuộc workspace của bạn | Không thấy |

Danh sách dự án đi qua **hai bộ lọc nối tiếp** trong `ProjectServiceImpl.getAllProjects()`:

- `withFilters(workspaceIds)` — **trần**: loại bỏ mọi dự án ngoài workspace của người gọi.
- `accessibleBy(userId, …)` — **sàn**: trong số còn lại, chỉ giữ dự án người đó thực sự có phần.

**Hệ quả:** là `OWNER` của workspace cũng **không** tự nhìn thấy mọi dự án bên trong. Ngoại lệ duy nhất là realm role `ADMIN` cấp hệ thống (`includeAll = SecurityUtils.isGlobalAdmin()`).

**Đường duy nhất để quyền chảy xuống là tầng Nhóm:** gắn dự án vào một nhóm thì toàn bộ thành viên nhóm được cấp vai trò dự án tự động — `LEADER → ADMINISTRATOR`, `VIEWER → VIEWER`, còn lại `MEMBER`. Chạy cả lúc tạo dự án và lúc đổi nhóm (`syncTeamMembersToProject`).

## A.8. Mô hình dữ liệu

| Bảng | Khoá người dùng | Cột chính |
| :--- | :--- | :--- |
| `workspaces` | `created_by` = `users.id` | `id`, `name`, `slug`, `description`, `avatar_url`, `deleted_at` |
| `workspace_members` | `user_id` = **`users.id`** | `workspace_id`, `user_id`, `role`, `invited_by`, `joined_at` |
| `workspace_invitations` | `invitee_user_id` = `users.id` | `workspace_id`, `role`, `status`, `created_at` |

> ⚠️ **Bẫy lớn nhất của hệ thống.** `workspace_members.user_id` dùng **`users.id`** của `identity-service`, còn **mọi bảng của `work-service`** (`team_members`, `role_assignments`, `work_items.assignee_id`…) dùng **Keycloak `sub`**. Hai giá trị này khác nhau. Khi nhận id từ `identity-service` phải quy đổi qua `canonicalUserId()` trước khi ghi vào `work-service`. Debug quyền hoặc membership không khớp thì kiểm tra điểm này trước tiên.

`workspace-service` chạy Flyway riêng (`flyway_workspace_schema_history`), hiện có V1–V4, `ddl-auto: validate`. Thêm migration mới dùng V5 trở đi.

---
---

# PHẦN B — CHỨC NĂNG SPRINT BACKLOG

## B.1. Mục đích và phạm vi

Backlog là **màn hình lập kế hoạch** của dự án Scrum. Nó là nơi duy nhất người dùng:

- xếp thứ tự ưu tiên toàn bộ công việc,
- phân bổ công việc vào các Sprint,
- chạy vòng đời Sprint: tạo → bắt đầu → đóng.

Dự án **Kanban không có màn hình này** — công việc chảy thẳng lên Bảng.

**Ngoài phạm vi:** kéo thả trên Bảng, máy trạng thái workflow, báo cáo Agile, chi tiết công việc.

## B.2. Thuật ngữ

| Thuật ngữ | Định nghĩa |
| :--- | :--- |
| **Backlog** | Tập công việc của dự án **chưa** thuộc Sprint nào (`sprint_id IS NULL`). |
| **Sprint** | Chu kỳ làm việc có thời hạn. Vòng đời `FUTURE → ACTIVE → CLOSED`, **một chiều, không quay lui**. |
| **Nhóm (Group)** | Một khối gập được trên màn hình: mỗi Sprint là một nhóm, Backlog là nhóm cuối. |
| **Story Points** | Điểm ước lượng độ phức tạp. Chỉ tính ở cấp Story/Task/Bug — **Sub-task không mang điểm riêng**. |
| **Rank** | Khoá sắp xếp dạng chuỗi (LexoRank, `0|i00000:`) quyết định thứ tự hiển thị. |
| **Snapshot** | Bản đóng băng số liệu Sprint tại thời điểm đóng. |

## B.3. Tác nhân và vai trò

| Chức năng | Project Administrator | Member | Viewer |
| :--- | :---: | :---: | :---: |
| Xem Backlog | ✅ | ✅ | ✅ |
| Tạo và sửa công việc | ✅ | ✅ | ❌ |
| Kéo thả sắp thứ tự, chuyển việc giữa các nhóm | ✅ | ✅ | ❌ |
| Tạo / sửa / xoá Sprint | ✅ | ❌ | ❌ |
| Bắt đầu / Đóng Sprint | ✅ | ❌ | ❌ |

Quyền được chốt bởi `@RequireProjectPermission`: `PROJECT_VIEW` để xem, `ISSUE_CREATE` / `ISSUE_EDIT` cho công việc, `SPRINT_MANAGE` cho vòng đời Sprint.

## B.4. Cấu trúc màn hình

```
┌───────────────────────────────────────────────────────────┐
│  Thanh công cụ: tìm kiếm · người nhận · Epic · loại việc   │
├───────────────────────────────────────────────────────────┤
│ ▾ Sprint 3 — Thanh toán   [ĐANG CHẠY]  12/08 → 26/08      │
│      7 việc · 44 điểm   (18 chưa làm · 13 đang làm · 13 xong) │
│      ├ SHOP-13  Trang nhập địa chỉ giao hàng     5  [Xong]  │
│      └ SHOP-14  Tích hợp cổng thanh toán        13  [Đang]  │
│                                            [Đóng Sprint]   │
├───────────────────────────────────────────────────────────┤
│ ▾ Sprint 4 — Tìm kiếm   [DỰ KIẾN]      27/08 → 10/09      │
│      4 việc · 18 điểm                     [Bắt đầu Sprint] │
├───────────────────────────────────────────────────────────┤
│ ▾ Backlog                              6 việc · 52 điểm    │
│      └ + Tạo công việc                                     │
└───────────────────────────────────────────────────────────┘
```

Toàn bộ màn hình nạp bằng **một lời gọi API duy nhất**, trả về `BacklogResponse`.

## B.5. Danh sách chức năng

| Mã | Chức năng | Quyền |
| :--- | :--- | :--- |
| UC-BL-01 | Xem Backlog và các Sprint | `PROJECT_VIEW` |
| UC-BL-02 | Lọc và tìm kiếm | `PROJECT_VIEW` |
| UC-BL-03 | Tạo công việc nhanh ngay trong nhóm | `ISSUE_CREATE` |
| UC-BL-04 | Sắp thứ tự ưu tiên bằng kéo thả | `ISSUE_EDIT` |
| UC-BL-05 | Chuyển công việc vào / ra Sprint | `SPRINT_MANAGE` |
| UC-BL-06 | Tạo Sprint | `SPRINT_MANAGE` |
| UC-BL-07 | Sửa thông tin Sprint | `SPRINT_MANAGE` |
| UC-BL-08 | Bắt đầu Sprint | `SPRINT_MANAGE` |
| UC-BL-09 | Đóng Sprint | `SPRINT_MANAGE` |
| UC-BL-10 | Xoá Sprint | `SPRINT_MANAGE` |

---

## B.6. Mô tả chi tiết

### UC-BL-01 · Xem Backlog và các Sprint

| | |
| :--- | :--- |
| **API** | `GET /work/api/v1/work/projects/{projectId}/backlog` |
| **Trả về** | `BacklogResponse` — toàn bộ màn hình trong một lần gọi |

**Cấu trúc trả về**

| Trường | Ý nghĩa |
| :--- | :--- |
| `projectKey` | Tiền tố mã công việc, ví dụ `SHOP` |
| `activeSprint` | Sprint đang chạy, hoặc `null` |
| `sprints[]` | Mỗi Sprint là một `BacklogGroupResponse` |
| `backlog` | Nhóm Backlog, cùng kiểu `BacklogGroupResponse` |
| `epics[]` | Danh sách Epic để đổ vào bộ lọc — **suy ra từ chính các thẻ đã nạp, không tốn thêm truy vấn** |
| `statuses[]` | Trạng thái của dự án (từ V3, trạng thái thuộc về từng dự án) |
| `totalBacklogItems` | Số việc trong Backlog sau khi lọc |

Mỗi nhóm mang sẵn số liệu tổng hợp để giao diện không phải tự tính: `itemCount`, `totalStoryPoints`, và tách theo ba nhóm trạng thái (`todo` / `inProgress` / `done`), kèm hai cờ điều khiển nút bấm `canStart`, `canComplete`.

**Quy tắc hiển thị**

| Mã | Quy tắc | Lý do |
| :--- | :--- | :--- |
| BR-BL-01 | Chỉ hiện Sprint `ACTIVE` và `FUTURE` | Sprint đã đóng thuộc màn hình Báo cáo, không phải màn hình lập kế hoạch |
| BR-BL-02 | Thứ tự nhóm: Sprint đang chạy → các Sprint dự kiến theo ngày bắt đầu → Backlog | Việc cần làm ngay nằm trên cùng |
| BR-BL-03 | **Sub-task không đứng thành hàng riêng** | Chúng cuộn theo công việc cha; hiện riêng sẽ làm nhiễu việc ước lượng |
| BR-BL-04 | Trong mỗi nhóm, sắp theo `rank` tăng dần | Thứ tự do người dùng kéo thả quyết định |

**Hiệu năng:** toàn bộ công việc được nạp bằng **hai truy vấn** (một cho các Sprint, một cho Backlog) rồi ánh xạ qua **một `CardMappingContext` dùng chung**, tránh truy vấn lặp theo từng dòng.

---

### UC-BL-02 · Lọc và tìm kiếm

Bộ lọc truyền qua query string, áp dụng cho **mọi nhóm cùng lúc**.

| Tham số | Kiểu | Ý nghĩa |
| :--- | :--- | :--- |
| `assigneeId` | UUID | Lọc theo người nhận việc |
| `epicId` | UUID | Lọc theo Epic |
| `typeIds` | Danh sách UUID | Lọc theo loại công việc |
| `q` | Chuỗi | Tìm trong **mã** và **tiêu đề**, không phân biệt hoa thường |

Các điều kiện kết hợp theo phép **AND**. Số liệu tổng hợp của mỗi nhóm tính **trên tập đã lọc**, nên tổng điểm thay đổi theo bộ lọc — đây là hành vi đúng, giúp trả lời câu hỏi *"riêng phần của người này còn bao nhiêu điểm?"*.

---

### UC-BL-03 · Tạo công việc nhanh ngay trong nhóm

| | |
| :--- | :--- |
| **API** | `POST /work/api/v1/work/projects/{projectId}/items` |
| **Giao diện** | Hàng *+ Tạo công việc* ở cuối mỗi nhóm (`InlineCreateIssueRow`) |

**Luồng chính**

1. Người dùng bấm *+ Tạo công việc* ở nhóm đích, gõ tiêu đề, nhấn `Enter`.
2. Hệ thống gửi kèm `sprintId` của nhóm đó (`null` nếu tạo ở Backlog).
3. Máy chủ sinh mã (`SHOP-29`) bằng sequence PostgreSQL, gán trạng thái khởi đầu và `rank` cuối danh sách.
4. Hàng mới xuất hiện ngay; ô nhập **giữ nguyên tiêu điểm** để nhập liên tiếp.

**Quy tắc**

- Tiêu đề bắt buộc, tối đa 500 ký tự.
- Loại công việc mặc định là `Task`; đổi được sau trong màn hình chi tiết.
- Sinh mã dùng `nextval` trên sequence riêng mỗi dự án (`work_item_seq_<mã dự án>`) nên **không bao giờ trùng**, kể cả khi nhiều người tạo cùng lúc.

---

### UC-BL-04 · Sắp thứ tự ưu tiên bằng kéo thả

| | |
| :--- | :--- |
| **API** | `PATCH /work/api/v1/work/items/{id}/rank` với thân `{ "rank": "<giá trị mới>" }` |

**Cơ chế LexoRank.** Thứ tự không lưu bằng số 1, 2, 3 — mà bằng một **chuỗi** so sánh được theo thứ tự từ điển (`0|i00000:`). Chèn một thẻ vào giữa hai thẻ khác chỉ cần tính chuỗi nằm giữa hai chuỗi cũ và **sửa đúng một dòng dữ liệu**, thay vì đánh số lại cả danh sách.

Đây là lý do backlog vài nghìn dòng vẫn kéo thả mượt, và hai người kéo hai thẻ khác nhau cùng lúc không ghi đè lên nhau.

---

### UC-BL-05 · Chuyển công việc vào / ra Sprint

| | |
| :--- | :--- |
| **API** | `POST /work/api/v1/work/sprints/{sprintId}/items` — thêm vào Sprint |
| | `POST /work/api/v1/work/sprints/{sprintId}/items/remove` — trả về Backlog |

> **Vì sao `POST .../items/remove` chứ không phải `DELETE` kèm thân yêu cầu:** một số gateway loại bỏ phần thân của yêu cầu `DELETE`, khiến danh sách id không tới nơi. Hệ thống vẫn giữ `DELETE /sprints/{id}/items` cho tương thích ngược.

**Quy tắc**

| Mã | Quy tắc | Hệ quả |
| :--- | :--- | :--- |
| BR-BL-05 | Thêm việc vào Sprint **đang chạy** sẽ ghi một dòng `SPRINT_SCOPE` vào lịch sử thay đổi | Đây chính là dữ liệu dựng nên đường **"thay đổi phạm vi"** trên Burndown |
| BR-BL-06 | Không thêm việc vào Sprint đã `CLOSED` | `400` |
| BR-BL-07 | Sub-task đi theo công việc cha | Không chuyển Sprint độc lập |

---

### UC-BL-06 · Tạo Sprint

| | |
| :--- | :--- |
| **API** | `POST /work/api/v1/work/projects/{projectId}/sprints` |
| **Trạng thái khởi tạo** | `FUTURE` |

| Trường | Bắt buộc | Ràng buộc |
| :--- | :---: | :--- |
| `name` | ✅ | Tối đa 255 ký tự |
| `goal` | ❌ | Mục tiêu Sprint, văn bản tự do |
| `startDate` | ❌ | Có thể để trống rồi điền khi bắt đầu |
| `endDate` | ❌ | Như trên — nhưng **bắt buộc** phải có lúc bắt đầu |

Dự án tạo được **bao nhiêu Sprint `FUTURE` cũng được**; giới hạn chỉ áp cho trạng thái `ACTIVE`.

---

### UC-BL-07 · Sửa thông tin Sprint

| | |
| :--- | :--- |
| **API** | `PUT /work/api/v1/work/sprints/{sprintId}` |
| **Rẽ nhánh** | Sprint đã `CLOSED` → `400` *"Không thể chỉnh sửa một Sprint đã đóng"* |

Sprint đã đóng bị khoá hoàn toàn: số liệu lịch sử phải bất biến thì báo cáo mới tin được.

---

### UC-BL-08 · Bắt đầu Sprint

| | |
| :--- | :--- |
| **API** | `POST /work/api/v1/work/sprints/{sprintId}/start` |
| **Chuyển trạng thái** | `FUTURE → ACTIVE` |

**Dữ liệu vào:** `startDate`, `endDate`, `goal`, `allowEmpty`. Bỏ trống ngày thì lấy ngày đã khai khi tạo Sprint; vẫn trống thì `startDate` mặc định là thời điểm hiện tại.

**Sáu điều kiện kiểm tra, theo đúng thứ tự**

| # | Điều kiện | Thông báo khi vi phạm |
| :--- | :--- | :--- |
| 1 | Sprint phải đang ở `FUTURE` | *"Chỉ có thể bắt đầu Sprint đang ở trạng thái Dự kiến"* |
| 2 | Dự án chưa bị lưu trữ | *"Dự án đã bị lưu trữ"* |
| 3 | Dự án **chưa có Sprint nào `ACTIVE`** | `409` *"Dự án đã có Sprint đang chạy: '…'. Hãy đóng Sprint đó trước."* |
| 4 | **Phải có ngày kết thúc** | *"Ngày kết thúc Sprint là bắt buộc để theo dõi tiến độ Burndown"* |
| 5 | Ngày kết thúc sau ngày bắt đầu | *"Ngày kết thúc phải sau ngày bắt đầu"* |
| 6 | Sprint không dài quá **8 tuần** | *"Sprint không nên kéo dài quá 8 tuần"* |
| 7 | Sprint **không rỗng**, trừ khi `allowEmpty = true` | *"Không thể bắt đầu một Sprint rỗng. Hãy kéo công việc vào Sprint trước."* |

> **BR-BL-08 — Một dự án, một Sprint đang chạy.** Ràng buộc này được giữ ở **hai tầng**: kiểm tra nghiệp vụ ở điều kiện 3, cộng thêm **chỉ mục duy nhất có điều kiện** `uq_sprints_one_active_per_project ON sprints(project_id) WHERE state = 'ACTIVE'` (migration V5). Tầng thứ hai chặn tình huống hai người bấm *Bắt đầu* cùng lúc — thứ mà kiểm tra ở tầng ứng dụng không bắt được.

> **Vì sao giới hạn 8 tuần:** đây là ngưỡng thực hành Scrum. Sprint dài hơn thì vòng phản hồi mất tác dụng và Burndown không còn ý nghĩa điều hướng.

---

### UC-BL-09 · Đóng Sprint

| | |
| :--- | :--- |
| **API** | `POST /work/api/v1/work/sprints/{sprintId}/close` (bí danh: `/complete`) |
| **Chuyển trạng thái** | `ACTIVE → CLOSED`, **không quay lui được** |
| **Dữ liệu vào** | `targetSprintIdForIncomplete` — nơi chuyển việc chưa xong; bỏ trống thì trả về Backlog |

**Luồng chính**

1. Người quản trị bấm *Đóng Sprint*. Hộp thoại (`CompleteSprintModal`) hiện số việc đã xong / chưa xong và hỏi nơi chuyển phần còn lại.
2. Hệ thống xác minh Sprint đang `ACTIVE` và Sprint đích hợp lệ.
3. **Việc đã hoàn thành giữ nguyên `sprint_id` cũ** — để lịch sử và Velocity về sau vẫn đúng.
4. **Việc chưa hoàn thành** được chuyển sang Sprint đích hoặc trả về Backlog; Sub-task đi theo công việc cha.
5. Hệ thống **chụp một snapshot** (`sprint_report_snapshots`) đóng băng số liệu tại thời điểm đóng.
6. Ghi sự kiện vào hộp thư đi (`outbox_events`) và ghi lịch sử thay đổi hai loại: `SPRINT` (tên, để hiển thị) và `SPRINT_SCOPE` (UUID, để báo cáo dùng).
7. Đặt `state = CLOSED`, `completed_date = now()`.
8. Trả về `SprintCompletionResponse`: số việc và số điểm đã xong / chưa xong, Sprint đích, số Sub-task bị kéo theo, id snapshot.

**Luồng rẽ nhánh**

| Mã | Tình huống | Xử lý |
| :--- | :--- | :--- |
| A1 | Sprint không ở trạng thái `ACTIVE` | `400` — *"Chỉ Sprint đang chạy mới có thể đóng (hiện tại: …)"* |
| A2 | Sprint đích không thuộc dự án này | `400` |
| A3 | Sprint đích trùng chính Sprint đang đóng | `400` |
| A4 | Sprint đích đã `CLOSED` | `400` — *"Không thể chuyển công việc sang một Sprint đã đóng"* |

> **Vì sao cần snapshot.** Velocity và Burndown của một Sprint đã đóng phải **không đổi theo thời gian**. Nếu tính lại từ dữ liệu hiện tại, một công việc bị sửa điểm hay đổi trạng thái sau khi Sprint đóng sẽ làm sai lệch số liệu lịch sử. Khi không có snapshot, hệ thống vẫn chạy được: Velocity tính sống từ các công việc còn lại, Burndown tái dựng từ lịch sử thay đổi.

---

### UC-BL-10 · Xoá Sprint

| | |
| :--- | :--- |
| **API** | `DELETE /work/api/v1/work/sprints/{sprintId}` |
| **Quy tắc** | Công việc trong Sprint bị xoá **được trả về Backlog**, không bị xoá theo |

## B.7. Tổng hợp quy tắc nghiệp vụ

| Mã | Quy tắc |
| :--- | :--- |
| **BR-BL-01** | Backlog chỉ hiện Sprint `ACTIVE` và `FUTURE` |
| **BR-BL-03** | Sub-task không đứng thành hàng riêng trên Backlog |
| **BR-BL-05** | Thêm việc vào Sprint đang chạy sinh bản ghi `SPRINT_SCOPE` |
| **BR-BL-08** | Mỗi dự án tối đa **một** Sprint `ACTIVE`, chốt ở cả tầng nghiệp vụ lẫn chỉ mục CSDL |
| **BR-BL-09** | Vòng đời Sprint là **một chiều**: `FUTURE → ACTIVE → CLOSED` |
| **BR-BL-10** | Sprint đã đóng **bất biến** — không sửa, không thêm việc |
| **BR-BL-11** | Đóng Sprint **không** gỡ `sprint_id` của việc đã hoàn thành |
| **BR-BL-12** | Sprint phải có ngày kết thúc mới bắt đầu được (ràng buộc của Burndown) |
| **BR-BL-13** | Thứ tự ưu tiên lưu bằng LexoRank, chèn giữa chỉ sửa một dòng |

## B.8. Mã lỗi quy ước

| Mã HTTP | Khi nào dùng | Ví dụ |
| :--- | :--- | :--- |
| `400` | Vi phạm quy tắc nghiệp vụ | Bắt đầu Sprint rỗng; đóng Sprint chưa chạy |
| `403` | Thiếu quyền trong dự án | Member bấm *Bắt đầu Sprint* |
| `404` | Không tìm thấy, hoặc **không được phép biết là có tồn tại** | Sprint sai id; workspace của người khác |
| `409` | Xung đột trạng thái | Dự án đã có Sprint đang chạy |

---
---

# PHẦN C — MỐI LIÊN HỆ GIỮA HAI PHÂN HỆ

```
Workspace ──┬── Nhóm ──── Dự án ──┬── Sprint ──── Công việc
            │                      │
            │                      └── Bảng (Board)
            └── Dự án (không gắn nhóm)
```

| Quan hệ | Chi tiết |
| :--- | :--- |
| Workspace → Dự án | `projects.workspace_id` `NOT NULL`, **gán một lần lúc tạo, không chuyển được** |
| Workspace → quyền xem | Mọi truy vấn danh sách của `work-service` đều bị giới hạn bởi `getWorkspaceIds()` |
| Nhóm → Dự án | Gắn dự án vào nhóm cấp vai trò dự án hàng loạt cho thành viên nhóm |
| Ai tạo được dự án | Chỉ **trưởng nhóm** (owner/LEADER) hoặc Global `ADMIN`. Dự án không gắn nhóm thì chỉ `ADMIN` tạo được |
| Xoá workspace | Xoá mềm; Sprint và công việc bên trong trở nên không truy cập được nhưng **không mất dữ liệu** |

**Vì sao không chuyển được dự án sang workspace khác.** Đây là chủ ý thiết kế, không phải thiếu sót:

1. Chuyển workspace là **thay toàn bộ tập người được phép xem** — toàn bộ công việc, bình luận và tệp đính kèm lập tức hiện ra trước một nhóm người khác. Thao tác này không hoàn tác được theo nghĩa thực tế.
2. Dự án còn móc vào `teams.id` thuộc workspace cũ, và `role_assignments` trỏ tới những người có thể không thuộc workspace mới. Chuyển nửa vời sẽ sinh dữ liệu mồ côi.

**Cách xử lý khi tạo nhầm workspace:** xoá và tạo lại ở đúng chỗ. Lưu ý `projects.key` là **duy nhất toàn hệ thống** và xoá mềm **không giải phóng mã**, nên muốn dùng lại đúng mã cũ thì cần xoá cứng dự án cũ.

**Nếu muốn bổ sung tính năng chuyển về sau**, cần làm trong một giao dịch duy nhất và chỉ cho phép người giữ vai trò quản trị ở **cả hai** workspace: đổi `workspace_id`; gỡ hoặc chuyển `team_id` kèm theo; rà `role_assignments` và báo rõ ai bị gỡ quyền; kiểm tra trùng mã dự án ở bên đích; ghi nhật ký kiểm toán. Bước rà quyền là phần tốn công nhất, và cũng là lý do tính năng này chưa có.
