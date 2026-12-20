# Kịch bản thuyết trình đồ án Task Central

> Khoảng **17 phút** nếu nói đủ (còn khoảng **13 phút 20 giây** nếu dùng bản rút gọn và các mục “Nếu thiếu thời gian”), **24 slide**, đúng thứ tự bộ slide “Task Central – Thuyết trình đồ án tốt nghiệp”. Số chữ ~3000, tốc độ nói ~180 chữ/phút (nói chậm, rõ, có ngắt nghỉ). Nói nhanh hơn thì ngắn lại, thêm phần giải thích thì dài ra.

## Bảng thời lượng

| Slide | Nội dung | Thời lượng | Bắt đầu lúc |
|---:|---|---:|---:|
| 1 | Bìa: Task Central | 0:20 | 0:00 |
| 2 | Nội dung trình bày | 0:20 | 0:20 |
| 3 | Phần I (slide ngăn cách) | 0:05 | 0:40 |
| 4 | I. Khó khăn thực tế và ý tưởng dự án | 0:50 | 0:45 |
| 5 | Phần II (slide ngăn cách) | 0:05 | 1:35 |
| 6 | II.1 Không gian làm việc, dự án và phân quyền | 0:55 | 1:40 |
| 7 | II.2 Loại công việc: phân cấp ba tầng | 0:40 | 2:35 |
| 8 | II.2 Trạng thái: tự đặt tên, thuộc ba nhóm | 0:35 | 3:15 |
| 9 | II.2 Luồng chuyển đổi trạng thái | 0:50 | 3:50 |
| 10 | II.2 Liên kết công việc | 0:40 | 4:40 |
| 11 | II.3 Tạo dự án từ mẫu đa ngành | 0:55 | 5:20 |
| 12 | II.4 Đóng góp: tính điểm theo Story Point | 1:05 | 6:15 |
| 13 | II.4 Báo cáo tiến độ và cảnh báo sớm (bản đủ; bản rút gọn 1:05) | 3:10 | 7:20 |
| 14 | II.5 Nối dự án phần mềm với GitHub | 0:45 | 10:30 |
| 15 | II.6 Trợ lý AI: hỏi và thao tác bằng tiếng Việt | 0:55 | 11:15 |
| 16 | Phần III (slide ngăn cách) | 0:05 | 12:10 |
| 17 | III. Kiến trúc Microservice và công nghệ | 0:55 | 12:15 |
| 18 | III. CI/CD Pipeline tự động triển khai | 0:50 | 13:10 |
| 19 | Phần IV (slide ngăn cách) | 0:05 | 14:00 |
| 20 | IV. CSDL: nhóm Dự án – Công việc | 1:00 | 14:05 |
| 21 | IV. CSDL: nhóm Trợ lý AI | 0:30 | 15:05 |
| 22 | Phần V (slide ngăn cách) | 0:05 | 15:35 |
| 23 | V. Kết quả, hạn chế và hướng phát triển | 1:00 | 15:40 |
| 24 | Cảm ơn | 0:10 | 16:40 |
| | **Tổng (nói đủ)** | **16:50** | |

Dùng bản rút gọn của slide 13 và các mục ở phần “Nếu thiếu thời gian” thì tổng còn khoảng **13:20**. Chọn mức nào tùy thời gian được giao.

## Lưu ý trước khi lên nói

- **Slide 1** còn chỗ trống cần điền: MSSV của Tuấn Anh và Tiến, họ tên giảng viên hướng dẫn (câu mở đầu trong kịch bản cũng có chỗ `[…]`).
- **Slide 13**: số liệu là ví dụ minh họa, nói rõ “ví dụ” ngay từ đầu (trên slide đã có chú thích).
- **Slide 14**: tên tài khoản và kho mã trong ảnh GitHub (an-dev, demo/web-app) là giả để minh họa.
- **Slide 9**: dòng “Chỉ quản trị dự án đổi được trạng thái” trên slide chưa khớp slide 6 (thành viên được chuyển trạng thái). Kịch bản nói theo đúng nghiệp vụ: **chỉ quản trị dự án xác nhận Hoàn thành**; nên sửa chữ trên slide cho khớp.
- **Slide 23**: con số 632 bài kiểm thử và độ phủ 45,8% lấy từ báo cáo; chú thích trong `.github/workflows/ci-cd.yml` còn ghi 549 (số cũ). Chốt lại số trước khi nói nếu bị hỏi.
- Dấu `**…**` trong lời nói là từ nên **nhấn giọng**. Dòng “Gợi ý thao tác” nói chỗ cần chỉ trên slide.

## Nếu thiếu thời gian (bớt khoảng 3 phút)

- Slide 10: bỏ câu về DFS và các ràng buộc liên kết.
- Slide 12: bỏ đoạn lý do chọn Fibonacci (bớt khoảng 20 giây); nếu vẫn dài thì chỉ nói Story Point, thang điểm, nguyên tắc “hoàn thành mới được tính điểm” và hai dòng đầu của bảng.
- Slide 13: dùng bản rút gọn (1:05) thay cho bản đủ (3:10), bớt khoảng 2 phút 5 giây. Nếu vẫn dài, chỉ nói Burndown và DPR, bỏ luồng việc và năng suất.
- Slide 20: chỉ đọc nhãn quanh work_items (dự án, loại, trạng thái, liên kết), bỏ đoạn phân quyền ở cột trái.
- Slide 21: gộp vào một câu “nhóm hai lưu hội thoại, thao tác chờ duyệt, bộ nhớ và chi phí”.
- Nói nhanh hơn một chút (khoảng 200 chữ/phút) thì bản nói đủ còn khoảng 15 phút.

