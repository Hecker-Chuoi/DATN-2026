# CHƯƠNG 3. ĐẶC TẢ, PHÂN TÍCH, THIẾT KẾ HỆ THỐNG

Sau khi xây dựng được các giải pháp kỹ thuật ở Chương 2, chương này tập trung vào việc đặc tả, phân tích và thiết kế toàn bộ hệ thống quản lý công việc để triển khai các giải pháp đó. Chương gồm ba phần chính: đặc tả hệ thống (yêu cầu chức năng, yêu cầu phi chức năng, actor và use case), phân tích hệ thống (kịch bản và luồng nghiệp vụ chính) và thiết kế hệ thống (kiến trúc, sơ đồ lớp, cơ sở dữ liệu, giao diện lập trình và giao diện người dùng).

Đặc biệt, chương này trình bày cách tổ chức các module chuyên biệt gồm thông báo, báo cáo tiến độ và đóng góp, dự án mẫu, tích hợp GitHub và trợ lý AI trong kiến trúc tổng thể, cùng các quyết định thiết kế cho từng module. Thuật ngữ dùng thống nhất với Chương 2.

## 3.1. Đặc tả hệ thống

### 3.1.1. Yêu cầu chức năng

**Bảng 3.1: Bảng yêu cầu chức năng**

| Mã yêu cầu | Tên tính năng | Mô tả chi tiết | Vai trò | Mức ưu tiên |
| :-: | :--- | :--- | :--- | :-: |
| FR1.1 | Đăng ký, xác thực thư điện tử | Khách tạo tài khoản; tài khoản chỉ đăng nhập được sau khi xác thực thư điện tử bằng liên kết dùng một lần | Khách vãng lai | Rất quan trọng (5) |
| FR1.2 | Đăng nhập | Đăng nhập bằng tên đăng nhập, thư điện tử hoặc tài khoản Google; giao diện tự gia hạn phiên đăng nhập | Người dùng | Rất quan trọng (5) |
| FR1.3 | Quên và đặt lại mật khẩu | Gửi liên kết đặt lại có hiệu lực 30 phút qua thư điện tử | Người dùng | Quan trọng (4) |
| FR1.4 | Xem hồ sơ cá nhân | Xem thông tin tài khoản và vai trò của mình | Người dùng | Trung bình (3) |
| FR1.5 | Quản trị người dùng | Xem, tạo, đổi vai trò, đặt lại mật khẩu và xóa người dùng | Quản trị hệ thống | Quan trọng (4) |
| FR2.1 | Quản lý không gian làm việc | Tạo, sửa, xóa mềm, khôi phục và rời không gian làm việc | Chủ sở hữu, Quản trị viên | Rất quan trọng (5) |
| FR2.2 | Quản lý thành viên và lời mời không gian | Mời thành viên, trả lời lời mời, đổi vai trò (Chủ sở hữu, Quản trị viên, Thành viên, Khách), xóa thành viên; luôn còn ít nhất một Chủ sở hữu | Chủ sở hữu, Quản trị viên | Rất quan trọng (5) |
| FR3.1 | Tạo và quản lý dự án | Tạo dự án trống hoặc từ mẫu, sửa, xóa mềm, khôi phục; chọn loại dự án (theo giai đoạn, bảng công việc liên tục, nghiệp vụ doanh nghiệp) | Thành viên không gian | Rất quan trọng (5) |
| FR3.2 | Quản lý thành viên dự án | Mời, chấp nhận lời mời, đổi vai trò, xóa thành viên; xem quyền của mình | Quản trị viên dự án | Rất quan trọng (5) |
| FR3.3 | Phân quyền theo vai trò dự án | Ba vai trò mặc định (Quản trị viên, Thành viên, Người xem) với bộ quyền định sẵn trong 15 quyền; mặc định từ chối | Quản trị viên dự án | Rất quan trọng (5) |
| FR4.1 | Quản lý công việc | Tạo, xem, sửa, xóa mềm; tìm theo mã; lọc nhiều tiêu chí; kéo thả sắp xếp | Thành viên dự án | Rất quan trọng (5) |
| FR4.2 | Loại công việc và phân cấp ba tầng | Quản lý loại công việc; phân cấp hạng mục lớn, công việc, công việc con | Quản trị viên dự án | Quan trọng (4) |
| FR4.3 | Giao và hủy giao công việc | Quản trị viên dự án giao hoặc hủy giao cho thành viên bất kỳ; thành viên tự nhận việc đang trống hoặc tự bỏ việc của mình; ghi lịch sử mọi thay đổi người thực hiện | Thành viên dự án | Rất quan trọng (5) |
| FR4.4 | Liên kết công việc | Liên kết chặn, gây ra, trùng lặp, liên quan; chặn vòng lặp phụ thuộc | Thành viên dự án | Quan trọng (4) |
| FR4.5 | Bình luận, nhắc tên, đính kèm tệp | Bình luận và trả lời bình luận, nhắc tên thành viên, đính kèm và tải tệp; bình luận, chi tiết công việc đang mở được cập nhật tức thời | Thành viên dự án | Quan trọng (4) |
| FR4.6 | Nhật ký thay đổi | Xem lịch sử từng trường thay đổi của công việc | Thành viên dự án | Quan trọng (4) |
| FR4.7 | Nhãn, thành phần, phiên bản | Gắn nhãn, thành phần, phiên bản phát hành vào công việc và lọc theo chúng | Thành viên dự án | Trung bình (3) |
| FR5.1 | Cấu hình trạng thái và quy trình | Trạng thái theo ba nhóm (Cần làm, Đang làm, Hoàn thành); bước chuyển, điều kiện, bộ kiểm tra, việc tự động sau chuyển; gán quy trình theo loại công việc | Quản trị viên dự án | Rất quan trọng (5) |
| FR5.2 | Chuyển trạng thái | Chuyển theo bước hợp lệ; lan truyền trạng thái cha–con; hoàn thành dây chuyền việc con | Thành viên dự án | Rất quan trọng (5) |
| FR6.1 | Quản lý giai đoạn | Tạo, sửa, xóa, bắt đầu, hoàn tất giai đoạn; thêm, bớt công việc | Quản trị viên dự án | Rất quan trọng (5) |
| FR6.2 | Kho việc | Xem kho việc cùng các giai đoạn trong một màn hình | Thành viên dự án | Quan trọng (4) |
| FR6.3 | Bảng tiến độ | Bảng theo giai đoạn và bảng liên tục; kéo thả đổi cột; giới hạn việc đang làm; phân làn; cấu hình cột | Thành viên dự án | Rất quan trọng (5) |
| FR7.1 | Xác nhận hoàn thành | Gửi yêu cầu "Tạm hoàn thành"; Quản trị viên dự án xác nhận hoặc từ chối; người gửi rút lại | Thành viên dự án, Quản trị viên dự án | Rất quan trọng (5) |
| FR7.2 | Quản lý đóng góp | Xem đóng góp theo thành viên, sổ ghi công; điều chỉnh thủ công; xuất tệp | Quản trị viên dự án | Quan trọng (4) |
| FR8.1 | Báo cáo tiến độ | Biểu đồ tiến độ giai đoạn, năng suất làm việc, luồng trạng thái | Thành viên dự án | Quan trọng (4) |
| FR8.2 | Theo dõi tiến độ dự án | Tỷ lệ hoàn thành, mức đúng tiến độ hay có rủi ro, việc quá hạn và sắp đến hạn, cảnh báo thành viên có nguy cơ trễ | Thành viên dự án | Quan trọng (4) |
| FR9.1 | Thư viện và dự án mẫu | Xem thư viện mẫu và bản xem trước; tùy chỉnh nhanh; tạo dự án từ mẫu | Thành viên không gian | Quan trọng (4) |
| FR9.2 | Lưu mẫu và nhân bản | Lưu dự án thành mẫu; nhân bản dự án; kiểm tra toàn vẹn mẫu | Quản trị viên dự án | Trung bình (3) |
| FR10.1 | Thông báo trong ứng dụng | Nhận thông báo thời gian thực trên chuông; xem, lọc, đánh dấu đã đọc, xóa và hoàn tác | Người dùng | Rất quan trọng (5) |
| FR10.2 | Thông báo qua thư điện tử | Gửi thư với việc quan trọng; nhắc hạn hằng ngày | Hệ thống tự động | Quan trọng (4) |
| FR10.3 | Cài đặt thông báo | Bật tắt theo nhóm và kênh; tắt tiếng từng dự án | Người dùng | Trung bình (3) |
| FR11.1 | Kết nối GitHub | Kết nối tài khoản GitHub, liên kết kho với dự án, đồng bộ Issue | Quản trị viên dự án | Quan trọng (4) |
| FR11.2 | Đồng bộ yêu cầu hợp nhất và Issue | Gắn yêu cầu hợp nhất vào công việc; tự chuyển trạng thái theo yêu cầu hợp nhất; đóng Issue khi công việc hoàn thành | Hệ thống tự động | Quan trọng (4) |
| FR12.1 | Trợ lý AI | Trò chuyện để tra cứu, tạo, sửa, giao, chuyển trạng thái công việc và xem báo cáo; thao tác ghi cần người dùng duyệt | Thành viên dự án | Trung bình (3) |
| FR12.2 | Bộ nhớ và cài đặt trợ lý | Xem, sửa, xóa bộ nhớ của trợ lý; bật tắt bộ nhớ; xem hạn mức lượt gọi mỗi ngày | Người dùng | Trung bình (3) |

### 3.1.2. Yêu cầu phi chức năng

**Bảng 3.2: Bảng yêu cầu phi chức năng**

| STT | Nhóm NFR | Yêu cầu | Mô tả chi tiết | Chỉ số đo lường (Metrics) |
| :-: | :--- | :--- | :--- | :--- |
| 1.1 | Security | Xác thực tập trung | Keycloak là nguồn duy nhất của tài khoản; mật khẩu không lưu trong dữ liệu của hệ thống | 100% API riêng tư yêu cầu mã hợp lệ |
| 1.2 | Security | Phân quyền mặc định từ chối | Ở cả không gian làm việc và dự án, thiếu thông tin thì từ chối | Người không có phân vai trong dự án không có quyền nào |
| 1.3 | Security | Bảo vệ tích hợp GitHub | Token GitHub mã hóa AES-256-GCM; tham số trao đổi OAuth ký HMAC-SHA256; sự kiện GitHub xác thực chữ ký | Không lưu token dạng rõ; sự kiện sai chữ ký bị bỏ qua |
| 2.1 | Integrity | Cấu hình dự án luôn hợp lệ | Chặn xóa hoặc đổi làm hỏng loại công việc, trạng thái, quy trình | Mỗi mức phân cấp và mỗi nhóm trạng thái luôn còn ít nhất một mục |
| 2.2 | Integrity | Nhật ký và sổ đóng góp chỉ thêm | Không có thao tác sửa, xóa trên nhật ký thay đổi và sổ ghi công | 0 thao tác sửa, xóa |
| 2.3 | Integrity | Số liệu giai đoạn đã đóng không đổi | Báo cáo đọc từ bản chụp lưu lúc đóng giai đoạn | 100% giai đoạn đã đóng có bản chụp |
| 2.4 | Integrity | Thông báo không mất, không sai | Sự kiện ghi cùng giao dịch với nghiệp vụ; khóa chống trùng ở dịch vụ thông báo | Mỗi sự kiện tạo tối đa một thông báo cho mỗi người nhận |
| 3.1 | Performance | Thông báo đến trình duyệt gần như tức thì | Tiến trình nền đẩy sự kiện lên Kafka mỗi giây, dịch vụ thông báo đẩy WebSocket ngay khi nhận | Trễ khoảng 1 giây |
| 3.2 | Performance | Kéo thả chỉ cập nhật một thẻ | Vị trí xếp hạng tính theo LexoRank nên không phải ghi lại cả danh sách | Một bản ghi mỗi lần kéo |
| 3.3 | Performance | Kho việc nạp trong một lần gọi | Màn hình kho việc lấy giai đoạn và công việc trong một yêu cầu | Một yêu cầu cho cả màn hình |
| 4.1 | Availability | Dịch vụ tạm ngừng không làm mất sự kiện | Sự kiện nằm trong hộp thư sự kiện và Kafka, được xử lý khi dịch vụ chạy lại; lỗi lặp chuyển sang hàng đợi lỗi | 0 sự kiện bị mất khi dịch vụ thông báo ngừng |
| 4.2 | Scalability | Dịch vụ chạy được nhiều bản sao | Đẩy WebSocket qua Redis Pub/Sub ở dịch vụ thông báo và dịch vụ công việc; công việc định kỳ có khóa chống chạy trùng | Đẩy đúng người nhận; công việc định kỳ chạy một lần |
| 5.1 | Usability | Giao diện tối giản, thuần Việt | Theo bộ quy chuẩn giao diện của dự án; thuật ngữ trung tính theo ngành | Một màu nhấn, không thư viện giao diện dựng sẵn |
| 5.2 | Usability | Thao tác phá hủy có xác nhận | Xóa, đóng giai đoạn có hộp xác nhận; xóa thông báo cho hoàn tác | Hoàn tác trong 5 giây |
| 6.1 | Maintainability | Cấu trúc dữ liệu có phiên bản | Cấu trúc bảng quản lý bằng công cụ chuyển đổi cấu trúc | Mọi thay đổi cấu trúc đi qua một bản chuyển đổi có số phiên bản |
| 6.2 | Maintainability | Kiểm thử đơn vị độc lập hạ tầng | Kiểm thử bằng JUnit 5, Mockito, MockMvc; không cần cơ sở dữ liệu hay Keycloak | Chạy được không cần hạ tầng |
| 7.1 | Deployability | Đóng gói và triển khai tự động | Mỗi dịch vụ đóng gói bằng Docker, chạy trên Kubernetes; quy trình CI/CD cập nhật cuốn chiếu khi có mã mới | Kiểm tra sau triển khai, lỗi thì tự quay về bản trước |
| 8.1 | Cost control | Giới hạn chi phí trợ lý AI | Hạn mức lượt gọi mô hình theo người dùng mỗi ngày; giới hạn số vòng gọi công cụ mỗi lượt | 40 lượt mỗi người mỗi ngày; tối đa 8 vòng mỗi lượt |

