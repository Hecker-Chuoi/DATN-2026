# Bộ dữ liệu demo "Ứng dụng nhắn tin nội bộ" (CHAT)

Dùng để trình diễn **Quản lý nguy cơ chậm tiến độ** (tab *Báo cáo → Quản lý nguy cơ*), báo cáo đóng góp, vận tốc
và lịch sử công việc (mở lại, giao lại, báo lỗi).

Script: [`scripts/seed-demo-nhan-tin.sql`](../../../../scripts/seed-demo-nhan-tin.sql)

## 1. Tổng quan

| | |
|---|---|
| Workspace | **Demo · Nhắn tin nội bộ** (slug `demo-nhan-tin-noi-bo`) |
| Dự án | **CHAT – Phát triển ứng dụng nhắn tin nội bộ** (dự án chính), cùng 4 dự án nhân bản NCO2, WEB2, WBH2, RMC2 (mục 6) |
| Bối cảnh | Nhóm 10 người làm ứng dụng nhắn tin cho công ty, gồm bản web và di động: nhắn tin 1-1 và nhóm, kênh phòng ban, tệp đính kèm, thông báo đẩy, tìm kiếm, cuộc gọi thoại |
| Kiểu dự án | Scrum, tiến độ tính theo story point |
| Thời gian | 03/08/2026 → 31/01/2027 |
| Quy mô | 183 việc cấp 0 (145 đã xong), trong đó có 11 lỗi (Bug); thêm 8 hạng mục lớn (Epic) |

## 2. Các giai đoạn (sprint)

| Giai đoạn | Thời gian | Trạng thái | Việc xong / tổng | Điểm xong / tổng |
|---|---|---|---|---|
| 1. Nền tảng & Đăng nhập | 03/08 → 31/08 | Đã đóng | 31/31 | 99/99 |
| 2. Nhắn tin 1-1 thời gian thực | 01/09 → 30/09 | Đã đóng | 32/32 | 95/95 |
| 3. Nhóm chat & Tệp đính kèm | 01/10 → 31/10 | Đã đóng | 34/34 | 97/97 |
| 4. Ứng dụng di động & Thông báo | 01/11 → 30/11 | Đã đóng | 38/39 | 130/135 (1 việc chuyển sang GĐ5) |
| **5. Tìm kiếm & Cuộc gọi thoại** | 01/12 → 31/12 | **Đang chạy** | 10 xong, 24 đang mở | — |
| 6. Bảo mật, Quản trị & Phát hành | 01/01 → 31/01/2027 | Chưa bắt đầu | 10 việc | — |

Có thêm 3 việc chưa giao cho ai nằm trong Kho việc. Bốn giai đoạn đã đóng đều có ảnh chụp số liệu lúc đóng
(`sprint_report_snapshots`, `sprint_contribution_snapshots`), nên biểu đồ Vận tốc và báo cáo đóng góp theo từng
giai đoạn đều có dữ liệu.

## 3. Thành viên

| Tài khoản | Tên | Vai trò trong nhóm | Quyền |
|---|---|---|---|
| `tien` (biến `owner`) | Tiến | Trưởng dự án | Chủ workspace, quản trị dự án |
| `user1` | An | Backend chính | Quản trị workspace, thành viên dự án |
| `user2` | Bình | Backend | Thành viên |
| `demo.khanh` | Khánh | Backend | Thành viên |
| `demo.chi` | Chi | Frontend web | Thành viên |
| `demo.hai` | Hải | Di động (Flutter) | Thành viên |
| `demo.dung` | Dũng | DevOps | Thành viên |
| `demo.giang` | Giang | Thiết kế UI/UX | Thành viên |
| `demo.em` | Em | Kiểm thử | Thành viên |
| `demo.linh` | Linh | Kiểm thử | Thành viên |

Mỗi người có 15–22 việc. Ở mỗi giai đoạn đã đóng, ai cũng có 3–6 việc. Các tài khoản demo đăng nhập bằng mật khẩu
`123456` (tạo bằng `node infrastructure/prod/demo/create-tien-do-users.mjs`).

## 4. Quản lý nguy cơ ở giai đoạn 5 (tháng 12)

"Áp lực" là chỉ số DPR: khối lượng còn phải làm đến hạn chia cho năng lực dự kiến. Năng lực mỗi người lấy từ số
điểm đã xong trong 42 ngày gần nhất. Ngưỡng: trên 0,8 là *Cần theo dõi*, trên 1,0 là *Nguy cơ cao*.