## Kịch bản theo từng slide

### Slide 1 · Bìa: Task Central · 0:20

> Em xin chào thầy cô và hội đồng. Em xin thay mặt nhóm trình bày đồ án tốt nghiệp với đề tài: **Xây dựng hệ thống quản lý dự án và công việc Task Central**. Nhóm em gồm ba thành viên: Trần Xuân Sơn, Nguyễn Viết Tuấn Anh và Nguyễn Hữu Tiến, thực hiện dưới sự hướng dẫn của [thầy/cô – tên giảng viên hướng dẫn].

### Slide 2 · Nội dung trình bày · 0:20

> Bài trình bày của nhóm em gồm năm phần. Phần một là bài toán và ý tưởng. Phần hai là các chức năng chính của hệ thống, cũng là phần trọng tâm. Phần ba là kiến trúc và công nghệ, bao gồm cả cách triển khai. Phần bốn là thiết kế cơ sở dữ liệu. Và cuối cùng là kết luận.

### Slide 3 · Phần I (slide ngăn cách) · 0:05

> Em xin bắt đầu với phần một: bài toán và ý tưởng của đề tài.

### Slide 4 · I. Khó khăn thực tế và ý tưởng dự án · 0:50

*Gợi ý thao tác:* Cột trái là thực trạng, cột phải là ý tưởng.

> Các đội nhóm nhỏ và vừa hiện nay thường theo dõi công việc bằng bảng tính, tin nhắn và thư điện tử. Cách làm này khiến thông tin bị phân tán: rất khó biết ai đang làm gì, tiến độ tới đâu, và mỗi người đóng góp bao nhiêu. Còn các hệ thống như Jira hay Trello thì phải trả phí, hoặc quá phức tạp, và cũng khó áp dụng cho những ngành ngoài phần mềm.

> Vì vậy nhóm em chọn một điểm ở giữa: **một hệ thống duy nhất** gồm bảng công việc, dự án, thông báo và trao đổi; chỉ giữ các chức năng chính, bỏ bớt những phần phức tạp; **tự cấu hình được theo từng ngành nghề**; có bảng số liệu để đánh giá tiến độ và đóng góp; và có một **trợ lý AI giao tiếp bằng tiếng Việt**.

### Slide 5 · Phần II (slide ngăn cách) · 0:05

> Sang phần hai: các chức năng chính của hệ thống.

### Slide 6 · II.1 Không gian làm việc, dự án và phân quyền · 0:55

*Gợi ý thao tác:* Đi từ trái sang phải: sơ đồ ba cấp, bảng vai trò trong không gian, bảng vai trò trong dự án.

> Trước hết là mô hình tổ chức và phân quyền. Hệ thống chỉ có hai cấp. **Không gian làm việc** là một công ty, tổ chức hoặc nhóm; bên trong là các **dự án**, mỗi dự án có thành viên, vai trò và cấu hình riêng; cuối cùng mới đến công việc.

> Ở cấp không gian có bốn vai trò: chủ sở hữu toàn quyền, quản trị lo thành viên và cấu hình, thành viên được tạo dự án, và khách chỉ xem. Ở cấp dự án có ba vai trò mặc định: quản trị dự án toàn quyền; thành viên được tạo, sửa, chuyển trạng thái và bình luận; người xem chỉ xem.

> Nguyên tắc quan trọng là **mặc định từ chối**: chưa có vai trò trong dự án thì không truy cập được, và muốn vào dự án phải qua lời mời, được người nhận chấp nhận. Quyền được kiểm tra ở máy chủ, theo từng dự án, gồm 15 quyền lưu thành dữ liệu.

### Slide 7 · II.2 Loại công việc: phân cấp ba tầng · 0:40

*Gợi ý thao tác:* Chỉ vào ba tầng bên trái, rồi hai khối tùy biến và ràng buộc bên phải.

> Với mục đích là sử dụng cho nhiều loại ngành nghề + vậy nên chúng em thiết kế làm sao để vừa đơn giản - vừa có thể customize theo mục đích của khác hàng. Vì vậy chúng em chọn mô hình 3 cấp công việc, cấp lớn hơn là cha của cấp nhỏ hơn

> Bao gồm Hạng mục lớn - cấp 3, Công việc - cấp 2, Công việc con - cấp 1

> Ví dụ cho dễ hình dung: mở một quán cà phê. Hạng mục lớn là "Sửa sang quán", bên trong có công việc "Sơn tường", và việc sơn tường lại có việc con "Chọn màu sơn".

> Tuy gọi tên là thế nhưng trong hệ thống thực ra sẽ được quy định theo số - còn tên gọi thì người dùng hoàn toàn có thể tự sử lại - đặt tên lại 

### Slide 8 · II.2 Trạng thái: tự đặt tên, thuộc ba nhóm · 0:35

*Gợi ý thao tác:* Chỉ vào ba cột nhóm trạng thái.

> Cơ chế thứ hai là trạng thái. Người dùng được đặt tên tự do, nhưng mỗi trạng thái phải thuộc một trong ba nhóm: cần làm, đang thực hiện, hoặc hoàn thành. Chẳng hạn thêm “Chờ báo giá” vào nhóm cần làm, “Đang kiểm thử” vào nhóm đang thực hiện, “Đã bàn giao” vào nhóm hoàn thành.