### 3.1.3. Xác định và mô tả các Actor

Hệ thống phục vụ năm nhóm actor, mỗi nhóm có vai trò, quyền hạn và nhu cầu sử dụng riêng. Việc phân định rõ ràng các actor giúp đảm bảo tính bảo mật và phân quyền hợp lý trong toàn bộ hệ thống. Quyền được xét ở ba phạm vi: toàn hệ thống, không gian làm việc và dự án.

a) Khách vãng lai và Người dùng

Khách vãng lai là người chưa đăng nhập. Khách xem trang giới thiệu, đăng ký tài khoản, xác thực thư điện tử, đăng nhập và lấy lại mật khẩu. Sau khi đăng nhập, khách trở thành Người dùng. Người dùng quản lý hồ sơ của mình, tạo không gian làm việc, trả lời lời mời vào không gian làm việc và dự án, nhận thông báo và dùng trợ lý AI. Mọi actor có tài khoản đều là một Người dùng; các vai trò bên dưới là sự chuyên biệt hóa của Người dùng trong từng phạm vi.

b) Quản trị hệ thống (Global Admin)

Quản trị hệ thống là người có quyền cao nhất toàn hệ thống, mang vai trò ADMIN trong máy chủ định danh và dùng trang quản trị đăng nhập riêng. Quản trị hệ thống xem, tạo, đổi vai trò, đặt lại mật khẩu và xóa người dùng. Ngoài ra, quản trị hệ thống được bỏ qua các kiểm tra quyền ở cấp dự án, và là người duy nhất chạy tay được các công việc nhắc hạn của dịch vụ thông báo.

c) Vai trò trong không gian làm việc

Không gian làm việc có bốn bậc vai trò xếp theo thứ tự quyền giảm dần. Chủ sở hữu có toàn quyền, kể cả xóa không gian làm việc và cấp quyền Chủ sở hữu cho người khác; không gian luôn còn ít nhất một Chủ sở hữu. Quản trị viên không gian làm việc quản lý thành viên, lời mời và cấu hình, đồng thời quản trị mọi dự án trong không gian. Thành viên không gian làm việc xem và tạo dự án mới; người tạo dự án trở thành Quản trị viên của dự án đó. Khách của không gian làm việc chỉ xem, không tạo được gì.

d) Vai trò trong dự án

Mỗi dự án có ba vai trò mặc định, mỗi vai trò có bộ quyền định sẵn trong 15 quyền của hệ thống. Quản trị viên dự án gồm trưởng dự án, người tạo dự án hoặc người giữ vai trò Quản trị viên: người này cấu hình loại công việc, trạng thái, quy trình, phân quyền, giai đoạn, duyệt yêu cầu hoàn thành, quản lý đóng góp và tích hợp GitHub. Thành viên dự án tạo, sửa công việc, tự nhận việc đang trống, chuyển trạng thái, bình luận và dùng trợ lý AI (mặc định chỉ Quản trị viên dự án được giao việc cho người khác); khi chuyển công việc vào nhóm Hoàn thành thì chỉ tạo được yêu cầu chờ duyệt. Người xem dự án chỉ xem nội dung dự án.

e) Hệ thống tự động và hệ thống ngoài

Hệ thống tự động gồm các tiến trình nền: tiến trình gửi sự kiện từ hộp thư sự kiện lên Kafka mỗi giây, công việc nhắc hạn lúc 08:00 mỗi ngày và công việc dọn dẹp thông báo. Các hệ thống ngoài gồm máy chủ định danh Keycloak, máy chủ thư điện tử, GitHub (cấp quyền OAuth và gửi sự kiện) và dịch vụ mô hình ngôn ngữ Claude cho trợ lý AI.

### 3.1.4. Xác định và mô tả các Use Case

Hệ thống bao gồm 16 use case chính được tổ chức thành 7 nhóm chức năng theo nghiệp vụ. Mỗi use case mô tả một tương tác hoàn chỉnh giữa actor và hệ thống nhằm đạt được một mục tiêu cụ thể. Các use case được thiết kế đảm bảo tính đầy đủ, tách biệt rõ ràng và dễ quản lý. Quan hệ giữa các actor và use case được thể hiện ở Hình 3.1, danh sách chi tiết ở Bảng 3.3.

**Hình 3.1: Biểu đồ use case tổng quan**

![Hình 3.1: Biểu đồ use case tổng quan](../img/uc_tong_quan.png)

Trong Hình 3.1, các actor kế thừa nhau theo bậc quyền: Chủ sở hữu kế thừa Quản trị viên không gian, Quản trị viên không gian kế thừa Thành viên không gian; Quản trị viên dự án kế thừa Thành viên dự án (mũi tên rỗng). Ngoài ra, mọi actor đã đăng nhập đều là một Người dùng nên có thể thực hiện UC03, UC05 (trả lời lời mời) và UC14; quan hệ này không vẽ thêm mũi tên để sơ đồ không bị rối. Nhờ kế thừa, actor cấp cao không cần nối lại các use case của actor cấp thấp. Mũi tên nét đứt «include» thể hiện use case gốc nhúng use case đích như một bước bắt buộc (UC13 nhúng UC10 vì kéo thẻ sang cột khác chính là một lần chuyển trạng thái).

**Bảng 3.3: Bảng danh sách use case trong hệ thống**

| STT | Use Case | Tác nhân | Kết quả mong đợi |
| :-: | :--- | :--- | :--- |
| **Nhóm 1: Tài khoản và quản trị hệ thống** | | | |
| UC01 | Đăng ký, xác thực thư điện tử | Khách vãng lai | Tài khoản được tạo và kích hoạt, người dùng đăng nhập được |
| UC02 | Đăng nhập, quên và đặt lại mật khẩu | Khách vãng lai | Phiên đăng nhập được thiết lập; mật khẩu được lấy lại an toàn qua thư điện tử |
| UC03 | Xem hồ sơ cá nhân | Người dùng | Người dùng xem được thông tin tài khoản của mình |
| UC04 | Quản lý người dùng hệ thống | Quản trị hệ thống | Danh sách người dùng và vai trò được duy trì chính xác, đúng quyền |
| **Nhóm 2: Không gian làm việc** | | | |
| UC05 | Quản lý không gian làm việc, thành viên và lời mời | Chủ sở hữu, Quản trị viên không gian, Người dùng | Không gian có thành viên đúng vai trò; lời mời được xử lý đúng quy trình |
| **Nhóm 3: Dự án** | | | |
| UC06 | Tạo và cấu hình dự án | Thành viên không gian, Quản trị viên dự án | Dự án mới sẵn sàng và có cấu hình hợp lệ, trống hoặc nhân bản từ mẫu |
| UC07 | Quản lý thành viên và quyền trong dự án | Quản trị viên dự án | Mỗi thành viên có đúng vai trò, chỉ thực hiện các chức năng được cấp phép |
| **Nhóm 4: Công việc** | | | |
| UC08 | Tạo, chỉnh sửa và giao công việc | Thành viên dự án | Công việc được lưu với mã mới, ghi nhật ký; người được giao nhận thông báo |
| UC09 | Liên kết công việc | Thành viên dự án | Hai công việc được nối theo quan hệ đúng, không tạo vòng lặp phụ thuộc |
| UC10 | Chuyển trạng thái và xác nhận hoàn thành | Thành viên dự án, Quản trị viên dự án | Công việc đi qua đúng quy trình; việc vào nhóm Hoàn thành được Quản trị viên xác nhận |
| UC11 | Bình luận, nhắc tên, đính kèm tệp | Thành viên dự án | Trao đổi được ghi lại trên công việc; người được nhắc tên nhận thông báo |
| **Nhóm 5: Giai đoạn và tiến độ** | | | |
| UC12 | Quản lý giai đoạn | Quản trị viên dự án | Giai đoạn được lập kế hoạch, bắt đầu và hoàn tất; số liệu được chụp lại khi đóng |
| UC13 | Bảng tiến độ và báo cáo tiến độ | Thành viên dự án | Người dùng nắm được tiến độ qua bảng và biểu đồ; thao tác trên bảng được lưu |
| **Nhóm 6: Thông báo** | | | |
| UC14 | Nhận thông báo | Người dùng, Hệ thống tự động | Thông báo hiển thị tức thì trên chuông; việc cần xử lý được đánh dấu đến khi giải quyết |
| **Nhóm 7: Tích hợp và trợ lý AI** | | | |
| UC15 | Tích hợp GitHub | Quản trị viên dự án, Hệ thống tự động | Dự án liên kết với kho; sự kiện GitHub cập nhật công việc đúng quy tắc |
| UC16 | Trò chuyện với trợ lý AI | Thành viên dự án | Người dùng tra cứu và thao tác công việc bằng ngôn ngữ tự nhiên, thao tác ghi chỉ chạy sau khi được duyệt |

### 3.1.5. Một số use case tính năng chính

Hệ thống quản lý công việc bao gồm một tập hợp lớn các chức năng nghiệp vụ, tương ứng với danh sách use case đã trình bày trong Bảng 3.3. Trong phần này, đồ án tập trung trình bày chi tiết các use case chủ chốt thông qua biểu đồ, gồm đăng ký và xác thực thư điện tử (UC01), đăng nhập, quên và đặt lại mật khẩu (UC02), tạo và cấu hình dự án (UC06), tạo, chỉnh sửa và giao công việc (UC08), liên kết công việc (UC09), chuyển trạng thái và xác nhận hoàn thành (UC10), bảng tiến độ và báo cáo tiến độ (UC13), nhận thông báo (UC14), tích hợp GitHub (UC15) và trò chuyện với trợ lý AI (UC16).

Việc lựa chọn này nhằm làm rõ các quy trình nghiệp vụ cốt lõi và xảy ra thường xuyên nhất, đặc biệt là các luồng liên quan đến quản trị dự án và công việc, quản lý đóng góp và tiến độ, thông báo và tích hợp, là trọng tâm giải quyết bài toán của đồ án.

Use case Đăng ký, xác thực thư điện tử: Khách vãng lai mở trang đăng ký và nhập tên đăng nhập, thư điện tử, mật khẩu, họ tên. Khi đăng ký, hệ thống luôn kiểm tra dữ liệu hợp lệ, kiểm tra tên đăng nhập và thư điện tử chưa được dùng, tạo tài khoản ở trạng thái chờ xác thực rồi gửi thư chứa liên kết xác thực dùng một lần qua hệ thống thư điện tử. Khách mở thư và bấm liên kết để xác thực; hệ thống kiểm tra mã còn hiệu lực rồi kích hoạt tài khoản. Nếu mã sai, hết hạn hoặc đã dùng thì khách được gửi lại thư xác thực.

**Hình 3.2: Biểu đồ use case đăng ký, xác thực thư điện tử**

![Hình 3.2: Biểu đồ use case đăng ký, xác thực thư điện tử](../img/uc01_dang_ky.png)

Use case Đăng nhập, quên và đặt lại mật khẩu: Khách vãng lai đăng nhập bằng tên đăng nhập hoặc thư điện tử và mật khẩu. Mỗi lần đăng nhập, hệ thống xác thực với máy chủ định danh và kiểm tra tài khoản đã xác thực thư. Đăng nhập bằng Google là cách thay thế (extend) và tự tạo tài khoản ở lần đầu mà không cần xác thực thư. Trong phiên, giao diện tự dùng mã gia hạn để xin mã truy cập mới. Nếu quên mật khẩu, khách nhập thư điện tử để nhận liên kết đặt lại có hiệu lực 30 phút rồi đặt mật khẩu mới.

**Hình 3.3: Biểu đồ use case đăng nhập, quên và đặt lại mật khẩu**

![Hình 3.3: Biểu đồ use case đăng nhập, quên và đặt lại mật khẩu](../img/uc02_dang_nhap.png)

