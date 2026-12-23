# Kịch bản thuyết trình — Phân hệ Báo cáo (4 phút)

> **Dẫn nối:** Từ phần của **Sơn** (Bảng công việc & xác nhận Hoàn thành) → **Tiến** (Quản lý nguy cơ → Quản lý đóng góp → Quản lý tiến độ) → **Tuấn Anh** (Tích hợp GitHub & Trợ lý AI).  
> **Dự án minh họa:** `CHAT` — Giai đoạn 5.

## Phân bổ thời lượng

| Phần | Thời lượng |
|---|---:|
| Mở đầu & nối từ Sơn | 0:15 |
| 1. Quản lý nguy cơ | 1:30 |
| 2. Quản lý đóng góp | 0:55 |
| 3. Quản lý tiến độ | 1:00 |
| Chốt & dẫn sang Tuấn Anh | 0:20 |
| **Tổng** | **4:00** |

---

## [0:00 – 0:15] Mở đầu & nối từ Sơn

> **Thao tác:** Chuyển từ Bảng công việc sang **Báo cáo → Quản lý nguy cơ** (dự án `CHAT`, giai đoạn 5).

Tiếp nối phần của Sơn, sau khi đã có danh sách công việc và phân công cho các thành viên, dữ liệu sẽ được tổng hợp vào phân hệ báo cáo mà em phụ trách. Phân hệ gồm 3 phần, giúp quản trị viên theo dõi nguy cơ, đánh giá đóng góp và quản lý tiến độ dự án.

---

## [0:15 – 1:45] 1. Quản lý nguy cơ

Phần này trả lời câu hỏi: **Khả năng hoàn thành công việc đúng hạn của từng thành viên?**

Thay vì đợi công việc quá hạn mới biết, chức năng này giúp cảnh báo sớm thành viên nào đang bị dồn việc hoặc quá tải trước hạn chót.

Nhóm em xây dựng chỉ số **Áp lực deadline (DPR)**.

> Show ảnh DPR.

Chỉ số tại mỗi hạn d được tính bằng tổng điểm công việc chưa hoàn thành chia cho năng lực dự kiến của thành viên:

\[
DPR(d)=\frac{W(d)}{C(d)}
\]

Trong đó, W(d) là tổng điểm công việc chưa hoàn thành có hạn nhỏ hơn hoặc bằng d; C(d) là năng lực dự kiến, được xác định dựa trên lịch sử thực hiện công việc của mỗi thành viên.

Cách đọc chỉ số:
- DPR dưới 0.8: An toàn.
- Từ 0.8 đến dưới 1: Cần theo dõi.
- Từ 1 trở lên: Nguy cơ quá hạn cao.

Quay lại giao diện, đầu tiên là **Biểu đồ Phân bổ khối lượng**. Mỗi thành viên được thể hiện bằng một thanh ngang, độ dài tương ứng với khối lượng công việc; các khoảng màu thể hiện mức độ cảnh báo của từng công việc theo hạn chót.

Qua đó, quản trị viên có thể so sánh khối lượng và phát hiện thành viên có nguy cơ quá tải. Ví dụ, hiện tại Nguyễn Văn An có áp lực cao nhất, ta chọn để xem chi tiết.

Ở biểu đồ Áp lực deadline, ngày 23/12 có áp lực rất cao là 5.77, nguyên nhân do một công việc bị quá hạn từ 21/12.

> **Thao tác:** Gia hạn công việc sang 28/12.

Sau khi gia hạn, áp lực giảm xuống còn 1.44. Từ đó, quản trị viên có thể chủ động điều chỉnh deadline hoặc phân công lại công việc.

---

## [1:45 – 2:40] 2. Quản lý đóng góp

Phần này trả lời câu hỏi: **Mỗi thành viên đóng góp bao nhiêu vào dự án?**

Chức năng giúp quản trị viên đánh giá công bằng công sức của từng thành viên theo cả khối lượng và chất lượng công việc.

Khối lượng được đánh giá dựa trên lịch sử hoàn thành công việc, không tính các việc bị mở lại. Chất lượng được đánh giá thông qua tỷ lệ công việc bị báo lỗi hoặc mở lại so với công việc hoàn thành.

Để ghi nhận chi tiết, nhóm em xây dựng **Sổ ghi công** theo nguyên tắc chỉ ghi thêm, không xóa dòng cũ.

> **Thao tác:** Mở nhanh Sổ ghi công.

Khi thành viên gửi *Tạm hoàn thành* thì chưa được cộng điểm; chỉ khi quản trị viên xác nhận **Hoàn thành**, sổ mới ghi điểm. Nếu công việc bị mở lại, hệ thống tự ghi thêm dòng âm để trừ điểm. Khi đóng giai đoạn, hệ thống chốt số liệu để đảm bảo báo cáo không bị thay đổi.

> **Thao tác:** Chuyển sang Biểu đồ trực quan.

Ngoài dạng bảng, quản trị viên có thể theo dõi biểu đồ tỷ trọng đóng góp và biểu đồ chất lượng bàn giao, thể hiện qua số lượng công việc hoàn thành và số lượng công việc bị mở lại.

---

## [2:40 – 3:40] 3. Quản lý tiến độ

Phần này trả lời câu hỏi: **Công việc đang tiến triển như thế nào?**

Chức năng giúp theo dõi dự án đang nhanh hay chậm so với kế hoạch, có đang ùn tắc ở đâu và năng suất thực tế qua từng giai đoạn.

> **Thao tác:** Lần lượt bấm Tiến độ giai đoạn → Phân bổ luồng trạng thái → Năng suất làm việc.

**Thứ nhất, Tiến độ giai đoạn:**
- Vùng xám là Phạm vi công việc.
- Đường đỏ nét đứt là tiến độ Lý thuyết.
- Đường xanh bậc thang là tiến độ Thực tế.

Nếu đường xanh nằm trên đường đỏ thì tiến độ đang chậm, nằm dưới là vượt kế hoạch.

**Thứ hai, Phân bổ luồng trạng thái:**

Biểu đồ gồm 3 miền: xanh lá là Hoàn thành, xanh dương là Đang làm và xám là Cần làm. Qua sự thay đổi của các miền, quản trị viên có thể nhận biết công việc đang được xử lý tốt hay bị ùn tắc, chậm triển khai.

**Cuối cùng, Năng suất làm việc:**

Biểu đồ so sánh khối lượng công việc Cam kết ở đầu giai đoạn với khối lượng Hoàn thành thực tế, giúp quản trị viên đánh giá năng suất và điều chỉnh khối lượng cho giai đoạn tiếp theo.

---

## [3:40 – 4:00] Chốt & dẫn sang Tuấn Anh

Như vậy, thông qua 3 phần Quản lý nguy cơ, Quản lý đóng góp và Quản lý tiến độ, phân hệ báo cáo giúp quản trị viên có cái nhìn tổng quan về tình hình dự án, từ đó đưa ra những điều chỉnh kịp thời.

Tiếp theo, phần **Tích hợp GitHub** và **Trợ lý AI**, em xin mời bạn Tuấn Anh demo ạ.