> Như vậy tên thì linh hoạt, còn hệ thống chỉ cần biết trạng thái thuộc nhóm nào để tính báo cáo. Tên không được trùng, không xóa trạng thái đang có việc, và mỗi nhóm còn ít nhất một trạng thái.

### Slide 9 · II.2 Luồng chuyển đổi trạng thái · 0:50

*Gợi ý thao tác:* Chỉ vào sơ đồ ba trạng thái và ba bước chuyển, rồi hai khối bên dưới.

> Cơ chế thứ ba là luồng chuyển đổi trạng thái. Mặc định có ba bước: bắt đầu làm, hoàn thành, và mở lại. Quản trị dự án có thể thêm, sửa, xóa bước chuyển

> VD ở đây là bước chuyển cơ bản nhất. Tuy nhiên là có thê thêm như ví dụ ở bước trước là Đang thiết kế, Đang kiểm tra -> Thêm 1 bước chuyển giữa chúng nữa.

> Bên cạnh phần cấu hình, có những **quy tắc nghiệp vụ cố định** mà cấu hình không tắt được. Việc đang bị việc khác chặn thì chưa được bắt đầu hay hoàn thành. Việc hoàn thành phải do quản trị dự án xác nhận: người khác bấm Hoàn thành thì chỉ tạo yêu cầu “Tạm hoàn thành” và chờ duyệt. Cuối cùng, việc con bắt đầu hoặc mở lại thì việc cha cũng chuyển trạng thái theo.

### Slide 10 · II.2 Liên kết công việc · 0:40

*Gợi ý thao tác:* Chỉ vào bảng bốn loại liên kết, rồi sơ đồ A – B – C.

> Chặn: Chặn hẳn chuyển trạng thái
> Liên quan tới: Hiển thị để tham chiếu thông tin giữa các công việc
> Trùng lặp với: Đánh dấu công việc bị tạo trùng (Chức năng này nhìn chung để tham khảo)
> Gây ra lỗi: tg tự, ko gây ảnh hưởng cho luồng trạng thái 



> Cơ chế thứ tư là liên kết công việc, gồm bốn loại: chặn tiến độ, liên quan tới, trùng lặp với, và gây ra lỗi. Liên kết không chỉ để ghi chú: liên kết **chặn** tác động trực tiếp lên luồng chuyển trạng thái ở slide trước, việc bị chặn thì chưa được bắt đầu hay hoàn thành khi việc chặn chưa xong.


> Vì vậy hệ thống phải tránh vòng lặp. Như trong hình, A chặn B, B chặn C; nếu thêm C chặn A thì thành vòng và không việc nào bắt đầu được, nên hệ thống từ chối, nhờ dò vòng bằng thuật toán DFS. Ngoài ra không cho tự liên kết, không tạo liên kết trùng, và không nối việc cha với việc con.

### Slide 11 · II.3 Tạo dự án từ mẫu đa ngành · 0:55

*Gợi ý thao tác:* Chỉ vào ba ô có mũi tên: Chọn mẫu → Thiết lập → Hệ thống tạo; sau đó hai ô bên dưới.

> Bốn cơ chế vừa rồi được đóng gói thành dự án mẫu, để người mới không phải cấu hình từ đầu. Hiện có 20 mẫu cho nhiều ngành như phần mềm, F&B, xây dựng, giáo dục, y tế.

> Tạo dự án từ mẫu gồm ba bước. Một, chọn mẫu và xem trước trạng thái, quy trình, giai đoạn, cây công việc. Hai, đặt tên, mã dự án, chọn ngày bắt đầu, và tùy chỉnh ngay: đổi tên trạng thái, loại việc, đổi tên hoặc bỏ bớt giai đoạn, công việc. Ba, hệ thống tạo dự án trong một lần, có lỗi thì hoàn tác sạch.

> Trong bước ba có hai việc. **Sao chép sâu**: tạo mới mọi bản ghi với mã mới và nối lại quan hệ, không mang theo thành viên, bình luận, tệp. **Dời lịch**: dời mọi mốc ngày nhưng giữ nguyên khoảng cách giữa các mốc. Kết quả là một bản sao độc lập, chỉnh sửa không ảnh hưởng mẫu gốc.

### Slide 12 · II.4 Đóng góp: tính điểm theo Story Point · 1:05

*Gợi ý thao tác:* Chỉ vào dãy số từ 1 đến 13 (lướt tay từ trái sang phải khi nói các mức cách nhau xa dần), rồi dòng “chỉ công việc đã hoàn thành”, cuối cùng đi qua bảng tình huống.

> Tiếp theo là đóng góp, được tính bằng **Story Point**. Đây là điểm ước lượng độ lớn và độ khó của một công việc, không phải số giờ. Hệ thống dùng thang Fibonacci: 1, 2, 3, 5, 8, 13, số càng lớn thì việc càng nặng.

> Vì sao chọn dãy Fibonacci mà không phải 1, 2, 3, 4, 5…? Vì việc càng lớn thì càng khó ước lượng chính xác, nên các mức cách nhau xa dần: không ai chắc việc này là 9 hay 10 điểm, chỉ chọn được gần 8 hay gần 13. Nhờ vậy nhóm không mất thời gian tranh luận từng điểm lẻ, và việc quá 13 điểm thì nên chia nhỏ ra.