Use case Tạo và cấu hình dự án: Thành viên không gian làm việc chọn tạo dự án theo hai cách là dự án trống hoặc dự án từ mẫu, trong đó cả hai đều là dạng cụ thể của use case Tạo dự án. Tạo từ mẫu luôn xem trước mẫu, kiểm tra toàn vẹn mẫu, nhân bản dự án trong một giao dịch, dời mọi mốc thời gian theo ngày bắt đầu mới và kiểm tra toàn vẹn kết quả; bước tùy chỉnh nhanh trước khi tạo là tùy chọn (extend). Sau khi tạo, Quản trị viên dự án cấu hình loại công việc, trạng thái và quy trình; mỗi lần cấu hình, hệ thống đều kiểm tra ràng buộc để giữ cấu hình hợp lệ.

**Hình 3.4: Biểu đồ use case tạo và cấu hình dự án**

![Hình 3.4: Biểu đồ use case tạo và cấu hình dự án](../img/uc06_tao_du_an.png)

Use case Tạo, chỉnh sửa và giao công việc: Thành viên dự án mở kho việc hoặc bảng tiến độ rồi tạo công việc. Mỗi lần tạo, hệ thống kiểm tra quyền và quan hệ cha–con theo ba tầng, cấp mã công việc, đặt trạng thái khởi tạo và ghi nhật ký; tạo công việc con ngay trong công việc cha là một dạng mở rộng. Khi chỉnh sửa, từng trường thay đổi được ghi vào nhật ký; nếu hai người cùng sửa một thẻ thì hệ thống báo xung đột. Khi giao việc, hệ thống kiểm tra người được giao thuộc dự án, ghi lịch sử người thực hiện và gửi thông báo; hủy giao và kéo thả đổi thứ tự là các thao tác mở rộng.

**Hình 3.5: Biểu đồ use case tạo, chỉnh sửa và giao công việc**

![Hình 3.5: Biểu đồ use case tạo, chỉnh sửa và giao công việc](../img/uc08_tao_cong_viec.png)

Use case Liên kết công việc: Thành viên dự án mở công việc nguồn, chọn Thêm liên kết rồi chọn loại liên kết và công việc đích. Hệ thống luôn kiểm tra điều kiện hợp lệ và ghi nhật ký ở cả hai công việc. Với liên kết chặn hoặc gây ra, hệ thống kiểm tra thêm vòng lặp phụ thuộc; liên kết chặn còn báo cho người thực hiện việc bị chặn; liên kết trùng lặp đưa việc nguồn sang Hoàn thành theo đúng quy tắc xác nhận của use case Chuyển trạng thái. Thành viên cũng có thể xem liên kết hai chiều và gỡ liên kết.

**Hình 3.6: Biểu đồ use case liên kết công việc**

![Hình 3.6: Biểu đồ use case liên kết công việc](../img/uc09_lien_ket.png)

Use case Chuyển trạng thái và xác nhận hoàn thành: Thành viên dự án xem các bước chuyển hợp lệ rồi chọn một bước. Mỗi lần chuyển, hệ thống kiểm tra điều kiện chuyển (bộ kiểm tra, việc chặn, việc con, giới hạn việc đang làm), chạy việc tự động sau chuyển, lan truyền lên việc cha và ghi sổ đóng góp. Khi đích thuộc nhóm Hoàn thành mà người thực hiện không phải Quản trị viên dự án, hệ thống tạo yêu cầu "Tạm hoàn thành" và giữ nguyên trạng thái; người gửi có thể rút lại yêu cầu. Quản trị viên dự án xác nhận hoặc từ chối; xác nhận thì hệ thống chạy lại bước chuyển đã lưu, ghi điểm cho người thực hiện và báo cho người gửi.

**Hình 3.7: Biểu đồ use case chuyển trạng thái và xác nhận hoàn thành**

![Hình 3.7: Biểu đồ use case chuyển trạng thái và xác nhận hoàn thành](../img/uc10_chuyen_trang_thai.png)

Use case Bảng tiến độ và báo cáo tiến độ: Thành viên dự án mở bảng tiến độ để xem thẻ theo cột; lọc, chia phân làn và kéo thẻ là các thao tác mở rộng, trong đó kéo thẻ sang cột khác nhúng use case Chuyển trạng thái. Trang báo cáo luôn dựng biểu đồ tiến độ giai đoạn, năng suất làm việc và luồng trạng thái; số liệu lấy từ bản chụp lưu lúc đóng nếu giai đoạn đã đóng, hoặc phát lại nhật ký thay đổi nếu giai đoạn đang chạy. Phần đóng góp theo thành viên là tùy chọn.

**Hình 3.8: Biểu đồ use case bảng tiến độ và báo cáo tiến độ**

![Hình 3.8: Biểu đồ use case bảng tiến độ và báo cáo tiến độ](../img/uc13_bang_tien_do.png)

Use case Nhận thông báo: Hệ thống tự động ghi sự kiện cùng giao dịch với nghiệp vụ, vận chuyển qua Kafka và lưu thông báo cho người nhận; công việc nhắc hạn chạy lúc 08:00 mỗi ngày. Với việc quan trọng, hệ thống gửi thêm thư điện tử. Người dùng xem thông báo trên chuông, đánh dấu đã đọc, lọc theo nhóm, đọc tất cả, xóa (hoàn tác trong 5 giây) và cài đặt bật tắt theo nhóm, kênh hoặc tắt tiếng từng dự án.

**Hình 3.9: Biểu đồ use case nhận thông báo**

![Hình 3.9: Biểu đồ use case nhận thông báo](../img/uc14_thong_bao.png)

Use case Tích hợp GitHub: Quản trị viên dự án kết nối GitHub bằng cách cấp quyền OAuth, lưu token đã mã hóa, chọn kho, nhánh chính và các tùy chọn tự động; đồng bộ Issue là tùy chọn. Khi lập trình viên mở yêu cầu hợp nhất có chứa mã công việc, hệ thống xác thực chữ ký sự kiện rồi gắn yêu cầu vào công việc và có thể chuyển sang đang xem xét. Khi yêu cầu được gộp vào nhánh chính kèm từ khóa đóng việc, công việc được hoàn thành theo quy tắc xác nhận; ngược lại, khi công việc hoàn thành thì Issue tương ứng được đóng.

**Hình 3.10: Biểu đồ use case tích hợp GitHub**

![Hình 3.10: Biểu đồ use case tích hợp GitHub](../img/uc15_github.png)

Use case Trò chuyện với trợ lý AI: Thành viên dự án gửi câu hỏi cho trợ lý; mỗi lượt, hệ thống kiểm tra hạn mức ngày và nạp ngữ cảnh trang (không gian, dự án, công việc đang mở). Trợ lý tự gọi các công cụ tra cứu và chạy ngay; các thao tác ghi như tạo, sửa, giao, chuyển trạng thái, bình luận, liên kết chỉ được thực hiện sau khi người dùng duyệt thẻ xác nhận. Khi thiếu thông tin, trợ lý hỏi ngược lại người dùng. Người dùng còn quản lý bộ nhớ, cài đặt và hội thoại của trợ lý. Mô hình ngôn ngữ là hệ thống ngoài.

**Hình 3.11: Biểu đồ use case trò chuyện với trợ lý AI**

![Hình 3.11: Biểu đồ use case trò chuyện với trợ lý AI](../img/uc16_tro_ly_ai.png)

## 3.2. Phân tích hệ thống

### 3.2.1. Một số kịch bản chính

Các kịch bản dưới đây mô tả chi tiết từng bước tương tác giữa người dùng và hệ thống trong tám use case quan trọng. Dữ liệu trong kịch bản (tên người dùng, mã dự án, tiêu đề công việc) chỉ mang tính minh họa.

a, Kịch bản chuẩn Khách đăng ký tài khoản và xác thực thư điện tử:

**Bảng 3.4: Bảng mô tả kịch bản Khách đăng ký tài khoản và xác thực thư điện tử**

| Scenario | Khách đăng ký tài khoản và xác thực thư điện tử |
| :--- | :--- |
| Actor | Khách vãng lai |
| Precondition | - Khách chưa có tài khoản trong hệ thống.<br>- Khách có địa chỉ thư điện tử nhận được thư.<br>- Dịch vụ định danh và hệ thống thư điện tử đang hoạt động. |
| Main Event | 1. Khách Nguyễn Văn An mở trang đăng ký của hệ thống.<br>2. Hệ thống hiển thị biểu mẫu gồm tên đăng nhập, thư điện tử, mật khẩu và họ tên.<br>3. An nhập tên đăng nhập "an.nguyen", thư điện tử "an.nguyen@example.com", mật khẩu và họ tên "Nguyễn Văn An" rồi bấm "Đăng ký".<br>4. Hệ thống kiểm tra dữ liệu hợp lệ, tên đăng nhập và thư điện tử chưa được dùng.<br>5. Hệ thống tạo tài khoản ở trạng thái chờ xác thực (chưa đăng nhập được) và gửi thư chứa liên kết xác thực dùng một lần.<br>6. Hệ thống thông báo "Đăng ký thành công, vui lòng kiểm tra thư điện tử".<br>7. An mở thư và bấm vào liên kết xác thực.<br>8. Hệ thống kiểm tra mã còn hiệu lực, kích hoạt tài khoản và hiển thị "Xác thực thành công".<br>9. An chuyển sang trang đăng nhập và đăng nhập được. |
| Exception | 4.1: Dữ liệu không hợp lệ: hệ thống báo lỗi từng trường và giữ nguyên biểu mẫu.<br>4.2: Tên đăng nhập hoặc thư điện tử đã tồn tại: hệ thống báo lỗi, không tạo tài khoản.<br>5.1: Gửi thư thất bại: tài khoản vẫn được tạo, lỗi chỉ ghi nhật ký; An dùng chức năng gửi lại thư xác thực.<br>8.1: Mã xác thực sai, hết hạn hoặc đã dùng: hệ thống báo lỗi và cho gửi lại thư xác thực.<br>9.1: Đăng nhập khi chưa xác thực thư: hệ thống từ chối và nhắc xác thực thư điện tử. |

b, Kịch bản chuẩn Thành viên tạo dự án từ mẫu:

**Bảng 3.5: Bảng mô tả kịch bản Thành viên tạo dự án từ mẫu**

| Scenario | Thành viên không gian làm việc tạo dự án từ mẫu |
| :--- | :--- |
| Actor | Thành viên không gian làm việc |
| Precondition | - Người dùng đã đăng nhập và có bậc Thành viên trở lên trong không gian làm việc.<br>- Thư viện mẫu có ít nhất một mẫu hợp lệ. |
| Main Event | 1. Hệ thống đang có người dùng Trần Thị Bình đã đăng nhập, đang ở không gian làm việc "Chuỗi cà phê".<br>2. Bình bấm "Tạo dự án" và chuyển sang tab chọn mẫu.<br>3. Hệ thống hiển thị thư viện mẫu theo nhóm; Bình chọn một mẫu dành cho cửa hàng F&B.<br>4. Hệ thống dựng bản xem trước gồm tổng quan, trạng thái và quy trình, giai đoạn và công việc, phân quyền, cùng kết quả kiểm tra toàn vẹn của mẫu.<br>5. Bình tùy chỉnh nhanh: đổi tên một trạng thái, đổi tên một giai đoạn và bỏ hai công việc không cần; các tùy chỉnh được giữ lại khi Bình quay lại xem mẫu.<br>6. Bình nhập tên "Cửa hàng Phố Cổ", mã dự án "CAFE", ngày bắt đầu và bấm "Tạo dự án".<br>7. Hệ thống tính độ dời ngày so với mốc gốc của mẫu, nhân bản dự án trong một giao dịch, áp các tùy chỉnh, dời mọi mốc thời gian và đặt lại tiến độ công việc.<br>8. Hệ thống kiểm tra toàn vẹn kết quả, báo số bản ghi đã tạo và chuyển Bình vào dự án mới; Bình là Quản trị viên của dự án này. |
| Exception | 4.1: Mẫu có lỗi toàn vẹn: hệ thống khóa nút dùng mẫu.<br>6.1: Mã dự án trùng hoặc không hợp lệ, ngày kết thúc trước ngày bắt đầu: hệ thống báo lỗi, giữ nguyên biểu mẫu.<br>7.1: Lỗi giữa chừng khi nhân bản: hệ thống hoàn tác toàn bộ giao dịch, không để dự án dở dang.<br>8.1: Kết quả không qua kiểm tra toàn vẹn: hệ thống báo lỗi và không đưa dự án vào sử dụng. |

c, Kịch bản chuẩn Thành viên tạo và giao công việc:

**Bảng 3.6: Bảng mô tả kịch bản Thành viên tạo và giao công việc**