| Mức của người | Thành viên | Việc tiêu biểu |
|---|---|---|
| 🔴 **Quá hạn** | An | CHAT-112 *Đồng bộ tin nhắn ngoại tuyến* (chuyển từ GĐ4, đã quá hạn); CHAT-155 ở mức nguy cơ cao |
| 🔴 **Quá hạn** | Hải | CHAT-165 *Tìm kiếm trên di động* bị mở lại và đã quá hạn; lỗi CHAT-166 và việc CHAT-167 ở mức nguy cơ cao |
| 🟠 **Nguy cơ cao** | Khánh | CHAT-160 (8 điểm, An giao lại) có Áp lực 2,53; CHAT-161 cần theo dõi |
| 🟠 **Nguy cơ cao** | Bình | CHAT-157 và CHAT-158 về cuộc gọi WebRTC dồn hạn (Áp lực 1,8–1,9); CHAT-159 cần theo dõi |
| 🟡 **Cần theo dõi** | Chi | CHAT-162 và CHAT-163 có Áp lực 0,83 (trong khoảng 0,8–1,0) |
| 🟡 **Cần theo dõi** | Em | CHAT-173 chưa bắt đầu mà chỉ còn ≤ 2 ngày làm việc |
| 🟢 **An toàn** | Giang | Có thêm CHAT-171 (**chưa có hạn**) và CHAT-172 (**chưa ước lượng**) |
| 🟢 **An toàn** | Tiến, Dũng, Linh | Áp lực ≤ 0,63 |

Ngoài ra có CHAT-178 *Cập nhật chính sách lưu trữ tin nhắn*: chưa giao cho ai và đã quá hạn, hiện ở khối "Chưa giao".

Ô tổng hợp của tab: 4 người có nguy cơ, 2 việc quá hạn, 6 việc nguy cơ cao, 1 việc chưa ước lượng, 1 việc chưa có hạn.

## 5. Lịch sử công việc

### Việc bị mở lại
Sổ ghi công trừ điểm khi việc bị mở lại, rồi ghi "Hoàn thành lại" khi làm xong lần nữa.

| Việc | Giai đoạn | Người làm | Diễn biến |
|---|---|---|---|
| CHAT-52 Khung chat web | 2 | Chi | Em mở lại vì tin nhắn bị trùng; làm xong lại, trễ 6 ngày (trừ 50%) |
| CHAT-88 Nhóm chat di động | 3 | Hải | Linh mở lại vì giật khi cuộn danh sách; làm xong lại, trễ 2 ngày (trừ 20%) |
| CHAT-114 Tắt tiếng hội thoại | 4 | Bình | Em mở lại vì vẫn nhận thông báo đẩy; làm xong lại, trễ 5 ngày (trừ 50%) |
| CHAT-165 Tìm kiếm trên di động | 5 | Hải | Em mở lại vì tìm không ra kết quả có dấu; **vẫn đang làm, đã quá hạn** |

### Việc được giao cho người khác
Có lịch sử đổi "Người thực hiện" và bình luận giải thích.

| Việc | Giai đoạn | Chuyển giao |
|---|---|---|
| CHAT-14 API đăng nhập SSO | 1 | Khánh → An |
| CHAT-86 Xem trước ảnh/PDF | 3 | Hải → Chi, vì Hải đang bận phần di động |
| CHAT-135 Kiểm thử thông báo đẩy | 4 | Linh → Em, vì Linh nghỉ phép |
| CHAT-160 API tải tệp lớn | 5 | An → Khánh, vì An đang trễ việc khác (**đang làm**) |

### Lỗi được báo
Có 11 lỗi (loại việc *Bug*), mỗi lỗi liên kết "gây ra" (`CAUSES`) tới việc gốc. Em báo 5 lỗi, Linh báo 6 lỗi,
rải đều ở cả 5 giai đoạn. Ví dụ: CHAT-39 *SSO lặp vô hạn* (GĐ1), CHAT-70 *Tin nhắn hiển thị trùng* (GĐ2),
CHAT-104 *Ứng dụng văng khi mở nhóm 200 người* (GĐ3), CHAT-142 *Vẫn nhận thông báo khi đã tắt tiếng* (GĐ4),
CHAT-166 *Tìm kiếm không ra kết quả có dấu* (GĐ5, đang mở). Cột "Báo lỗi" và "Mở lại" của báo cáo đóng góp có số
liệu ở mọi giai đoạn đã đóng.