> Nguyên tắc là **công việc phải hoàn thành thì mới được tính điểm**. Còn tính bao nhiêu thì tùy tình huống. Hoàn thành đúng hạn thì nhận đủ điểm. Trễ hạn thì trừ 10% mỗi ngày, tối đa 50%. Việc cha có việc con thì 0 điểm, điểm tính ở việc con để không bị trùng. Việc bị mở lại thì thu hồi điểm đã cộng. Quản trị điều chỉnh tay thì phải ghi lý do và được lưu vết.

#### Phụ lục slide 12: vì sao chọn thang Fibonacci (để trả lời khi bị hỏi)

- **Việc càng lớn càng khó ước lượng.** Việc nhỏ thì đoán khá chuẩn, việc lớn thì nhiều ẩn số và rủi ro hơn rất nhiều. Dãy 1, 2, 3, 5, 8, 13 tăng dần (từ 3 trở đi, mỗi mức lớn hơn mức trước khoảng 1,6 lần), nên khoảng cách giữa các mức phản ánh đúng sai số có thể có: việc 13 điểm không thể ước lượng chính xác tới từng điểm.
- **Tránh “độ chính xác giả”.** Phân biệt 8 điểm với 9 điểm là vô nghĩa. Thang không có mức 9 nên người ước lượng buộc phải chọn gần 8 hay gần 13, khỏi mất thời gian tranh luận số lẻ.
- **So sánh tương đối, dễ đồng thuận.** Người ta giỏi so sánh “to hơn hay nhỏ hơn việc mẫu” hơn là đoán con số tuyệt đối. Khi hai người chọn lệch xa nhau (ví dụ 2 và 8), chênh lệch đó buộc cả nhóm làm rõ yêu cầu trước khi bắt tay vào làm.
- **Chặn việc quá lớn.** Trên 13 điểm là dấu hiệu việc quá to, nên tách thành các việc nhỏ trước khi đưa vào giai đoạn.
- **Trong hệ thống.** Ô chọn điểm chỉ đưa ra đúng 6 mức này, kèm nhãn Rất nhỏ, Nhỏ, Vừa, Khá lớn, Lớn, Rất lớn để người chọn dễ hình dung.
- *Vì sao không tính bằng số giờ?* Cùng một việc, người giỏi làm 2 giờ, người mới làm 8 giờ: ghi giờ nào cũng sai cho một bên. Điểm đo độ lớn và độ khó của chính công việc nên không đổi theo người làm, lại đỡ áp lực “hạn chót chết” của số giờ.
- *Vì sao dừng ở 13?* Quá 13 thì độ bất định quá lớn để ước lượng đáng tin; chia nhỏ việc ra sẽ ước lượng chuẩn hơn.

### Slide 13 · II.4 Báo cáo tiến độ và cảnh báo sớm · 3:10

*Gợi ý thao tác:* Chỉ lần lượt từng biểu đồ. Burndown: đường nét đứt rồi đường liền, dừng ở cột ngày 7. Luồng việc: dải “Đang làm”. Năng suất: hàng “Tỷ lệ”. Cuối cùng là công thức DPR và ba ô màu. Nhớ nói rõ đây là số liệu ví dụ.

> Từ dữ liệu đó, hệ thống làm báo cáo để trả lời: giai đoạn đang nhanh hay chậm, chậm ở đâu, lần sau nên nhận bao nhiêu việc, và ai có nguy cơ trễ hạn. Số liệu trên slide là **ví dụ** cho dễ tính nhẩm: một giai đoạn 10 ngày làm việc, cam kết 40 điểm, 20 công việc. Trong hệ thống, các con số này do máy tự tính từ lịch sử thay đổi, không ai nhập tay.

> **Burndown cho biết giai đoạn đang nhanh hay chậm.** Số **40** ở ngày 1 là cao nhất vì lúc mới bắt đầu chưa việc nào xong: đó là **tổng điểm của mọi công việc đưa vào giai đoạn**, gọi là điểm cam kết. Ví dụ 20 việc, trung bình 2 điểm mỗi việc, cộng lại 40; mỗi điểm do nhóm ước lượng lúc lập kế hoạch.

> Đường liền là **thực tế**, chỉ đi xuống khi có việc chuyển sang Hoàn thành, và việc nào xong thì trừ đúng điểm của việc đó. Ngày 4 đã xong 4 việc, được 8 điểm, nên còn 32. Ngày 7 đã xong tổng cộng 9 việc, 18 điểm, nên còn 22. Hệ thống làm được vậy vì mọi lần đổi trạng thái đều được lưu lại, nên tua lại được từng ngày.

> Đường nét đứt là **lý tưởng**: làm đều thì mỗi ngày giảm bằng nhau. Từ ngày 1 đến ngày 10 có 9 bước, mỗi bước giảm 40 chia 9, khoảng 4,4 điểm, nên ngày 4 lý tưởng là 27, ngày 7 là 13, ngày 10 về 0. Hiệu của hai đường là **chậm**: ngày 7 lệch 9 điểm, khoảng hai ngày công. Biết sớm giữa giai đoạn thì còn kịp xử lý.

> **Luồng việc cho biết chậm ở đâu.** Cũng từ lịch sử đó, cuối mỗi ngày hệ thống đếm số công việc ở từng nhóm: Cần làm, Đang làm, Xong, cộng lại luôn đủ 20. Dải “Đang làm” phình từ 3 lên 8 việc vào ngày 7: mọi người mở nhiều việc cùng lúc mà chưa xong, nên cần làm xong việc dở trước khi nhận thêm.