| Scenario | Thành viên dự án tạo và giao công việc |
| :--- | :--- |
| Actor | Thành viên dự án |
| Precondition | - Người dùng là thành viên dự án và có quyền tạo công việc.<br>- Muốn giao cho người khác thì có thêm quyền giao việc (mặc định chỉ Quản trị viên dự án; trong kịch bản này Cường có quyền đó), người được giao thuộc dự án. |
| Main Event | 1. Hệ thống đang có thành viên Lê Văn Cường đã đăng nhập và đang mở bảng tiến độ của dự án "CAFE".<br>2. Cường bấm "Tạo công việc".<br>3. Hệ thống hiển thị biểu mẫu tạo công việc.<br>4. Cường chọn loại "Task", nhập tiêu đề "Nhập thực đơn mùa hè", mức ưu tiên cao, hạn chót và chọn giai đoạn đang chạy.<br>5. Hệ thống kiểm tra quyền tạo và quan hệ cha–con theo ma trận ba tầng.<br>6. Hệ thống cấp mã "CAFE-12", đặt trạng thái khởi tạo (trạng thái đầu của nhóm Cần làm), xếp thẻ vào cuối danh sách, lưu và ghi nhật ký.<br>7. Cường chọn người thực hiện là Phạm Thị Dung.<br>8. Hệ thống kiểm tra Dung thuộc dự án và Cường có quyền giao việc, lưu và ghi lịch sử người thực hiện.<br>9. Hệ thống ghi sự kiện cùng giao dịch; Dung nhận thông báo "được giao việc CAFE-12" trên chuông. |
| Exception | 4.1: Thiếu tiêu đề hoặc tiêu đề quá 500 ký tự: hệ thống báo lỗi.<br>5.1: Hạng mục lớn có cha; công việc con không có cha hoặc cha không phải công việc mức 0; cha khác dự án hoặc đã xóa: hệ thống từ chối kèm lý do.<br>5.2: Thiếu quyền tạo: hệ thống từ chối.<br>8.1: Giao cho người ngoài dự án, hoặc giao cho người khác khi thiếu quyền giao việc: hệ thống từ chối.<br>8.2: Hai người cùng sửa một thẻ: hệ thống báo xung đột và giao diện tải lại thẻ. |

d, Kịch bản chuẩn Chuyển trạng thái và xác nhận hoàn thành:

**Bảng 3.7: Bảng mô tả kịch bản Chuyển trạng thái và xác nhận hoàn thành**

| Scenario | Thành viên chuyển công việc sang Hoàn thành và Quản trị viên xác nhận |
| :--- | :--- |
| Actor | Thành viên dự án, Quản trị viên dự án |
| Precondition | - Công việc đang ở nhóm Đang làm và quy trình có bước chuyển sang nhóm Hoàn thành.<br>- Công việc không còn việc chặn hoặc việc con chưa xong.<br>- Công việc không thuộc giai đoạn đã đóng. |
| Main Event | 1. Hệ thống đang có thành viên Phạm Thị Dung mở chi tiết công việc "CAFE-12" ở trạng thái "Đang làm".<br>2. Hệ thống liệt kê các bước chuyển hợp lệ từ trạng thái hiện tại, đã lọc theo điều kiện.<br>3. Dung chọn bước chuyển "Hoàn thành".<br>4. Hệ thống kiểm tra bộ kiểm tra, việc chặn chưa xong, việc con chưa xong và giới hạn việc đang làm của cột đích.<br>5. Vì đích thuộc nhóm Hoàn thành và Dung không phải Quản trị viên dự án, hệ thống tạo yêu cầu "Tạm hoàn thành", giữ nguyên trạng thái và gửi thông báo cho Quản trị viên.<br>6. Quản trị viên Hoàng Văn Em mở danh sách yêu cầu chờ duyệt và xem yêu cầu của Dung.<br>7. Em bấm "Xác nhận".<br>8. Hệ thống chạy lại bước chuyển đã lưu, đưa công việc sang "Hoàn thành", chạy việc tự động, ghi nhật ký, lan truyền lên việc cha và ghi điểm cho người thực hiện (tính trễ hạn theo ngày gửi).<br>9. Hệ thống báo cho Dung rằng yêu cầu đã được xác nhận. |
| Exception | 2.1: Không có bước chuyển hợp lệ: hệ thống báo quy trình không có đường đi.<br>4.1: Còn việc chặn hoặc việc con chưa xong, thiếu thông tin bắt buộc: hệ thống từ chối kèm lý do.<br>4.2: Cột đích đã đạt giới hạn việc đang làm: hệ thống chặn thẻ đi vào.<br>7.1: Em bấm "Từ chối" kèm lý do: công việc giữ nguyên, Dung nhận thông báo.<br>7.2: Dung hoặc Quản trị viên rút lại yêu cầu; yêu cầu cũng tự hủy nếu trạng thái công việc bị đổi trước khi được duyệt.<br>7.3: Người xác nhận không phải Quản trị viên dự án: hệ thống từ chối.<br>8.1: Quy trình không còn đường tới Hoàn thành: hệ thống báo lỗi, đề nghị từ chối hoặc chỉnh quy trình. |

e, Kịch bản chuẩn Liên kết công việc:

**Bảng 3.8: Bảng mô tả kịch bản Liên kết công việc**

| Scenario | Thành viên dự án liên kết hai công việc |
| :--- | :--- |
| Actor | Thành viên dự án |
| Precondition | - Hai công việc cùng tồn tại và chưa bị xóa.<br>- Người dùng là thành viên dự án. |
| Main Event | 1. Hệ thống đang có thành viên Lê Văn Cường mở công việc "CAFE-13: Thiết kế menu mới".<br>2. Cường chọn "Thêm liên kết".<br>3. Hệ thống hiển thị biểu mẫu chọn loại liên kết và công việc đích.<br>4. Cường chọn loại "chặn tiến độ của" và công việc đích "CAFE-12".<br>5. Hệ thống kiểm tra các điều kiện hợp lệ: không tự liên kết, không với việc đã xóa, không giữa cha và con ruột, không chặn trực tiếp giữa hạng mục lớn và công việc con, liên kết chưa tồn tại.<br>6. Với liên kết chặn, hệ thống tìm đường đi từ đích về nguồn trong các liên kết đã có và không thấy vòng lặp.<br>7. Hệ thống lưu một liên kết, ghi nhật ký ở cả hai công việc.<br>8. Hệ thống hiển thị liên kết theo chiều tương ứng: "chặn tiến độ của" ở CAFE-13 và "bị chặn tiến độ bởi" ở CAFE-12.<br>9. Hệ thống thông báo cho người thực hiện công việc bị chặn. |
| Exception | 5.1: Vi phạm một điều kiện hợp lệ: hệ thống từ chối kèm lý do.<br>6.1: Liên kết tạo vòng lặp (ví dụ CAFE-1 chặn CAFE-2, CAFE-2 chặn CAFE-3, thêm CAFE-3 chặn CAFE-1): hệ thống từ chối và báo chu trình CAFE-1 → CAFE-2 → CAFE-3 → CAFE-1.<br>7.1: Liên kết "trùng lặp": việc nguồn chuyển sang Hoàn thành với kết quả "Trùng lặp"; nếu người thao tác không phải Quản trị viên thì chỉ tạo yêu cầu "Tạm hoàn thành". |

f, Kịch bản chuẩn Tích hợp GitHub:

**Bảng 3.9: Bảng mô tả kịch bản Tích hợp GitHub**

| Scenario | Quản trị viên kết nối GitHub và đồng bộ yêu cầu hợp nhất |
| :--- | :--- |
| Actor | Quản trị viên dự án, Lập trình viên |
| Precondition | - Người dùng là Quản trị viên dự án và có tài khoản GitHub.<br>- Hệ thống đã được đăng ký ứng dụng OAuth và có địa chỉ nhận sự kiện. |
| Main Event | 1. Hệ thống đang có Quản trị viên Hoàng Văn Em mở tab GitHub của dự án "CAFE".<br>2. Em bấm "Kết nối với GitHub".<br>3. Hệ thống chuyển sang trang cấp quyền của GitHub kèm tham số trao đổi được ký.<br>4. Em đồng ý cấp quyền; GitHub trả về hệ thống.<br>5. Hệ thống kiểm tra tham số, đổi lấy token và lưu đã mã hóa.<br>6. Em chọn kho, nhánh chính và các tùy chọn tự động (tự chuyển sang đang xem xét, tự đóng khi gộp, đóng Issue khi hoàn thành, từ khóa đóng việc).<br>7. Hệ thống đăng ký kênh nhận sự kiện kèm khóa bí mật và đồng bộ các Issue đang mở về làm công việc.<br>8. Lập trình viên mở yêu cầu hợp nhất có tên nhánh "CAFE-12-thuc-don"; hệ thống xác thực chữ ký sự kiện, gắn yêu cầu vào công việc CAFE-12 và chuyển sang đang xem xét.<br>9. Lập trình viên gộp yêu cầu vào nhánh chính, mô tả có từ khóa "Closes CAFE-12".<br>10. Hệ thống chuyển công việc sang Hoàn thành theo quy tắc xác nhận và đóng Issue tương ứng trên GitHub. |
| Exception | 4.1: Tham số trao đổi sai người hoặc sai dự án: hệ thống từ chối.<br>8.1: Sự kiện sai chữ ký: hệ thống bỏ qua.<br>8.2: Yêu cầu hợp nhất vào nhánh khác nhánh chính: chỉ gắn liên kết, không đổi trạng thái.<br>10.1: Gộp không có từ khóa đóng việc: giữ nguyên trạng thái (tránh hoàn thành sớm khi việc cần nhiều yêu cầu hợp nhất).<br>10.2: Người thao tác trên GitHub chưa liên kết tài khoản, hoặc không có bước chuyển phù hợp: chỉ cập nhật liên kết.<br>10.3: Người thao tác không phải Quản trị viên: chỉ tạo yêu cầu "Tạm hoàn thành". |

g, Kịch bản chuẩn Nhận thông báo:

**Bảng 3.10: Bảng mô tả kịch bản Nhận thông báo**

| Scenario | Người dùng nhận thông báo được giao việc |
| :--- | :--- |
| Actor | Người dùng, Hệ thống tự động |
| Precondition | - Người dùng đã đăng nhập và trình duyệt đã kết nối kênh thời gian thực.<br>- Dịch vụ công việc, Kafka và dịch vụ thông báo đang hoạt động. |
| Main Event | 1. Hệ thống đang có Phạm Thị Dung đã đăng nhập và đang mở bảng tiến độ.<br>2. Lê Văn Cường giao công việc "CAFE-12" cho Dung.<br>3. Hệ thống ghi sự kiện "được giao việc" cùng giao dịch với việc giao.<br>4. Tiến trình nền đẩy sự kiện lên Kafka (mỗi giây).<br>5. Dịch vụ thông báo bỏ người thao tác, áp cài đặt cá nhân của Dung, dựng nội dung tiếng Việt, lưu thông báo và bỏ trùng.<br>6. Hệ thống đẩy thông báo tới trình duyệt của Dung; số trên chuông tăng ngay mà không cần tải lại trang.<br>7. Dung mở bảng thông báo và bấm vào thông báo mới.<br>8. Hệ thống đánh dấu đã đọc và chuyển Dung tới công việc CAFE-12. |
| Exception | 3.1: Dịch vụ thông báo hoặc Kafka tạm ngừng: sự kiện chờ trong hộp thư và được xử lý khi chạy lại, không mất.<br>5.1: Sự kiện giao lặp: hệ thống bỏ qua nhờ khóa chống trùng.<br>5.2: Dung đã tắt thông báo nhóm này hoặc tắt tiếng dự án: hệ thống không tạo thông báo (trừ loại bắt buộc).<br>6.1: Mất kết nối kênh thời gian thực: giao diện hiện "đang kết nối lại" và tự nối lại.<br>8.1: Công việc được nhắc đến không còn tồn tại: hệ thống báo không tìm thấy. |

h, Kịch bản chuẩn Trò chuyện với trợ lý AI:

**Bảng 3.11: Bảng mô tả kịch bản Trò chuyện với trợ lý AI**

| Scenario | Thành viên hỏi trợ lý AI và giao việc qua trợ lý |
| :--- | :--- |
| Actor | Thành viên dự án |
| Precondition | - Người dùng đã đăng nhập và đang ở trang dự án.<br>- Người dùng chưa dùng hết hạn mức lượt gọi trong ngày (mặc định 40 lượt).<br>- Dịch vụ mô hình ngôn ngữ đang hoạt động.<br>- Cường có quyền giao việc (mặc định chỉ Quản trị viên dự án). |
| Main Event | 1. Hệ thống đang có thành viên Lê Văn Cường mở khung trợ lý AI trong dự án "CAFE".<br>2. Cường nhập "Liệt kê các việc của tôi đang quá hạn".<br>3. Giao diện gửi câu hỏi kèm ngữ cảnh trang (không gian, dự án, múi giờ); hệ thống kiểm tra hạn mức ngày, nạp lịch sử và bộ nhớ.<br>4. Trợ lý gọi công cụ tra cứu công việc của Cường; công cụ chạy ngay và có kiểm tra quyền như thao tác thủ công.<br>5. Hệ thống truyền câu trả lời về giao diện theo từng phần, liệt kê các công việc quá hạn.<br>6. Cường nhập "Giao CAFE-12 cho Dung".<br>7. Trợ lý chuẩn bị thao tác giao việc; vì là thao tác ghi, hệ thống dừng lại và hiện thẻ xác nhận nêu rõ thao tác.<br>8. Cường bấm "Duyệt".<br>9. Hệ thống gọi dịch vụ công việc thực hiện việc giao qua các quy tắc nghiệp vụ sẵn có; Dung nhận thông báo.<br>10. Trợ lý báo kết quả; hệ thống lưu hội thoại và ghi lượng sử dụng. |
| Exception | 3.1: Hết hạn mức ngày: hệ thống từ chối và báo hết lượt.<br>4.1: Trợ lý thiếu thông tin (ví dụ có hai người tên Dung): trợ lý hỏi ngược, hội thoại tạm dừng chờ Cường trả lời.<br>8.1: Cường từ chối thẻ xác nhận: thao tác không được thực hiện.<br>9.1: Thiếu quyền hoặc vi phạm quy tắc nghiệp vụ: dịch vụ công việc từ chối, trợ lý báo lý do.<br>10.1: Một lượt xử lý quá 8 vòng gọi công cụ: hệ thống tạm dừng và mời Cường hỏi tiếp. |