### Trễ hạn
Khoảng 15 việc xong muộn 1–4 ngày. Sổ ghi công trừ 10% điểm cho mỗi ngày trễ, tối đa 50%, nên tỷ lệ đúng hạn của
từng người khác nhau, dao động từ 60% đến 100%.

## 6. Bốn dự án nhân bản từ các seed trước

Để workspace có thêm nhiều tình trạng tiến độ, 4 dự án của các seed trước được **nhân bản nguyên trạng** vào đây
bằng [`scripts/clone-demo-projects-nhan-tin.sql`](../../../../scripts/clone-demo-projects-nhan-tin.sql). Bản gốc vẫn
nằm ở workspace cũ.

| Bản sao | Gốc (workspace) | Dự án | Kiểu | Tình trạng tiến độ | Nguy cơ thành viên |
|---|---|---|---|---|---|
| NCO2 | NCO (demo-tien-do) | Ứng dụng đặt lịch phòng khám | Kanban | Chậm tiến độ (13/18 việc mở đã quá hạn) | 6/6 người Quá hạn |
| WEB2 | WEB (demo-tien-do) | Website bán hàng trực tuyến | Scrum | Chậm tiến độ (chu kỳ 3 quá hạn 7 ngày) | 2 Quá hạn, 3 An toàn; 4 việc chưa có hạn |
| WBH2 | WBH (demo-website-ban-hang) | Xây dựng website bán hàng trực tuyến | Scrum | Có rủi ro (GĐ3 còn 7 ngày mới đạt 20%) | 1 Nguy cơ cao, 3 Cần theo dõi, 6 An toàn |
| RMC2 | RMC (demo-website-ban-hang) | Chiến dịch ra mắt cửa hàng trực tuyến | Kanban | Đúng tiến độ (50% / kỳ vọng 45%) | 4 An toàn; 4 việc chưa ước lượng |

Script sao chép cấu hình, thành viên, giai đoạn, công việc (giữ trạng thái, người làm, hạn, điểm), lịch sử thay đổi,
bình luận, Sổ ghi công, yêu cầu "Tạm hoàn thành" và snapshot. Mọi ID được cấp mới, mã việc đổi tiền tố (ví dụ
WBH-12 thành WBH2-12), ngày tháng giữ nguyên. Không sao chép tệp đính kèm, liên kết GitHub, thông báo và hội thoại
AI. Tính năng nhân bản có sẵn trong ứng dụng (`ProjectCloneEngine`) không dùng được cho việc này vì nó đưa mọi việc
về trạng thái ban đầu và bỏ người làm.

Vì ngày tháng giữ nguyên, bản sao luôn có cùng tình trạng với bản gốc tại cùng thời điểm, và cũng "trôi" theo
thời gian như bản gốc.

## 7. Cách chạy

```powershell
Get-Content scripts/seed-demo-nhan-tin.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
```

Sau đó nhân bản 4 dự án (cần đã có NCO, WEB, WBH, RMC từ các seed trước):

```powershell
Get-Content scripts/clone-demo-projects-nhan-tin.sql -Raw -Encoding UTF8 | docker exec -i app-db psql -U postgres -d datn_main_db -v ON_ERROR_STOP=1
```

Xoá để chạy lại (xoá cả 4 bản sao):

```powershell
docker exec -i app-db psql -U postgres -d datn_main_db -c "DELETE FROM projects WHERE key IN ('CHAT','NCO2','WEB2','WBH2','RMC2'); DELETE FROM workspaces WHERE slug='demo-nhan-tin-noi-bo'; DROP SEQUENCE IF EXISTS work_item_seq_chat, work_item_seq_nco2, work_item_seq_web2, work_item_seq_wbh2, work_item_seq_rmc2;"
```

## 8. Lưu ý

- Các mức nguy cơ ở trên đúng nhất khi chạy script trong khoảng **1–15/12/2026**. Hạn của việc đang mở được tính
  theo ngày làm việc kể từ hôm chạy, còn việc đã xong và lịch giai đoạn dùng ngày cố định. Chạy muộn hơn thì mức
  nguy cơ có thể lệch một bậc; khi đó xoá rồi chạy lại.
- Mã việc (CHAT-xx) được đánh theo thứ tự chèn nên giữ nguyên mỗi lần chạy lại.
- Toàn bộ script chạy trong một giao dịch. Cuối script có hai bảng kiểm tra: số việc của từng người theo từng giai
  đoạn, và mức nguy cơ tính lại cho từng việc đang mở.