> **Năng suất giúp cam kết vừa sức.** Mỗi lần đóng giai đoạn, hệ thống lưu điểm cam kết và điểm thật sự xong; chia ra được tỷ lệ, như giai đoạn 1 là 28 trên 35, được 80%. Bốn giai đoạn xong 28, 34, 31, 35 điểm, trung bình 32. Giai đoạn 4 chính là giai đoạn ví dụ ở trên: cam kết 40, còn dở 5, xong 35. Vậy lần sau nên nhận khoảng 32 điểm, nhận 40 là quá sức.

> **Cuối cùng là DPR, cảnh báo người có nguy cơ trễ hạn trước khi họ trễ.** Hệ thống lấy hai số cho mỗi người: khối lượng phải xong, là tổng điểm còn lại của các việc có hạn tới mốc đó; và sức làm, là năng suất thật của người đó, tính từ điểm đã xong trong sáu tuần gần nhất, nhân với số ngày làm việc còn lại. DPR bằng khối lượng chia sức làm. Ví dụ làm 1 điểm mỗi ngày, còn 5 ngày thì kịp 5 điểm, mà phải xong 8 điểm: DPR bằng 1,6, nghĩa là phải làm nhanh gấp 1,6 lần sức mình. Không quá 0,8 là an toàn, trên 0,8 đến 1 cần theo dõi, trên 1 là nguy cơ cao.

**Bản rút gọn (khoảng 1:05), dùng khi thiếu thời gian**

> Dựa trên đó là báo cáo và cảnh báo sớm. Số liệu trên slide là ví dụ một giai đoạn 10 ngày làm việc, cam kết 40 điểm, gồm 20 công việc.

> Biểu đồ **Burndown**: đường nét đứt là tiến độ lý tưởng. Đến ngày 7 lẽ ra còn 13 điểm nhưng thực tế còn 22, tức là đang chậm 9 điểm. Biểu đồ **luồng việc**: dải “Đang làm” phình ra, ngày 7 có 8 việc làm cùng lúc trong khi ban đầu chỉ có 3, cho thấy công việc đang bị ùn. Biểu đồ **năng suất**: bốn giai đoạn xong trung bình 32 điểm, vì vậy giai đoạn sau nên nhận khoảng 32 điểm.

> Cuối cùng là cảnh báo thành viên có nguy cơ trễ hạn bằng chỉ số **DPR**: số điểm còn lại phải xong trước hạn, chia cho số điểm người đó làm kịp tới hạn. Ví dụ làm 1 điểm mỗi ngày, còn 5 ngày làm việc mà phải xong 8 điểm thì DPR bằng 1,6, nguy cơ cao. Không quá 0,8 là an toàn, trên 0,8 đến 1 cần theo dõi, trên 1 là nguy cơ cao.

#### Phụ lục slide 13: giải thích chi tiết từng biểu đồ (để nắm kỹ và trả lời khi bị hỏi)

Số trên slide là **ví dụ**, nhưng được chọn khớp đúng công thức của hệ thống, nên có thể tính lại ngay trước hội đồng.

| Biểu đồ | Trả lời câu hỏi | Số liệu lấy từ đâu | Cách tính |
|---|---|---|---|
| **Burndown** (Tiến độ) | Giai đoạn đang nhanh hay chậm so với kế hoạch? | Nhật ký thay đổi của công việc: mỗi lần đổi trạng thái, đổi điểm, chuyển giai đoạn đều được ghi lại. Hệ thống phát lại nhật ký để biết trạng thái cuối mỗi ngày. Giai đoạn đã đóng thì đọc bản chụp đã lưu, số không đổi theo thời gian. | **Thực tế** = tổng điểm các công việc chưa ở nhóm Hoàn thành vào cuối ngày. **Lý tưởng** = điểm cam kết × (1 − số ngày làm việc đã qua ÷ (tổng ngày làm việc − 1)). **Chậm** = thực tế − lý tưởng. |
| **Luồng việc** (CFD) | Công việc đang chảy đều hay bị ùn, ùn ở nhóm nào? | Cũng phát lại nhật ký thay đổi. | Cuối mỗi ngày **đếm số công việc** ở từng nhóm trạng thái: Cần làm, Đang làm, Xong. Đếm số việc, không đếm điểm. |
| **Năng suất** (Velocity) | Nhóm thật sự xong bao nhiêu điểm mỗi giai đoạn, lần sau nên nhận bao nhiêu? | Bản chụp lưu tự động khi **đóng** giai đoạn (tổng điểm và điểm đã xong). Biểu đồ lấy các giai đoạn đã đóng gần nhất, mặc định 6. | **Tỷ lệ** = đã xong ÷ cam kết. **Trung bình** = tổng điểm đã xong ÷ số giai đoạn. |
| **DPR** (cảnh báo thành viên) | Ai có nguy cơ không kịp hạn, bao giờ? | Các công việc đang mở của từng người (điểm, hạn chót) và lịch sử điểm đã xong trong 42 ngày gần nhất. | **DPR = khối lượng ÷ sức làm.** Khối lượng: điểm còn lại của việc có hạn tới mốc đó (việc quá hạn cũng tính). Sức làm: năng suất mỗi ngày × số ngày làm việc từ hôm nay tới hạn. |

**Kiểm lại từng con số trên slide**