### 3.2.2. Phân tích luồng nghiệp vụ chính

Phần này phân tích các luồng nghiệp vụ chính bằng biểu đồ hoạt động có làn (swimlane): mỗi làn là một tác nhân, các hoạt động của người dùng và của hệ thống được tách biệt rõ ràng.

**Luồng đăng ký, xác thực thư điện tử**

**Hình 3.12: Biểu đồ hoạt động quy trình đăng ký, xác thực thư điện tử**

![Hình 3.12: Biểu đồ hoạt động quy trình đăng ký, xác thực thư điện tử](../img/hd_dang_ky.png)

Quy trình đăng ký, xác thực thư điện tử như sau. Đầu tiên, khách nhập tên đăng nhập, thư điện tử, mật khẩu, họ tên. Hệ thống kiểm tra dữ liệu hợp lệ và tên đăng nhập, thư điện tử chưa được dùng. Tiếp theo, hệ thống tạo tài khoản ở trạng thái chờ xác thực. Hệ thống gửi thư chứa liên kết xác thực dùng một lần. Sau đó, khách mở thư và bấm liên kết. Hệ thống kiểm tra mã còn hiệu lực và kích hoạt tài khoản. Cuối cùng, hệ thống thông báo xác thực thành công, khách đăng nhập được. Quy trình kết thúc. Nếu mã sai, hết hạn hoặc đã dùng thì hệ thống báo lỗi và cho gửi lại thư xác thực.

**Luồng đăng nhập, quên và đặt lại mật khẩu**

**Hình 3.13: Biểu đồ hoạt động quy trình đăng nhập**

![Hình 3.13: Biểu đồ hoạt động quy trình đăng nhập](../img/hd_dang_nhap.png)

Quy trình đăng nhập như sau. Đầu tiên, khách nhập tên đăng nhập hoặc thư điện tử và mật khẩu. Hệ thống xác thực với máy chủ định danh và kiểm tra tài khoản đã xác thực thư. Tiếp theo, hệ thống cấp mã truy cập, mã gia hạn và lưu mã truy cập vào cookie chỉ gửi qua giao thức web. Giao diện chuyển tới danh sách không gian làm việc. Mã hết hạn thì giao diện tự dùng mã gia hạn xin mã mới. Ngoài ra, khách có thể bấm đăng nhập bằng Google. Hệ thống chuyển sang Google, nhận kết quả, tự tạo tài khoản nếu là lần đầu rồi cấp phiên. Khi quên mật khẩu, khách nhập thư điện tử. Hệ thống gửi liên kết đặt lại có hiệu lực 30 phút; khách mở liên kết và nhập mật khẩu mới, hệ thống cập nhật mật khẩu và yêu cầu đăng nhập lại; quy trình kết thúc. Sai thông tin hoặc tài khoản chưa xác thực thì hệ thống từ chối kèm lý do.

**Luồng tạo dự án từ mẫu**

**Hình 3.14: Biểu đồ hoạt động quy trình tạo dự án từ mẫu**

![Hình 3.14: Biểu đồ hoạt động quy trình tạo dự án từ mẫu](../img/hd_tao_du_an.png)

Quy trình tạo dự án từ mẫu như sau. Đầu tiên, thành viên chọn tạo dự án và chọn một mẫu. Hệ thống hiển thị bản xem trước và kết quả kiểm tra toàn vẹn của mẫu. Tiếp theo, thành viên đổi tên trạng thái, loại công việc; đổi tên hoặc bỏ giai đoạn, công việc. Hệ thống ghi nhớ các tùy chỉnh trên giao diện. Sau đó, thành viên nhập tên, mã dự án, ngày bắt đầu và bấm tạo. Hệ thống tính độ dời ngày so với mốc gốc của mẫu. Tiếp theo, hệ thống nhân bản trong một giao dịch, áp tùy chỉnh, dời mọi mốc thời gian và đặt lại tiến độ công việc. Hệ thống kiểm tra toàn vẹn kết quả. Cuối cùng, hệ thống báo số bản ghi đã tạo và chuyển vào dự án mới. Lỗi giữa chừng thì hệ thống hoàn tác toàn bộ. Sau khi tạo, quản trị viên dự án cấu hình loại công việc, trạng thái, bước chuyển; hệ thống kiểm tra ràng buộc (không xóa loại hoặc trạng thái cuối cùng của mức hoặc nhóm, không xóa mục đang có việc dùng) rồi lưu hoặc từ chối kèm lý do; quy trình kết thúc.

**Luồng tạo và giao công việc**

**Hình 3.15: Biểu đồ hoạt động quy trình tạo và giao công việc**

![Hình 3.15: Biểu đồ hoạt động quy trình tạo và giao công việc](../img/hd_tao_cong_viec.png)

Quy trình tạo và giao công việc như sau. Đầu tiên, thành viên chọn loại và nhập tiêu đề cùng các thuộc tính (mô tả, ưu tiên, điểm, hạn, cha, giai đoạn, nhãn). Hệ thống kiểm tra quyền tạo và quan hệ cha–con theo ma trận ba tầng. Tiếp theo, hệ thống cấp mã công việc, đặt trạng thái khởi tạo, xếp thẻ vào cuối danh sách. Hệ thống lưu và ghi nhật ký. Sau đó, người có quyền giao việc chọn người thực hiện (thành viên thường chỉ tự nhận việc đang trống). Hệ thống kiểm tra quyền giao việc và người được giao thuộc dự án, rồi lưu và ghi lịch sử người thực hiện. Tiếp theo, hệ thống ghi sự kiện cùng giao dịch để báo cho người được giao. Ngoài ra, thành viên sửa thuộc tính. Hệ thống ghi từng trường thay đổi vào nhật ký; hai người cùng sửa một thẻ thì hệ thống báo xung đột và giao diện tải lại. Quy trình kết thúc.

**Luồng liên kết công việc**

**Hình 3.16: Biểu đồ hoạt động quy trình liên kết công việc**

![Hình 3.16: Biểu đồ hoạt động quy trình liên kết công việc](../img/hd_lien_ket.png)

Quy trình liên kết công việc như sau. Đầu tiên, thành viên mở công việc nguồn, chọn thêm liên kết, chọn loại và công việc đích. Hệ thống kiểm tra điều kiện hợp lệ (không tự liên kết, không với việc đã xóa, không giữa cha và con ruột, không chặn trực tiếp giữa hạng mục lớn và công việc con, chưa tồn tại). Tiếp theo, với liên kết chặn hoặc gây ra, hệ thống tìm đường đi từ đích về nguồn trong các liên kết đã có. Nếu có đường đi thì hệ thống từ chối và báo chu trình. Sau đó, nếu không có đường đi, hệ thống lưu một liên kết và ghi nhật ký ở cả hai công việc. Cuối cùng, hệ thống hiển thị liên kết theo chiều tương ứng ở mỗi công việc và, với liên kết chặn, báo cho người thực hiện việc bị chặn. Quy trình kết thúc. Với liên kết trùng lặp, hệ thống còn chuyển việc nguồn sang Hoàn thành hoặc tạo yêu cầu "Tạm hoàn thành".

**Luồng chuyển trạng thái và xác nhận hoàn thành**

**Hình 3.17: Biểu đồ hoạt động quy trình chuyển trạng thái và xác nhận hoàn thành**

![Hình 3.17: Biểu đồ hoạt động quy trình chuyển trạng thái và xác nhận hoàn thành](../img/hd_chuyen_trang_thai.png)

Quy trình chuyển trạng thái và xác nhận hoàn thành như sau. Đầu tiên, thành viên mở chi tiết công việc hoặc kéo thẻ sang cột khác. Hệ thống liệt kê các bước chuyển hợp lệ từ trạng thái hiện tại, đã lọc theo điều kiện. Tiếp theo, thành viên chọn một bước. Hệ thống kiểm tra bộ kiểm tra, việc chặn chưa xong, việc con chưa xong, giới hạn việc đang làm của cột đích. Sau đó, nếu đích không phải nhóm Hoàn thành, hoặc người dùng là quản trị viên, hệ thống đổi trạng thái, chạy các việc tự động sau chuyển, ghi nhật ký, lan truyền lên việc cha, ghi sổ đóng góp và gửi thông báo. Tiếp theo, nếu đích là nhóm Hoàn thành và người dùng không phải quản trị viên, hệ thống tạo yêu cầu "Tạm hoàn thành", giữ nguyên trạng thái và báo cho quản trị viên. Sau đó, quản trị viên xem danh sách chờ và chọn Xác nhận hoặc Từ chối. Với Xác nhận, hệ thống chạy lại bước chuyển, đưa việc sang Hoàn thành và ghi điểm cho người thực hiện; với Từ chối, hệ thống giữ nguyên công việc. Cuối cùng, hệ thống báo cho người gửi yêu cầu. Quy trình kết thúc.

**Luồng bảng tiến độ và báo cáo tiến độ**

**Hình 3.18: Biểu đồ hoạt động quy trình bảng tiến độ và báo cáo tiến độ**

![Hình 3.18: Biểu đồ hoạt động quy trình bảng tiến độ và báo cáo tiến độ](../img/hd_bao_cao.png)

Quy trình bảng tiến độ và báo cáo tiến độ như sau. Đầu tiên, thành viên mở bảng tiến độ. Hệ thống hiển thị thẻ theo cột, số việc từng cột so với giới hạn và thanh đếm ngược của giai đoạn. Tiếp theo, thành viên kéo thẻ. Hệ thống đổi thứ tự nếu cùng cột, hoặc thực hiện bước chuyển trạng thái nếu sang cột khác; không hợp lệ thì thẻ trượt về chỗ cũ kèm lý do. Sau đó, thành viên mở trang báo cáo và chọn giai đoạn hoặc toàn bộ quá trình. Hệ thống xác định nguồn số liệu. Tiếp theo, giai đoạn đã đóng thì hệ thống đọc từ bản chụp; giai đoạn đang chạy thì hệ thống phát lại nhật ký thay đổi. Cuối cùng, hệ thống hiển thị biểu đồ tiến độ giai đoạn, năng suất làm việc, luồng trạng thái. Quy trình kết thúc.

**Luồng nhận thông báo**

**Hình 3.19: Biểu đồ hoạt động quy trình nhận thông báo**

![Hình 3.19: Biểu đồ hoạt động quy trình nhận thông báo](../img/hd_thong_bao.png)

Quy trình nhận thông báo như sau. Đầu tiên, một thao tác (giao việc, nhắc tên, lời mời, yêu cầu hoàn thành) xảy ra. Hệ thống ghi sự kiện cùng giao dịch với nghiệp vụ. Tiếp theo, một tiến trình nền đẩy sự kiện lên Kafka mỗi giây. Dịch vụ thông báo nhận sự kiện. Sau đó, dịch vụ thông báo bỏ người thao tác, áp cài đặt cá nhân, dựng nội dung tiếng Việt, lưu thông báo và bỏ sự kiện trùng. Tiếp theo, hệ thống đẩy thông báo tới trình duyệt người nhận, số trên chuông tăng ngay; với việc quan trọng gửi thêm thư điện tử. Cuối cùng, người dùng mở bảng và bấm vào thông báo. Hệ thống đánh dấu đã đọc và chuyển tới công việc liên quan; quy trình kết thúc. Thông báo "Cần xử lý" tự chuyển sang "Đã xử lý" khi việc được giải quyết.

**Luồng tích hợp GitHub**

**Hình 3.20: Biểu đồ hoạt động quy trình tích hợp GitHub**

![Hình 3.20: Biểu đồ hoạt động quy trình tích hợp GitHub](../img/hd_github.png)

Quy trình tích hợp GitHub như sau. Đầu tiên, quản trị viên bấm kết nối với GitHub. Hệ thống chuyển sang trang cấp quyền kèm tham số trao đổi được ký. Tiếp theo, GitHub trả về mã. Hệ thống kiểm tra tham số, đổi lấy token và lưu đã mã hóa. Sau đó, quản trị viên chọn kho, nhánh chính và các tùy chọn tự động. Hệ thống đăng ký kênh nhận sự kiện kèm khóa bí mật và có thể đồng bộ các Issue đang mở. Tiếp theo, lập trình viên mở yêu cầu hợp nhất có mã công việc. Hệ thống xác thực chữ ký, gắn yêu cầu vào công việc và chuyển sang đang xem xét. Sau đó, lập trình viên gộp yêu cầu vào nhánh chính. Nếu mô tả có từ khóa đóng việc thì hệ thống chuyển công việc sang Hoàn thành theo quy tắc xác nhận; nếu không thì chỉ giữ liên kết. Cuối cùng, công việc hoàn thành thì hệ thống đóng Issue tương ứng trên GitHub. Quy trình kết thúc.

**Luồng trò chuyện với trợ lý AI**

**Hình 3.21: Biểu đồ hoạt động quy trình trò chuyện với trợ lý AI**

![Hình 3.21: Biểu đồ hoạt động quy trình trò chuyện với trợ lý AI](../img/hd_tro_ly_ai.png)

Quy trình trò chuyện với trợ lý AI như sau. Đầu tiên, thành viên nhập câu hỏi cho trợ lý. Hệ thống kiểm tra hạn mức ngày, nạp ngữ cảnh trang, lịch sử hội thoại và bộ nhớ. Tiếp theo, trợ lý suy luận và gọi các công cụ tra cứu; các công cụ này chạy ngay và nhận kết quả. Sau đó, khi cần thay đổi dữ liệu, hệ thống dừng lại và hiện thẻ xác nhận. Thành viên duyệt thẻ xác nhận. Tiếp theo, hệ thống thực hiện thao tác qua dịch vụ công việc, có kiểm tra quyền như thao tác thủ công. Cuối cùng, hệ thống truyền câu trả lời về giao diện theo từng phần, lưu hội thoại và lượng sử dụng; quy trình kết thúc. Nếu thiếu thông tin thì trợ lý hỏi ngược lại và hội thoại tạm dừng chờ trả lời.

## 3.3. Thiết kế hệ thống

### 3.3.1. Thiết kế kiến trúc hệ thống

Dựa trên phân tích các yêu cầu của bài toán, kiến trúc Microservice đã được lựa chọn làm nền tảng cho hệ thống, nhằm giải quyết hiệu quả các thách thức về phân tách miền nghiệp vụ, phát triển song song, cách ly lỗi và khả năng mở rộng có chọn lọc. Các nhóm chức năng độc lập nhau như định danh, không gian làm việc, công việc, thông báo và trợ lý AI được tách thành các dịch vụ riêng, mỗi dịch vụ chỉ sở hữu bảng dữ liệu của mình.

Hệ thống được triển khai theo mô hình container hóa: mỗi dịch vụ được đóng gói thành một ảnh Docker độc lập và chạy trên cụm Kubernetes (k3s) ở máy chủ. Yêu cầu từ trình duyệt đi qua Traefik Ingress (cổng vào duy nhất, dùng HTTPS), tới giao diện người dùng rồi tới API Gateway. Kiến trúc gồm ba tầng chính: tầng tiếp nhận yêu cầu với Ingress và API Gateway, tầng xử lý nghiệp vụ với năm dịch vụ (Workspace, Work, Notification, AI và Identity), và tầng hạ tầng dùng chung gồm PostgreSQL, Kafka, Redis, MinIO, Keycloak và Mailpit chạy ngay trong cụm. Bên ngoài cụm là GitHub, Google và dịch vụ mô hình ngôn ngữ Claude. Frontend, API Gateway, Identity và Work chạy hai bản sao, các dịch vụ còn lại chạy một bản (Hình 3.22).

**Hình 3.22: Tổng quan thiết kế kiến trúc hệ thống**

![Hình 3.22: Tổng quan thiết kế kiến trúc hệ thống](../img/kien_truc.png)

**Bảng 3.12: Công nghệ sử dụng trong các dịch vụ của hệ thống**

| Dịch vụ | Cổng | Công nghệ chính | Cơ sở dữ liệu, hạ tầng | Thư viện chính |
| :--- | :-: | :--- | :--- | :--- |
| API Gateway | 8081 | Spring Cloud Gateway | - | Spring Security (OAuth2 resource server) |
| Identity Service | 8082 | Spring Boot (Java 21) | PostgreSQL | Spring Security, Keycloak, RestTemplate |
| Work Service | 8083 | Spring Boot (Java 21) | PostgreSQL, Redis, MinIO, Kafka | Spring Data JPA (Specification), Flyway, OpenFeign, WebSocket (STOMP) |
| AI Service | 8084 | Spring Boot (Java 21) | PostgreSQL, Redis | Spring Web (SSE), Flyway, Anthropic Java SDK |
| Workspace Service | 8087 | Spring Boot (Java 21) | PostgreSQL, Kafka (qua hộp thư sự kiện) | Spring Data JPA, Flyway |
| Notification Service | 9994 | Spring Boot (Java 21) | PostgreSQL, Kafka, Redis | Spring Kafka, WebSocket (STOMP), Spring Mail, Flyway |
| Frontend | 5173 | React 19, Vite 8 | - | React Router, Axios (không dùng thư viện giao diện dựng sẵn) |
| Keycloak | 8088 | Keycloak (realm datn-realm) | PostgreSQL | OAuth2, OpenID Connect |

API Gateway được triển khai bằng Spring Cloud Gateway, đóng vai trò reverse proxy và điểm vào duy nhất. Gateway định tuyến yêu cầu theo tiền tố đường dẫn (Bảng 3.13), đọc mã đăng nhập từ tiêu đề Authorization hoặc từ cookie chỉ gửi qua giao thức web, rồi chuyển thành Bearer cho dịch vụ phía sau. Gateway cũng giới hạn nguồn truy cập (CORS) và cố ý không định tuyến đường dẫn gửi thư nội bộ của dịch vụ thông báo ra ngoài.

**Bảng 3.13: Định tuyến tại cổng giao tiếp API**

| Đường dẫn công khai | Dịch vụ đích | Ghi chú |
| :--- | :--- | :--- |
| `/identity/api/...` | Identity Service | Đăng ký, đăng nhập, xác thực thư, quản trị người dùng |
| `/work/api/...`, `/work/ws-work/...` | Work Service | Dự án, công việc, báo cáo, tích hợp GitHub |
| `/workspace/api/...` | Workspace Service | Không gian làm việc, thành viên, lời mời |
| `/notification/api/...`, `/notification/ws/...` | Notification Service | Thông báo và kênh WebSocket |
| `/ai/api/...` | AI Service | Trợ lý AI, truyền câu trả lời theo từng phần (SSE) |

Identity Service quản lý tài khoản dựa trên Keycloak: khi đăng ký, dịch vụ tạo người dùng ở trạng thái chưa kích hoạt trong Keycloak, lưu mã xác thực trong bảng riêng và nhờ Notification Service gửi thư; khi xác thực xong mới kích hoạt tài khoản. Đăng nhập Google đi qua Keycloak và tự tạo tài khoản ở lần đầu. Dịch vụ còn mở một nhóm đường dẫn nội bộ (không cần mã) để Work Service tra tên người dùng hàng loạt qua Feign. Lỗi khi gọi gửi thư chỉ được ghi nhật ký chứ không làm hỏng việc đăng ký.

Workspace Service quản lý không gian làm việc, thành viên và lời mời. Dịch vụ dùng Flyway để quản lý cấu trúc bảng và ghi sự kiện thông báo (như lời mời) vào bảng hộp thư sự kiện dùng chung.

Work Service là dịch vụ trung tâm, chứa phần lớn nghiệp vụ: dự án, công việc, loại công việc, trạng thái, quy trình, liên kết, giai đoạn, bảng tiến độ, báo cáo, đóng góp, dự án mẫu, tích hợp GitHub và hộp thư sự kiện. Dịch vụ dùng JPA Specification cho bộ lọc động, LexoRank để xếp hạng thẻ, Redis cho các khóa và bộ đếm, MinIO để lưu tệp đính kèm (cơ sở dữ liệu chỉ giữ đường dẫn) và Flyway để quản lý phiên bản cấu trúc. Dịch vụ còn mở nhóm đường dẫn nội bộ cho công cụ của trợ lý AI.

Notification Service tiêu thụ sự kiện từ Kafka, lưu thông báo vào cơ sở dữ liệu, đẩy tới trình duyệt qua WebSocket với giao thức STOMP và gửi thư điện tử theo mẫu. Khi chạy từ hai bản sao trở lên, dịch vụ đẩy WebSocket qua Redis Pub/Sub và dùng khóa để công việc định kỳ chỉ chạy một lần. Sự kiện lỗi lặp lại được chuyển sang hàng đợi lỗi của Kafka.

AI Service điều phối trợ lý AI: nhận câu hỏi, gọi mô hình ngôn ngữ Claude qua giao diện lập trình, truyền câu trả lời về giao diện theo từng phần bằng SSE và lưu hội thoại, bộ nhớ, thẻ xác nhận, lượng sử dụng. Các công cụ của trợ lý được nạp từ cấu hình và gọi lại Work Service qua đường dẫn nội bộ; hạn mức lượt gọi mỗi ngày được đếm trên Redis.

Kafka được chọn làm nền tảng vận chuyển sự kiện nhờ độ bền dữ liệu, khả năng giữ và phát lại sự kiện. Dịch vụ nghiệp vụ không gửi thẳng lên Kafka mà ghi sự kiện vào bảng hộp thư sự kiện cùng giao dịch với nghiệp vụ; một tiến trình nền ở Work Service đọc bảng này mỗi giây (có khóa dòng để nhiều bản sao không xử lý trùng) rồi gửi lên Kafka. Cách làm này đảm bảo sự kiện không mất và không sai lệch so với dữ liệu nghiệp vụ.

Hệ thống dùng một cơ sở dữ liệu PostgreSQL chung, trong đó mỗi dịch vụ sở hữu một nhóm bảng riêng và không truy cập bảng của dịch vụ khác. Redis phục vụ khóa, bộ đếm và đẩy thông báo giữa nhiều bản sao; MinIO lưu nội dung tệp đính kèm; Kafka lưu tạm sự kiện thông báo.

Frontend được xây dựng bằng React theo kiến trúc component, viết bằng JavaScript thuần và các thành phần giao diện tự thiết kế. Ứng dụng giữ hai bộ phiên đăng nhập (người dùng và quản trị), tự gia hạn khi mã hết hạn, tự bóc lớp bọc dữ liệu của Jackson và tự đọc thông tin từ mã đăng nhập thay vì dùng thư viện máy khách Keycloak. Phần thông báo nhận qua WebSocket và cập nhật chuông ngay.

Bảo mật được triển khai theo phương pháp phòng thủ nhiều lớp. Xác thực tập trung tại Keycloak; mọi dịch vụ đều là OAuth2 resource server dùng chung một nhà phát hành mã. Gateway chỉ chuyển tiếp mã đã đọc; phân quyền chi tiết do từng dịch vụ quyết định: Workspace Service xét bậc vai trò trong không gian, Work Service xét quyền trong dự án theo nguyên tắc mặc định từ chối. Mọi định danh người dùng trong dữ liệu nghiệp vụ dùng mã chủ thể (sub) của Keycloak để thống nhất giữa các dịch vụ.

### 3.3.2. Sơ đồ lớp pha thiết kế

Khác với các hệ thống monolithic truyền thống có một sơ đồ lớp tập trung duy nhất, kiến trúc Microservice của đồ án yêu cầu phân tách sơ đồ lớp theo từng dịch vụ độc lập (Hình 3.23 đến Hình 3.27). Mỗi dịch vụ được thiết kế như một bounded context, các lớp bên trong dịch vụ liên hệ chặt chẽ với nhau nhưng liên hệ lỏng lẻo với lớp của dịch vụ khác. Thuộc tính trong sơ đồ được lấy trực tiếp từ các lớp thực thể trong mã nguồn.

Thiết kế có ba điểm đặc biệt. Thứ nhất, **không có quan hệ trực tiếp giữa các dịch vụ**: thay vì khóa ngoại liên dịch vụ, các dịch vụ lưu mã tham chiếu (ví dụ `Project.workspaceId` tham chiếu đến Workspace trong Workspace Service) và giao tiếp qua REST hoặc Kafka; vì vậy quan hệ khóa ngoại chỉ tồn tại giữa các bảng cùng dịch vụ, và các lớp thực thể lưu mã tham chiếu thay vì đối tượng nên quan hệ trong sơ đồ lớp được biểu diễn theo mã. Thứ hai, **thực thể người dùng không lưu trùng lặp**: các dịch vụ khác chỉ lưu mã người dùng (`sub` của Keycloak) và gọi Identity Service khi cần tên hiển thị, bảo đảm Single Source of Truth. Thứ ba, **hộp thư sự kiện (Outbox)**: công việc và dự án không gọi trực tiếp Notification Service mà ghi sự kiện cùng giao dịch, một tiến trình nền gửi lên Kafka và Notification Service tiêu thụ bất đồng bộ.

Cách tổ chức này đảm bảo tính module hóa cao, cho phép nhóm phát triển song song, dễ dàng mở rộng từng dịch vụ riêng lẻ và giảm thiểu rủi ro khi một dịch vụ gặp sự cố mà không làm sập toàn hệ thống.

**Hình 3.23: Sơ đồ lớp pha thiết kế: dự án, công việc và quy trình**

![Hình 3.23: Sơ đồ lớp pha thiết kế: dự án, công việc và quy trình](../img/cls_du_an_cong_viec.png)