- **Burndown: con số 40 từ đâu ra.** Là điểm cam kết = tổng Story Point của mọi công việc (không tính việc con) có trong giai đoạn vào lúc bắt đầu. Mỗi việc có điểm do nhóm ước lượng theo thang Fibonacci khi lập kế hoạch; hệ thống chỉ cộng lại. Ở ví dụ: 20 việc, trung bình 2 điểm mỗi việc, tổng **40**. Ngày 1 chưa việc nào xong nên điểm còn lại bằng đúng 40, đó là lý do đây là điểm cao nhất của đường.
- **Burndown: vì sao đường thực tế đi xuống đúng như vậy.** Điểm chỉ giảm khi một công việc chuyển sang nhóm trạng thái Hoàn thành, và giảm đúng bằng điểm của việc đó; việc đang làm dở bao nhiêu phần trăm cũng chưa được trừ. Vì vậy đường có dạng bậc thang. Số việc đã xong lấy từ cột “Xong” của biểu đồ luồng việc ngay bên cạnh (0, 4, 9, 17), nên hai biểu đồ khớp nhau:

  | Ngày | Việc đã xong (cộng dồn) | Điểm đã xong | **Thực tế còn lại** | **Lý tưởng** | **Chậm** |
  |---:|---:|---:|---|---|---|
  | 1 | 0 | 0 | 40 − 0 = **40** | 40 | 0 |
  | 4 | 4 | 8 | 40 − 8 = **32** | 40 × (1 − 3/9) = 26,7 ≈ **27** | 32 − 27 = **5** |
  | 7 | 9 | 18 | 40 − 18 = **22** | 40 × (1 − 6/9) = 13,3 ≈ **13** | 22 − 13 = **9** |
  | 10 | 17 | 35 | 40 − 35 = **5** | **0** | 5 − 0 = **5** |

  Giả định của ví dụ: các việc có 1 đến 3 điểm, trung bình khoảng 2 điểm; giữa giai đoạn không thêm hay bỏ việc nào. Ngày 10 còn 3 việc dở, tổng 5 điểm: phần này chuyển sang giai đoạn sau.
- **Burndown: vì sao đường lý tưởng là 27 và 13.** Là đường thẳng nối từ 40 (ngày 1) xuống 0 (ngày 10). Từ ngày 1 đến ngày 10 có **9 bước**, mỗi bước giảm 40 ÷ 9 ≈ 4,4 điểm. Ngày 4 đã qua 3 bước: 40 − 3 × 4,4 ≈ 27. Ngày 7 đã qua 6 bước: 40 − 6 × 4,4 ≈ 13. Nếu có cuối tuần thì cuối tuần đi ngang, giữ nguyên giá trị ngày làm việc trước đó. Dòng “Chậm” = thực tế − lý tưởng. Chậm 9 điểm ÷ 4,4 điểm mỗi ngày ≈ **2 ngày công**.
- **Luồng việc.** Mỗi cột cộng đủ 20: ngày 1 là 17 + 3 + 0, ngày 4 là 10 + 6 + 4, ngày 7 là 3 + 8 + 9, ngày 10 là 0 + 3 + 17. Cách đọc: dải **Xong** dốc lên đều là tốt; dải **Đang làm** phình ra là nghẽn; dải **Cần làm** không giảm là chưa ai bắt đầu; **tổng tăng** nghĩa là giữa giai đoạn có thêm việc.
- **Năng suất.** Tỷ lệ: 28 ÷ 35 = **80%**, 34 ÷ 38 = **89%**, 31 ÷ 32 = **97%**, 35 ÷ 40 = **88%**. Trung bình xong: (28 + 34 + 31 + 35) ÷ 4 = **32** điểm. Trung bình cam kết: (35 + 38 + 32 + 40) ÷ 4 = 36,25, nên độ tin cậy của cam kết là 32 ÷ 36,25 ≈ **88%**. Gợi ý nhận việc giai đoạn sau: khoảng **32 điểm**.
- **DPR.** Năng suất 1 điểm/ngày × 5 ngày làm việc = sức làm **5 điểm**. Khối lượng phải xong **8 điểm**. DPR = 8 ÷ 5 = **1,6**, lớn hơn 1 nên là **nguy cơ cao**. Ngưỡng: ≤ 0,8 an toàn (còn dư khoảng 20% sức), 0,8 đến 1 cần theo dõi (gần hết chỗ dư), trên 1 là không kịp nếu giữ nhịp hiện tại.

**Câu hỏi hội đồng có thể hỏi**

- *Số liệu này có thật không?* Trên slide là số ví dụ để dễ tính nhẩm. Trong hệ thống, số tự tính từ dữ liệu thật của dự án; có thể mở màn hình báo cáo để chứng minh.
- *Con số 40 ai quyết định?* Nhóm ước lượng điểm cho từng việc, rồi chọn những việc đưa vào giai đoạn; hệ thống cộng lại ra tổng cam kết. Nên chọn vừa năng suất: ở ví dụ nhóm trung bình xong 32 điểm mà nhận 40 là hơi quá sức, đúng như thực tế xong 35.
- *Vì sao đường thực tế không giảm đều mà có bậc thang, có đoạn đi ngang?* Vì điểm chỉ bị trừ khi việc chuyển sang Hoàn thành. Mỗi bậc là điểm của việc vừa xong, đoạn ngang là những ngày chưa có việc nào xong. Việc làm dở chưa được tính.
- *Vì sao dùng điểm mà không dùng số việc?* Mỗi việc to nhỏ khác nhau, điểm công bằng hơn. Riêng biểu đồ luồng việc đếm số việc vì mục đích là xem dòng chảy, không phải khối lượng.
- *Công việc con có được tính không?* Không, để khỏi tính trùng điểm với công việc cha.
- *Giữa giai đoạn thêm việc thì con số 40 có đổi không?* Điểm cam kết (và đường lý tưởng) giữ theo lúc bắt đầu. Phạm vi thực tế được tính lại mỗi ngày, nên việc thêm vào làm đường thực tế nhích lên và tổng trong biểu đồ luồng việc tăng: nhìn là biết phạm vi bị phình.
- *Cuối tuần có tính không?* Mặc định bỏ cuối tuần khi vẽ đường lý tưởng; DPR chỉ đếm từ thứ Hai đến thứ Sáu.
- *Người mới, chưa có lịch sử thì tính sức làm thế nào?* Cần ít nhất 3 công việc có điểm đã xong trong 42 ngày; chưa đủ thì tạm dùng 1 điểm mỗi ngày và ghi rõ lý do trong cảnh báo.
- *Việc chưa có điểm hoặc chưa có hạn thì sao?* Không tính vào áp lực, nhưng hệ thống nhắc là chưa ước lượng hoặc chưa có hạn.
- *Sửa dữ liệu sau này thì báo cáo giai đoạn cũ có đổi không?* Không, vì đã lưu bản chụp khi đóng giai đoạn.
- *Vì sao ngưỡng 0,8 và 1?* Bằng 1 là khối lượng đúng bằng sức làm. Chọn 0,8 để chừa khoảng 20% dự phòng cho việc phát sinh. Các ngưỡng này chỉnh được trong cấu hình.

### Slide 14 · II.5 Nối dự án phần mềm với GitHub · 0:45

*Gợi ý thao tác:* Chỉ vào cửa sổ GitHub bên trái (Closes WEB-12, nút Merge), mũi tên Webhook, rồi công việc WEB-12 bên phải; cuối cùng là dòng sáu bước bên dưới.

> Với dự án phần mềm, nhóm em nối thẳng với GitHub: lập trình viên làm việc như bình thường, còn trạng thái công việc tự cập nhật. Hình bên trái là Pull Request trên GitHub, hình bên phải là công việc WEB-12 trên hệ thống.

> Quy trình như dòng bên dưới: kết nối kho mã; mở Pull Request có ghi mã công việc, hệ thống tự liên kết và chuyển công việc sang đang thực hiện hoặc rà soát; khi bấm **Merge** với dòng “Closes WEB-12”, GitHub gửi webhook, và công việc tự chuyển sang Hoàn thành, Pull Request hiện ở mục Phát triển.

> Lưu ý hệ thống làm việc này với tư cách người merge nên vẫn qua cổng duyệt: nếu người đó không phải quản trị dự án thì công việc chỉ sang “Tạm hoàn thành” chờ duyệt.

### Slide 15 · II.6 Trợ lý AI: hỏi và thao tác bằng tiếng Việt · 0:55

*Gợi ý thao tác:* Chỉ vào khung chat ví dụ có hai nút Duyệt / Bỏ qua, rồi ba ô công cụ.

> Chức năng cuối là trợ lý AI, hỏi và thao tác bằng tiếng Việt. Ví dụ người dùng gõ “Chia WEB-12 thành 3 việc con giúp tôi”. Trợ lý xem công việc đó, rồi đề xuất tạo 3 việc con và chờ người dùng bấm **Duyệt** hoặc Bỏ qua. Nguyên tắc là: đọc dữ liệu thì chạy ngay, còn ghi dữ liệu chỉ chạy sau khi người dùng duyệt.

> Trợ lý có 23 công cụ: 11 công cụ đọc, 8 công cụ ghi và 4 công cụ hỗ trợ. Nó không truy cập thẳng cơ sở dữ liệu mà gọi công cụ do dịch vụ công việc cung cấp, nên **chỉ làm được những gì chính người đang dùng được phép làm**.

> Trợ lý còn nhớ thói quen lâu dài, người dùng xem và xóa được; đọc được nội dung tệp PDF, Word, Excel; và hiện từng bước đang làm ngay trong khung chat. Hệ thống dùng mô hình Claude, giới hạn 40 lượt mỗi người một ngày.

### Slide 16 · Phần III (slide ngăn cách) · 0:05

> Sang phần ba: kiến trúc hệ thống và công nghệ sử dụng.

### Slide 17 · III. Kiến trúc Microservice và công nghệ · 0:55

*Gợi ý thao tác:* Đi từ trái sang phải theo mũi tên: Trình duyệt → Traefik → Frontend → API Gateway → các dịch vụ → dữ liệu; rồi nhóm Bên ngoài.

> Hệ thống theo kiến trúc microservice, chạy trên một cụm Kubernetes k3s đặt trên một máy chủ AWS EC2. Em xin đi từ trái sang phải. Người dùng vào bằng HTTPS, thông báo thời gian thực đi qua WebSocket, đều qua **Traefik** là cổng vào duy nhất, chứng chỉ do Let’s Encrypt cấp. Traefik chuyển tới frontend viết bằng React, và tới **Keycloak** để đăng nhập.

> Mọi yêu cầu dữ liệu đi qua **API Gateway**: gateway kiểm tra JWT do Keycloak cấp rồi định tuyến tới năm dịch vụ Spring Boot, Java 21, gồm định danh, không gian làm việc, công việc, thông báo và trợ lý AI. Các dịch vụ gọi nhau qua REST; còn sự kiện đi qua **Kafka** theo mẫu outbox, nên việc gửi thông báo không làm chậm thao tác chính.

> Dữ liệu nằm ở PostgreSQL, Kafka, Redis và MinIO. Bên ngoài cụm có GitHub gửi webhook, Claude API cho trợ lý AI và máy chủ email SMTP.