**Hình 3.24: Sơ đồ lớp pha thiết kế: giai đoạn, bảng tiến độ, hoàn thành và đóng góp**

![Hình 3.24: Sơ đồ lớp pha thiết kế: giai đoạn, bảng tiến độ, hoàn thành và đóng góp](../img/cls_giai_doan_bang.png)

**Hình 3.25: Sơ đồ lớp pha thiết kế: không gian làm việc, phân quyền và lời mời**

![Hình 3.25: Sơ đồ lớp pha thiết kế: không gian làm việc, phân quyền và lời mời](../img/cls_khong_gian_phan_quyen.png)

**Hình 3.26: Sơ đồ lớp pha thiết kế: mẫu dự án, GitHub, bộ lọc và hộp thư sự kiện**

![Hình 3.26: Sơ đồ lớp pha thiết kế: mẫu dự án, GitHub, bộ lọc và hộp thư sự kiện](../img/cls_mau_github.png)

**Hình 3.27: Sơ đồ lớp pha thiết kế: thông báo và trợ lý AI**

![Hình 3.27: Sơ đồ lớp pha thiết kế: thông báo và trợ lý AI](../img/cls_thong_bao_ai.png)

Các lớp xử lý nghiệp vụ tương ứng gồm: kiểm tra phân cấp ba tầng, máy trạng thái của quy trình, phát hiện vòng lặp phụ thuộc, sắp xếp thứ tự theo LexoRank, quản lý giai đoạn, giới hạn việc đang làm, phát lại nhật ký để dựng biểu đồ, tính đóng góp, nhân bản và kiểm tra mẫu, phát và nhận thông báo, tích hợp GitHub và điều phối công cụ của trợ lý AI.

### 3.3.3. Thiết kế cơ sở dữ liệu cho toàn hệ thống

Hệ thống dùng một cơ sở dữ liệu PostgreSQL chung (datn_main_db); mỗi dịch vụ sở hữu một nhóm bảng và cấu trúc được quản lý theo phiên bản bằng công cụ chuyển đổi cấu trúc (riêng Identity Service do khung ORM tự tạo bảng). Việc dùng chung một cơ sở dữ liệu giúp đơn giản hóa vận hành, nhưng mỗi dịch vụ vẫn chỉ truy cập bảng của mình, nên có thể tách thành cơ sở dữ liệu riêng cho từng dịch vụ mà không đổi mã nghiệp vụ.

Đặc biệt, các dịch vụ được thiết kế để giảm sự phụ thuộc lẫn nhau ở cấp cơ sở dữ liệu. Thay vì khóa ngoại giữa các dịch vụ, mỗi dịch vụ lưu mã định danh của đối tượng thuộc dịch vụ khác (ví dụ mã người dùng là sub của Keycloak, mã không gian làm việc). Việc kiểm tra tính hợp lệ hoặc trao đổi dữ liệu liên quan được thực hiện qua REST đồng bộ hoặc qua Kafka bất đồng bộ. Riêng bảng hộp thư sự kiện được Work Service và Workspace Service dùng chung vì cùng ghi sự kiện cho Notification Service.

Chiến lược lưu trữ: PostgreSQL lưu dữ liệu nghiệp vụ có quan hệ chặt chẽ và cần giao dịch ACID, đồng thời hỗ trợ kiểu JSONB cho cấu hình linh hoạt (điều kiện, bộ kiểm tra, việc sau chuyển của bước chuyển; dữ liệu biểu đồ của bản chụp báo cáo). Redis lưu dữ liệu tạm thời có thời hạn (khóa, bộ đếm lượt gọi). MinIO lưu nội dung tệp đính kèm. Kafka lưu tạm sự kiện thông báo. Các sơ đồ thực thể từ Hình 3.28 đến Hình 3.34 mô tả các bảng của từng dịch vụ; cột được lấy từ lớp thực thể trong mã nguồn, các cột kiểm toán (thời điểm tạo, sửa) và một số cột mô tả phụ được lược bớt cho gọn; các sơ đồ chỉ vẽ khóa ngoại giữa các bảng cùng dịch vụ.

**Hình 3.28: Cơ sở dữ liệu: định danh, không gian làm việc và thông báo**

![Hình 3.28: Cơ sở dữ liệu: định danh, không gian làm việc và thông báo](../img/er_dinh_danh_khong_gian.png)

**Hình 3.29: Cơ sở dữ liệu: dự án và phân quyền**

![Hình 3.29: Cơ sở dữ liệu: dự án và phân quyền](../img/er_du_an_phan_quyen.png)

**Hình 3.30: Cơ sở dữ liệu: loại công việc, trạng thái và quy trình**

![Hình 3.30: Cơ sở dữ liệu: loại công việc, trạng thái và quy trình](../img/er_cau_hinh.png)

**Hình 3.31: Cơ sở dữ liệu: công việc**

![Hình 3.31: Cơ sở dữ liệu: công việc](../img/er_cong_viec.png)

**Hình 3.32: Cơ sở dữ liệu: giai đoạn, bảng tiến độ, hoàn thành và đóng góp**

![Hình 3.32: Cơ sở dữ liệu: giai đoạn, bảng tiến độ, hoàn thành và đóng góp](../img/er_giai_doan_dong_gop.png)

**Hình 3.33: Cơ sở dữ liệu: mẫu dự án, GitHub, bộ lọc và hộp thư sự kiện**

![Hình 3.33: Cơ sở dữ liệu: mẫu dự án, GitHub, bộ lọc và hộp thư sự kiện](../img/er_mau_github_su_kien.png)

**Hình 3.34: Cơ sở dữ liệu: trợ lý AI**

![Hình 3.34: Cơ sở dữ liệu: trợ lý AI](../img/er_tro_ly_ai.png)

**Bảng 3.14: Bảng tổng hợp thực thể hệ thống**

| STT | Tên bảng | Dịch vụ | Mô tả tóm tắt nội dung |
| :-: | :--- | :--- | :--- |
| 1 | users | Identity | Tài khoản người dùng: mã Keycloak, tên đăng nhập, thư điện tử, họ tên, vai trò và trạng thái (chờ xác thực, hoạt động). |
| 2 | user_roles | Identity | Bảng phụ lưu các vai trò cục bộ của người dùng (nhiều vai trò cho một tài khoản), phản chiếu vai trò trong Keycloak. |
| 3 | verification_tokens | Identity | Mã dùng một lần để xác thực thư điện tử và đặt lại mật khẩu, kèm thời hạn và thời điểm đã dùng. |
| 4 | workspaces | Workspace | Không gian làm việc: tên, đường dẫn định danh, mô tả, ảnh, thời điểm xóa mềm. |
| 5 | workspace_invitations | Workspace | Lời mời vào không gian làm việc và trạng thái (chờ, chấp nhận, từ chối, hủy). |
| 6 | workspace_members | Workspace | Thành viên của không gian làm việc và vai trò (Chủ sở hữu, Quản trị viên, Thành viên, Khách). |
| 7 | automation_rules | Work | Quy tắc tự động hóa của dự án (dự phòng, chưa có giao diện quản lý). |
| 8 | boards | Work | Bảng tiến độ của dự án (theo giai đoạn hoặc liên tục). |
| 9 | board_columns | Work | Cột của bảng tiến độ, thứ tự và giới hạn việc đang làm tối thiểu, tối đa. |
| 10 | board_column_statuses | Work | Bảng trung gian gán trạng thái vào cột; một trạng thái không thuộc hai cột. |
| 11 | board_swimlanes | Work | Phân làn của bảng theo chiến lược (hạng mục lớn, người thực hiện, mức ưu tiên). |
| 12 | components | Work | Thành phần của dự án (dữ liệu nạp từ dự án mẫu, chưa có giao diện quản lý riêng). |
| 13 | contribution_ledger_entries | Work | Sổ ghi công chỉ thêm: điểm cộng, trừ của từng thành viên theo công việc. |
| 14 | custom_field_definitions | Work | Định nghĩa trường tùy chỉnh của dự án (nạp từ dự án mẫu, chưa có giao diện quản lý riêng). |
| 15 | invitations | Work | Lời mời tham gia dự án kèm vai trò dự án và trạng thái. |
| 16 | labels | Work | Nhãn của dự án. |
| 17 | outbox_events | Work | Hộp thư sự kiện ghi cùng giao dịch, chờ gửi lên Kafka (Work Service và Workspace Service dùng chung). |
| 18 | permission_scheme_entries | Work | Bảng quyền: vai trò dự án nào được cấp khóa quyền nào. |
| 19 | projects | Work | Dự án (và dự án mẫu): tên, mã, trưởng dự án, loại dự án, ngày bắt đầu và kết thúc, cờ mẫu. |
| 20 | project_clones | Work | Lịch sử tạo dự án từ mẫu, lưu thành mẫu và nhân bản (kiểu, độ dời ngày, thống kê). |
| 21 | project_github_repos | Work | Kho GitHub liên kết với dự án và các tùy chọn tự động. |
| 22 | project_roles | Work | Vai trò của dự án (mặc định gồm Quản trị viên, Thành viên, Người xem). |
| 23 | role_assignments | Work | Phân vai: người dùng giữ vai trò nào trong dự án. |
| 24 | saved_filters | Work | Bộ lọc đã lưu của dự án (chưa có giao diện lập trình quản lý). |
| 25 | sprints | Work | Giai đoạn của dự án: mục tiêu, trạng thái (dự kiến, đang chạy, đã đóng), ngày bắt đầu và kết thúc. |
| 26 | sprint_contribution_snapshots | Work | Bản chụp đóng góp của từng thành viên lúc đóng giai đoạn. |
| 27 | sprint_report_snapshots | Work | Bản chụp số liệu báo cáo lưu lúc đóng giai đoạn (tổng điểm, số việc, dữ liệu biểu đồ). |
| 28 | statuses | Work | Trạng thái công việc của dự án và nhóm (Cần làm, Đang làm, Hoàn thành). |
| 29 | user_github_tokens | Work | Tài khoản GitHub của người dùng; token được mã hóa. |
| 30 | versions | Work | Phiên bản phát hành của dự án (dữ liệu nạp từ dự án mẫu, chưa có giao diện quản lý riêng). |
| 31 | work_items | Work | Công việc: mã, tiêu đề, loại, trạng thái, công việc cha, giai đoạn, người thực hiện, hạn chót, số phiên bản (khóa lạc quan). |
| 32 | work_item_attachments | Work | Tệp đính kèm của công việc; nội dung ở kho tệp, bảng chỉ giữ đường dẫn. |
| 33 | work_item_changelogs | Work | Nhật ký thay đổi từng trường của công việc (chỉ thêm). |
| 34 | work_item_comments | Work | Bình luận của công việc, có bình luận cha để lồng nhau. |
| 35 | work_item_completion_requests | Work | Yêu cầu "Tạm hoàn thành" chờ Quản trị viên dự án xác nhận hoặc từ chối. |
| 36 | work_item_component_maps | Work | Bảng trung gian nối công việc và thành phần. |
| 37 | work_item_github_links | Work | Liên kết giữa công việc với yêu cầu hợp nhất hoặc Issue của GitHub. |
| 38 | work_item_label_maps | Work | Bảng trung gian nối công việc và nhãn. |
| 39 | work_item_links | Work | Liên kết giữa hai công việc (chặn, gây ra, trùng lặp, liên quan). |
| 40 | work_item_types | Work | Loại công việc của dự án, mức phân cấp (1, 0, -1) và cờ công việc con. |
| 41 | workflows | Work | Quy trình của dự án. |
| 42 | workflow_schemes | Work | Sơ đồ quy trình của dự án. |
| 43 | workflow_scheme_mappings | Work | Ánh xạ loại công việc sang quy trình trong sơ đồ quy trình. |
| 44 | workflow_transitions | Work | Bước chuyển giữa hai trạng thái, kèm điều kiện, bộ kiểm tra và việc tự động sau chuyển (JSON). |
| 45 | notifications | Notification | Thông báo của người dùng: loại, nhóm, mức độ, cờ cần xử lý, nội dung, khóa chống trùng. |
| 46 | notification_preferences | Notification | Cài đặt bật tắt thông báo theo nhóm và kênh (ứng dụng, thư điện tử) của từng người. |
| 47 | notification_project_mutes | Notification | Dự án mà người dùng tắt tiếng thông báo, kèm thời hạn. |
| 48 | ai_conversations | AI | Hội thoại giữa người dùng và trợ lý AI. |
| 49 | ai_messages | AI | Tin nhắn của hội thoại. |
| 50 | ai_pending_interactions | AI | Thẻ xác nhận thao tác ghi hoặc câu hỏi ngược đang chờ người dùng. |
| 51 | ai_usage_logs | AI | Nhật ký lượng token sử dụng của từng lượt gọi mô hình. |
| 52 | ai_user_memories | AI | Bộ nhớ dài hạn của trợ lý (sở thích, ngữ cảnh, thói quen; phạm vi toàn cục hoặc theo dự án). |
| 53 | ai_user_settings | AI | Cài đặt của người dùng với trợ lý: bật tắt bộ nhớ, hạn mức lượt gọi mỗi ngày. |