### Slide 18 · III. CI/CD Pipeline tự động triển khai · 0:50

*Gợi ý thao tác:* Chỉ vào sáu ô từ trái sang phải; nét đứt phía trên là đường tự quay về bản trước; hai ngoặc phía dưới là phần chạy cho Pull Request và phần chỉ chạy trên main.

> Mã nguồn được triển khai tự động bằng GitHub Actions, gồm sáu bước. Khi mở Pull Request, hệ thống chỉ kiểm thử backend và build frontend, không dùng secret và không deploy. Khi mã vào nhánh main và kiểm thử xanh, hệ thống đóng gói bảy ảnh Docker đẩy lên Docker Hub, rồi kết nối SSH vào máy chủ bằng một khóa riêng chỉ chạy được ba lệnh, để cập nhật cụm k3s.

> Sau đó hệ thống chạy smoke test và gọi thử qua HTTPS. Nếu lỗi, hệ thống **tự quay về bản trước**, như nét đứt trên hình. Bước cuối là gửi kết quả xanh hoặc đỏ về Discord. Ngoài pipeline còn có kiểm tra từ bên ngoài mỗi 10 phút, giám sát trong máy chủ mỗi 5 phút, và sao lưu cơ sở dữ liệu lúc 2 giờ sáng mỗi ngày.

### Slide 19 · Phần IV (slide ngăn cách) · 0:05

> Sang phần bốn: thiết kế cơ sở dữ liệu, với hai nhóm chính.

### Slide 20 · IV. CSDL: nhóm Dự án – Công việc · 1:00

*Gợi ý thao tác:* Chỉ vào bảng work_items ở giữa, rồi lần theo các đường nối và đọc nhãn 1 – n, n – 1 trên từng đường: cột trái là phân quyền, cột phải là loại, trạng thái, quy trình.

> Nhóm thứ nhất là Dự án – Công việc. Trung tâm là bảng **work_items**, lưu dự án, loại, trạng thái, việc cha, giai đoạn, người thực hiện, điểm, ngày bắt đầu và hạn, thứ tự kéo thả, và một khóa lạc quan để tránh hai người ghi đè lên nhau.

> Nhãn trên các đường nối cho biết kiểu quan hệ, đọc từ trên xuống hoặc từ trái sang phải. Một dự án có **nhiều** công việc và nhiều phân công vai trò; mỗi công việc thuộc **một** loại và **một** trạng thái; một công việc có thể có nhiều liên kết. Một quy trình gồm nhiều bước chuyển, và được gán cho từng loại công việc qua bảng ánh xạ.

> Phần phân quyền ở cột trái: một dự án có nhiều vai trò, mỗi vai trò có nhiều quyền, và mỗi phân công trỏ tới một vai trò, nên quyền luôn được tra theo đúng dự án. Cùng nhóm còn có giai đoạn, bảng, bình luận, tệp đính kèm, lịch sử thay đổi và sổ ghi công.

### Slide 21 · IV. CSDL: nhóm Trợ lý AI · 0:30

*Gợi ý thao tác:* Lần theo ba đường nối và đọc nhãn 1 – n.

> Nhóm thứ hai là trợ lý AI. Một hội thoại có **nhiều** tin nhắn, và một tin nhắn có thể kéo theo nhiều thao tác đang chờ người dùng duyệt hoặc trả lời; nhờ vậy trợ lý có thể dừng lại chờ duyệt rồi chạy tiếp. Một hội thoại cũng có thể sinh ra nhiều ký ức. Hàng dưới là bộ nhớ lâu dài, nhật ký chi phí và cài đặt người dùng. Mã người dùng ở đây là mã của Keycloak, thống nhất trên toàn hệ thống.

### Slide 22 · Phần V (slide ngăn cách) · 0:05

> Và phần cuối cùng: kết luận.

### Slide 23 · V. Kết quả, hạn chế và hướng phát triển · 1:00

*Gợi ý thao tác:* Đọc nhanh ba cột từ trái sang phải.

> **Kết quả**: nhóm em đã xây dựng được hệ thống quản lý công việc đa ngành, cấu hình theo từng dự án; phân quyền theo dự án, mặc định từ chối; có báo cáo, đóng góp và thông báo thời gian thực; tích hợp GitHub và trợ lý AI có duyệt; 632 bài kiểm thử đơn vị đạt và CI/CD tự động triển khai.

> **Hạn chế**: mô hình công việc còn cố định ba tầng, ba nhóm trạng thái, một người thực hiện; bảng công việc chưa tự cập nhật theo thời gian thực; chưa kiểm thử tự động giao diện, độ phủ dòng mới đạt 45,8%; cụm Kubernetes mới một nút và trợ lý AI phụ thuộc dịch vụ ngoài.

> **Hướng phát triển**: trợ lý chủ động nhắc việc có nguy cơ trễ; bảng thời gian thực có xử lý xung đột khi cùng sửa; thêm trạng thái hủy, tạm dừng và nhiều người thực hiện; tăng kiểm thử, tách cơ sở dữ liệu theo dịch vụ và mở rộng cụm nhiều nút.

### Slide 24 · Cảm ơn · 0:10

> Em xin cảm ơn thầy cô và hội đồng đã lắng nghe. Nhóm em sẵn sàng trả lời các câu hỏi của thầy cô.

---

*Kịch bản dựa trên nội dung và ghi chú thuyết trình của từng slide; số liệu và quy tắc nghiệp vụ lấy từ chính slide và tài liệu đồ án.*