Các ràng buộc quan trọng ở tầng cơ sở dữ liệu: mỗi dự án tối đa một giai đoạn đang chạy; mỗi công việc tối đa một yêu cầu hoàn thành chờ duyệt; mỗi giai đoạn một bản chụp báo cáo; khóa chống trùng của thông báo là duy nhất; mỗi lời mời chờ là duy nhất cho một cặp (đối tượng, người được mời); mã công việc là duy nhất. Tầng nhóm trung gian (Team) của phiên bản đầu đã được loại bỏ để còn kiến trúc phẳng hai cấp: không gian làm việc, dự án.

### 3.3.4. Thiết kế giao diện lập trình

Giao diện lập trình theo chuẩn REST, dữ liệu JSON, phản hồi được bọc thống nhất; lỗi dùng mã HTTP chuẩn: 400 (dữ liệu hoặc quy tắc không hợp lệ), 401 (chưa xác thực), 403 (không đủ quyền), 404 (không tìm thấy hoặc không được biết là có), 409 (xung đột, ví dụ hai người cùng sửa một thẻ hoặc đã có giai đoạn đang chạy). Việc đẩy thông báo xuống trình duyệt dùng WebSocket với giao thức STOMP: mã đăng nhập được xác thực ngay lúc kết nối, và mỗi người đăng ký một kênh riêng chỉ nhận thông báo của mình.

**Bảng 3.15: Nhóm giao diện lập trình theo dịch vụ**

| Dịch vụ | Nhóm chức năng |
| :--- | :--- |
| Identity Service | Đăng ký, xác thực thư, gửi lại thư, đăng nhập, làm mới mã, đăng xuất, quên và đặt lại mật khẩu, đăng nhập Google, xem hồ sơ, tìm người dùng, quản trị người dùng |
| Workspace Service | Không gian làm việc (tạo, xem, sửa, xóa, khôi phục, rời); thành viên (mời, đổi vai trò, xóa); lời mời (xem, chấp nhận, từ chối, thu hồi) |
| Work Service | Dự án; thành viên, vai trò, quyền của dự án; lời mời dự án; công việc (tạo, lọc, sửa, xóa, giao việc, đổi thứ tự, việc con); loại công việc; trạng thái, quy trình, bước chuyển, sơ đồ quy trình; chuyển trạng thái; liên kết; bình luận; tệp đính kèm; nhật ký; giai đoạn (bắt đầu, hoàn tất, thêm bớt việc); kho việc; bảng tiến độ (dữ liệu, kéo thẻ, cột, phân làn); xác nhận hoàn thành; báo cáo tiến độ, năng suất, luồng trạng thái; báo cáo đóng góp; mẫu dự án (xem trước, tạo, lưu, nhân bản, kiểm tra); tích hợp GitHub |
| Notification Service | Danh sách và lọc; số chưa đọc; đánh dấu đã đọc; xóa và hoàn tác; cài đặt; tắt tiếng dự án; gửi thư nội bộ (không qua cổng giao tiếp API) |
| AI Service | Hội thoại (tạo, liệt kê, đổi tên, lưu trữ, gửi tin và nhận câu trả lời theo từng phần); duyệt thao tác hoặc trả lời câu hỏi ngược; bộ nhớ (xem, sửa, xóa); cài đặt |

### 3.3.5. Thiết kế giao diện người dùng

Giao diện là ứng dụng một trang, điều hướng như Hình 3.35. Công việc được mở bằng đường dẫn theo mã (ví dụ CAFE-12) nên dùng được trong thông báo và thư điện tử.

**Hình 3.35: Sơ đồ điều hướng màn hình**

![Hình 3.35: Sơ đồ điều hướng màn hình](../img/dieu_huong.png)

Giao diện theo phong cách tối giản kiểu Linear trong bộ quy chuẩn giao diện của dự án: ít chữ, một cột, nội dung chia thành các dòng chuẩn, một màu nhấn duy nhất, không đổ bóng, trạng thái hiển thị bằng chấm màu nhỏ, thao tác ít dùng gom vào trình đơn, thao tác nguy hiểm xác nhận ngay trong dòng, công tắc bật tắt lưu ngay. Phần chưa dùng được thì làm mờ và giải thích thay vì ẩn. Thuật ngữ thuần Việt, trung tính theo ngành (giai đoạn, kho việc, bảng tiến độ, hạng mục lớn, yêu cầu, sự cố, công việc con) để người ngoài lĩnh vực phần mềm dễ làm quen. Các thành phần giao diện đều tự thiết kế, không dùng thư viện giao diện dựng sẵn.

## 3.4. Thiết kế các module chuyên biệt

Các module dưới đây là phần cốt lõi của hệ thống, tương ứng với các nhóm giải pháp ở Chương 2. Mỗi module được trình bày theo các thành phần xử lý, dữ liệu và cách giao tiếp với phần còn lại của hệ thống.

### 3.4.1. Module thông báo

Module thông báo được triển khai thành Notification Service độc lập. Trước tiên là tầng tiếp nhận: bộ nhận sự kiện từ Kafka, có khóa chống trùng và chuyển sự kiện lỗi lặp lại sang hàng đợi lỗi. Tầng thứ hai là tầng xử lý: bỏ người thao tác khỏi danh sách nhận, áp cài đặt cá nhân (bật tắt theo nhóm và kênh, tắt tiếng dự án; một số loại bị khóa luôn hiện), dựng nội dung tiếng Việt cho 56 loại thông báo và lưu có gộp. Tầng thứ ba là tầng phân phối: đẩy WebSocket tới trình duyệt và gửi thư điện tử theo mẫu cho việc quan trọng.

Bên phát sự kiện tính danh sách người nhận (mã sub của Keycloak) còn bên nhận dựng nội dung; nhờ vậy hợp đồng sự kiện chỉ chứa dữ liệu, không chứa câu chữ. Để chạy nhiều bản sao, dịch vụ đẩy WebSocket qua Redis Pub/Sub và dùng khóa cho công việc định kỳ. Hai công việc định kỳ chính là nhắc hạn lúc 08:00 mỗi ngày (giờ Việt Nam) và dọn dẹp thông báo đã xóa lúc 03:00. Thông báo "Cần xử lý" (lời mời, yêu cầu hoàn thành) nằm ở tab riêng và tự chuyển "Đã xử lý" khi được giải quyết, kể cả do người khác giải quyết; xóa thông báo là xóa mềm, cho hoàn tác trong 5 giây.

### 3.4.2. Module báo cáo tiến độ và đóng góp

Module nằm trong Work Service. Báo cáo tiến độ gồm ba biểu đồ: tiến độ giai đoạn, năng suất làm việc và luồng trạng thái. Với giai đoạn đã đóng, số liệu được đọc từ bản chụp lưu lúc đóng nên không đổi theo thời gian; với giai đoạn đang chạy, hệ thống phát lại nhật ký thay đổi để dựng số liệu theo từng ngày. Bên cạnh đó, thẻ tổng quan của dự án tính tỷ lệ hoàn thành, mức tiến độ (đúng tiến độ, có rủi ro, chậm tiến độ), việc quá hạn, sắp đến hạn và khối lượng còn lại của từng thành viên so với năng lực gần đây.

Báo cáo đóng góp gồm tổng quan, sổ ghi công, chi tiết từng thành viên, điều chỉnh thủ công và xuất tệp. Điểm đóng góp chỉ được ghi vào sổ khi Quản trị viên xác nhận hoàn thành; sổ ghi công chỉ thêm, không sửa, không xóa, nên mọi điều chỉnh (mở lại, xóa, điều chỉnh tay) đều là một dòng mới. Khi đóng giai đoạn, hệ thống chụp lại số liệu đóng góp của từng thành viên (tổng điểm, tỷ lệ đóng góp, số việc hoàn thành, tỷ lệ đúng hạn, số lần bị mở lại). Cách tính xem Chương 2.

### 3.4.3. Module dự án mẫu

Module dự án mẫu gồm các thành phần: nạp bản thiết kế của dự án nguồn; dựng bản xem trước; kiểm tra toàn vẹn (chạy ở nhiều thời điểm: trước khi dùng mẫu, sau khi nhân bản); nhân bản sâu có ánh xạ mã và dời thời gian; gieo các mẫu mặc định. Dự án mẫu là một dự án có cờ mẫu, nên việc tạo dự án từ mẫu, lưu dự án thành mẫu và nhân bản dự án đều đi qua cùng một bộ máy nhân bản. Khi thêm bảng con mới của dự án, bảng đó phải được bổ sung vào bản thiết kế, bộ nạp và bộ máy nhân bản, nếu không mẫu sẽ bỏ sót dữ liệu. Chức năng gồm xem thư viện mẫu, xem trước, tạo dự án từ mẫu kèm tùy chỉnh nhanh, lưu dự án thành mẫu, nhân bản dự án và kiểm tra toàn vẹn.

### 3.4.4. Module tích hợp GitHub

Module tích hợp GitHub gồm các thành phần: cấp quyền OAuth và ký tham số trao đổi (HMAC-SHA256); mã hóa token (AES-256-GCM); nhận sự kiện GitHub (xác thực chữ ký, xử lý yêu cầu hợp nhất và Issue); đồng bộ ngược trạng thái và người thực hiện sang GitHub; liên kết yêu cầu hợp nhất và Issue vào công việc. Dữ liệu gồm tài khoản GitHub của người dùng (token mã hóa), kho liên kết với dự án (kèm cấu hình tự động chuyển, tự đóng, danh sách từ khóa đóng việc) và liên kết giữa công việc với yêu cầu hợp nhất, Issue. Mọi thay đổi trạng thái từ GitHub đều đi qua máy trạng thái và cổng xác nhận hoàn thành, nên người không phải Quản trị viên chỉ tạo được yêu cầu "Tạm hoàn thành". Phía giao diện có trang tích hợp GitHub của dự án và màn hình nhận kết quả cấp quyền.

### 3.4.5. Module trợ lý AI

Module trợ lý AI được triển khai thành AI Service, gồm ba tầng. Tầng điều phối nhận câu hỏi kèm ngữ cảnh trang, kiểm tra hạn mức lượt gọi mỗi ngày (mặc định 40 lượt mỗi người, đếm trên Redis) rồi chạy vòng lặp gọi mô hình và công cụ, tối đa 8 vòng mỗi lượt. Tầng công cụ chia công cụ thành ba loại: công cụ đọc (READ) chạy ngay, công cụ ghi (WRITE) bắt buộc qua thẻ xác nhận của người dùng và công cụ ngắt (INTERRUPT) để hỏi ngược khi thiếu thông tin. Công cụ nghiệp vụ như tìm công việc, xem báo cáo, đọc tệp đính kèm, tạo, sửa, giao, chuyển trạng thái, thêm bình luận, liên kết công việc được nạp từ cấu hình và gọi lại Work Service qua đường dẫn nội bộ; tại đó mọi thao tác vẫn đi qua các quy tắc nghiệp vụ và kiểm tra quyền của chính người dùng. Công cụ riêng của dịch vụ gồm lưu và xóa ghi nhớ và tìm lại hội thoại cũ.

Tầng thứ ba là mô hình ngôn ngữ Claude, được gọi qua giao diện lập trình bên ngoài; tên mô hình, mức suy nghĩ và số token tối đa đều cấu hình được. Câu trả lời được truyền về giao diện theo từng phần bằng SSE. Dữ liệu của module gồm hội thoại và tin nhắn, thẻ xác nhận hoặc câu hỏi đang chờ, bộ nhớ dài hạn (phạm vi toàn cục hoặc theo dự án; loại sở thích, ngữ cảnh, thói quen), cài đặt người dùng và nhật ký lượng sử dụng của từng lượt gọi.

## Kết luận chương

Chương 3 đã hoàn thành việc đặc tả, phân tích và thiết kế chi tiết hệ thống quản lý công việc. Phần đặc tả xác định rõ yêu cầu chức năng và phi chức năng, năm nhóm actor và 16 use case được tổ chức thành 7 nhóm, trong đó mười use case chủ chốt được trình bày bằng biểu đồ use case riêng. Phần phân tích làm rõ tám kịch bản chính và mười luồng nghiệp vụ qua biểu đồ hoạt động có làn.

Phần thiết kế chi tiết hóa các quyết định kỹ thuật: API Gateway xử lý định tuyến và đọc mã đăng nhập, năm dịch vụ nghiệp vụ là Identity, Workspace, Work, Notification và AI, mỗi dịch vụ chỉ sở hữu bảng dữ liệu của mình trong một cơ sở dữ liệu PostgreSQL chung; sự kiện thông báo đi qua hộp thư sự kiện và Kafka để không mất dữ liệu. Sơ đồ lớp và sơ đồ thực thể được lấy trực tiếp từ mã nguồn, nên phản ánh đúng hệ thống đã cài đặt.

Cuối cùng, các module chuyên biệt về thông báo, báo cáo tiến độ và đóng góp, dự án mẫu, tích hợp GitHub và trợ lý AI được thiết kế để đáp ứng các yêu cầu phi chức năng về tính toàn vẹn, hiệu năng và bảo mật. Các nội dung này là cơ sở cho việc cài đặt, kiểm thử và đánh giá ở Chương 4.
