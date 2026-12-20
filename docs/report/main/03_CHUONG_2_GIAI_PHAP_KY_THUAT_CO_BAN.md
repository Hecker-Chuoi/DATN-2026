# CHƯƠNG 2. XÂY DỰNG CÁC GIẢI PHÁP KỸ THUẬT CỐT LÕI

Chương này trình bày bảy bài toán kỹ thuật cốt lõi của hệ thống quản lý công việc và giải pháp cho từng bài toán. Mỗi mục lớn của chương nói về một bài toán: mở đầu bằng việc giới thiệu bài toán, mục tiêu, phạm vi và các thách thức, sau đó đến các mục con trình bày giải pháp chi tiết cho chính bài toán đó. Trọng tâm là bài toán **quản trị dự án và quản lý công việc** (mục 2.2): loại công việc, trạng thái, quy trình, liên kết giữa các công việc, tùy biến theo ngành và giai đoạn làm việc. Chương dùng tiếng Việt theo đúng tên hiển thị trên giao diện; tên trong mã nguồn (đặt trong dấu huyền) chỉ nêu khi cần đối chiếu.

## 2.1. Bài toán xác thực và phân quyền

### 2.1.1. Giới thiệu bài toán

Hệ thống phục vụ nhiều tổ chức, mỗi tổ chức có nhiều dự án và mỗi dự án có nhiều thành viên với trách nhiệm khác nhau. Bài toán đặt ra là mỗi người chỉ cần đăng nhập một lần, nhưng chỉ nhìn thấy và thao tác được trên những gì mình được cấp quyền. Quyền được xét ở hai phạm vi lồng nhau: **không gian làm việc** (nơi một tổ chức đặt nhiều dự án) và **dự án**.

### 2.1.2. Đầu vào và đầu ra

Đối với bài toán này, đầu vào và đầu ra khá rõ ràng. Hệ thống nhận thông tin đăng nhập (tài khoản và mật khẩu, hoặc tài khoản Google), vai trò của người dùng ở không gian làm việc và ở dự án, và lời mời do quản trị viên gửi. Từ đó hệ thống trả về một phiên đăng nhập hợp lệ tự gia hạn được, quyết định được hoặc không được thực hiện từng thao tác (xem, tạo dự án, quản lý thành viên, tạo việc, chuyển trạng thái, quản lý giai đoạn, …), và bản ghi thành viên chỉ được tạo khi người được mời đồng ý.

### 2.1.3. Các thách thức chính

Thách thức đầu tiên là không tự viết lại việc lưu mật khẩu và cấp mã truy cập, vì đây là nơi sai sót dễ dẫn tới lỗ hổng. Thứ hai, hệ thống gồm nhiều dịch vụ, mỗi dịch vụ phải tự kiểm tra quyền mà không gọi lại máy chủ định danh ở từng yêu cầu. Thứ ba, quyền của dự án phải do quản trị viên tự điều chỉnh được (ví dụ cho Người xem được giao việc) nên không thể viết cứng vào mã. Thứ tư, quyết định phải **an toàn khi có sự cố**: không xác định được dự án hoặc dịch vụ phụ thuộc không trả lời thì phải từ chối, không được cho qua. Cuối cùng, việc thêm thành viên không được kéo người dùng vào nơi họ không biết.

Để giải quyết các thách thức này, hệ thống dùng máy chủ định danh chuyên dụng cho xác thực, mô hình quyền hai cấp lưu thành dữ liệu với nguyên tắc mặc định từ chối, và cơ chế lời mời. Các mục tiếp theo trình bày từng phần.

### 2.1.4. Xác thực tập trung

Việc đăng nhập, lưu mật khẩu và cấp mã truy cập được giao cho một máy chủ định danh chuyên dụng (Keycloak) theo các chuẩn OAuth2 và OpenID Connect. Mọi yêu cầu từ trình duyệt đi qua **cổng giao tiếp API**; cổng này đọc mã truy cập từ tiêu đề xác thực hoặc từ cookie chỉ gửi qua giao thức web (httpOnly, mã độc trên trang không đọc được cookie này), rồi chuyển tiếp xuống dịch vụ phía sau. Các dịch vụ nghiệp vụ chỉ kiểm tra chữ ký và thời hạn của mã chứ không gọi lại máy chủ định danh ở từng yêu cầu [25].

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as Giao diện
    participant GW as Cổng giao tiếp API
    participant KC as Máy chủ định danh
    participant SV as Dịch vụ nghiệp vụ
    U->>FE: Nhập tài khoản, mật khẩu
    FE->>KC: Đăng nhập
    KC-->>FE: Mã truy cập và mã gia hạn
    FE->>GW: Gọi API kèm mã truy cập
    GW->>SV: Chuyển tiếp yêu cầu kèm mã
    SV->>SV: Kiểm tra chữ ký, thời hạn, vai trò
    SV-->>FE: Kết quả
    Note over FE,GW: Mã hết hạn thì giao diện tự dùng mã gia hạn xin mã mới
```

Đăng ký tài khoản mới tạo tài khoản ở trạng thái chờ và gửi thư xác thực; chỉ sau khi bấm liên kết trong thư mới đăng nhập được. Người dùng cũng có thể đăng nhập bằng tài khoản Google. Quản trị hệ thống quản lý người dùng và được bỏ qua kiểm tra quyền ở cấp dự án.

### 2.1.5. Phân quyền trong không gian làm việc

Không gian làm việc dùng **thang bậc** bốn vai trò: Chủ sở hữu > Quản trị viên > Thành viên > Khách. Mỗi thao tác khai báo bậc tối thiểu, người dùng có bậc từ đó trở lên thì được phép.

**Bảng 2.1: Bậc tối thiểu cho từng thao tác trong không gian làm việc**

| Thao tác | Bậc tối thiểu |
| :--- | :--- |
| Xem không gian làm việc, danh sách thành viên | Khách |
| Tạo dự án | Thành viên |
| Mời, xóa, đổi vai trò thành viên; sửa thông tin | Quản trị viên |
| Xóa, khôi phục không gian làm việc; cấp, thu hồi vai trò Chủ sở hữu | Chủ sở hữu |

Hai quy tắc đi kèm: người ngoài nhận lỗi 404 thay vì 403 để không lộ sự tồn tại của không gian làm việc, và luôn phải còn ít nhất một Chủ sở hữu.

### 2.1.6. Phân quyền trong dự án

Quyền trong dự án là **dữ liệu**, không viết cứng trong mã: mỗi dự án có các vai trò, mỗi vai trò gắn một tập trong 15 quyền, và quản trị viên dự án tự bật tắt được.

**Bảng 2.2: Các quyền của dự án**

| Nhóm | Quyền |
| :--- | :--- |
| Dự án | Quản trị dự án; xem dự án |
| Công việc | Tạo; sửa; xóa; chuyển trạng thái; giao việc |
| Giai đoạn, phát hành | Quản lý giai đoạn; quản lý phiên bản phát hành |
| Bình luận | Tạo; sửa, xóa bình luận của mình; xóa bình luận của mọi người |
| Tệp đính kèm | Xóa tệp của mình; xóa tệp của mọi người |

Khi tạo dự án, hệ thống gieo sẵn ba vai trò: **Quản trị viên** (đủ quyền), **Thành viên** (làm việc với công việc và bình luận) và **Người xem** (chỉ xem). Khi kiểm tra, hệ thống xét theo thứ tự và **mặc định từ chối**:

```mermaid
flowchart LR
    S["Yêu cầu thao tác"] --> A{"Trưởng dự án, người tạo,<br/>hoặc quản trị không gian làm việc?"}
    A -- "Có" --> OK["Cho phép"]
    A -- "Không" --> B{"Vai trò trong dự án<br/>có quyền này?"}
    B -- "Có" --> OK
    B -- "Không / không có vai trò" --> D["Từ chối"]
```

Mọi điểm cuối đều khai báo quyền cần có và được kiểm tra ở phía máy chủ; giao diện chỉ ẩn nút cho tiện.

### 2.1.7. Lời mời tham gia

Thêm thành viên **không ghi thẳng** vào dự án hay không gian làm việc. Quản trị viên tạo một lời mời; chỉ khi người được mời chấp nhận thì bản ghi phân vai mới được tạo. Cách làm này tránh kéo người vào nơi họ không biết, và là một điểm phát sinh thông báo (mục 2.5).

```mermaid
sequenceDiagram
    actor A as Quản trị viên
    actor B as Người được mời
    participant S as Hệ thống
    A->>S: Mời B vào dự án, chọn vai trò
    S->>S: Tạo lời mời "chờ trả lời"
    S-->>B: Thông báo và thư điện tử
    alt B chấp nhận
        B->>S: Chấp nhận
        S->>S: Tạo phân vai cho B
        S-->>A: Thông báo lời mời được chấp nhận
    else B từ chối
        B->>S: Từ chối
        S-->>A: Thông báo lời mời bị từ chối
    end
```

## 2.2. Bài toán quản trị dự án và quản lý công việc (trọng tâm)

### 2.2.1. Giới thiệu bài toán

Mỗi ngành làm việc theo một cách riêng. Nhóm phần mềm cần loại công việc "sự cố" và bước "kiểm thử"; nhóm tiếp thị cần "bài viết SEO" và bước "duyệt nội dung"; một dự án mở quán cà phê cần các giai đoạn "Pháp lý, mặt bằng", "Thi công nội thất", "Tuyển dụng và khai trương". Bài toán là xây dựng một nơi để lập kế hoạch và theo dõi công việc theo đúng cách làm của từng nhóm: tự đặt loại công việc, tự đặt các trạng thái và đường đi giữa chúng, nối các công việc phụ thuộc nhau và chia dự án thành các giai đoạn, mà vẫn giữ cho dữ liệu luôn hợp lệ.

Ví dụ xuyên suốt mục này là dự án mở quán cà phê có mã **MOC**. Các công việc của dự án được đánh mã MOC-1, MOC-2, …

### 2.2.2. Mục tiêu và phạm vi

Mục tiêu của bài toán là để mỗi nhóm tự cấu hình cách làm việc của mình mà không cần sửa mã. Phạm vi gồm sáu mảng. Mảng đầu tiên là dự án và công việc: tạo dự án dùng được ngay, mỗi công việc có mã dễ nhớ và nằm đúng tầng của cây công việc. Mảng thứ hai là trạng thái và quy trình: nhóm tự đặt trạng thái và đường đi giữa các trạng thái, nhưng cấu hình luôn hợp lệ và mỗi lần chuyển trạng thái đều được kiểm tra và ghi lịch sử. Mảng thứ ba là liên kết, nối các công việc phụ thuộc nhau mà không tạo vòng lặp bế tắc. Mảng thứ tư là tùy biến theo ngành, gồm nhãn, thành phần, phiên bản phát hành và trường tùy chỉnh do dự án tự định nghĩa. Mảng thứ năm là thuộc tính, tìm kiếm và sắp xếp, với bộ lọc linh hoạt, sắp xếp thẻ nhanh và nhật ký thay đổi. Mảng cuối cùng là giai đoạn: bắt đầu, theo dõi và kết thúc từng giai đoạn, trong đó việc dở dang được chuyển tiếp hợp lý. Sáu mảng này được giải quyết lần lượt ở các mục sau.

Ngoài phạm vi mục này: ai được phép làm gì (mục 2.1), điểm đóng góp và biểu đồ tiến độ (mục 2.3).

### 2.2.3. Các thách thức chính

Thách thức lớn nhất là tính linh hoạt đi đôi với tính đúng đắn. Nếu viết cứng quy trình vào mã thì mỗi ngành mới lại phải sửa mã; nếu để người dùng đặt tự do thì cấu hình dễ hỏng, ví dụ xóa trạng thái cuối cùng của nhóm "Hoàn thành" khiến báo cáo không còn đếm được việc xong. Tiếp theo, cây công việc phải đủ nông để tính tiến độ nhưng đủ sâu cho nhu cầu thực tế. Các liên kết phụ thuộc có thể tạo vòng khép kín (A chặn B, B chặn C, C chặn A) làm cả ba việc bị khóa vĩnh viễn. Nhiều người cùng tạo việc hoặc cùng sửa một thẻ thì mã công việc không được trùng và không được ghi đè lên nhau. Cuối cùng, khi kết thúc một giai đoạn, việc dang dở phải được chuyển đi mà số liệu của giai đoạn đã đóng vẫn phản ánh đúng những gì đã đạt được.

### 2.2.4. Tổng quan giải pháp

Ý tưởng xuyên suốt là **không viết cứng quy trình làm việc vào mã**: loại công việc, trạng thái, bước chuyển, nhãn, trường tùy chỉnh đều là dữ liệu của từng dự án, hệ thống chỉ giữ các quy tắc bảo đảm cấu hình luôn hợp lệ. Nhờ vậy cùng một hệ thống phục vụ được nhóm phần mềm, nhóm tiếp thị hay một quán cà phê. Hai nguyên tắc đi kèm:

Giải pháp dựa trên hai nguyên tắc. Nguyên tắc thứ nhất là **logic dựa vào nhóm trạng thái chứ không dựa vào tên**: người dùng đặt tên trạng thái tùy ý, nhưng báo cáo, tiến độ và điểm đóng góp đều xét theo nhóm (Cần làm, Đang làm, Hoàn thành). Nguyên tắc thứ hai là **mọi đường đổi trạng thái đi qua một máy trạng thái duy nhất**, nhờ vậy ràng buộc luôn được kiểm tra dù thao tác đến từ nút bấm, kéo thả trên bảng hay tích hợp GitHub.

Các mục tiếp theo lần lượt trình bày mô hình dự án, loại công việc, trạng thái, quy trình, liên kết, mức tùy biến, thuộc tính công việc và giai đoạn.

### 2.2.5. Mô hình dự án và bộ sinh mã công việc

Dự án thuộc một không gian làm việc, có trưởng dự án, khung thời gian và **loại dự án**:

**Bảng 2.3: Các loại dự án**

| Loại dự án | Cách làm việc | Bảng tiến độ mặc định |
| :--- | :--- | :--- |
| Theo giai đoạn | Chia thành các giai đoạn lần lượt, chỉ tập trung vào giai đoạn đang chạy | Chỉ hiện việc của giai đoạn đang chạy |
| Bảng công việc liên tục | Việc phát sinh đến đâu làm đến đó, kiểm soát bằng giới hạn việc đang làm | Hiện toàn bộ việc của dự án |
| Nghiệp vụ doanh nghiệp | Như bảng liên tục | Hiện toàn bộ việc của dự án |

Mỗi công việc có mã dễ nhớ dạng MOC-12 (mã dự án và số thứ tự). Số thứ tự do **dãy số riêng của cơ sở dữ liệu** cấp cho từng dự án nên không trùng dù nhiều người tạo việc cùng lúc. Dự án bị xóa là xóa mềm để khôi phục được. Khi tạo dự án, hệ thống gieo sẵn một bộ cấu hình tối thiểu để dùng ngay:

```mermaid
flowchart LR
    P["Tạo dự án"] --> T["3 loại công việc<br/>Hạng mục lớn, Công việc, Công việc con"]
    P --> S["3 trạng thái<br/>Cần làm, Đang làm, Hoàn thành"]
    P --> W["Quy trình 3 bước chuyển<br/>bắt đầu, hoàn thành, mở lại"]
    P --> M["Sơ đồ quy trình<br/>gán quy trình cho cả 3 loại"]
    P --> B["Bảng tiến độ 3 cột"]
    P --> R["3 vai trò và ma trận quyền"]
```

### 2.2.6. Loại công việc và phân cấp ba tầng

Loại công việc cho biết một việc "là gì" và nằm ở tầng nào của cây, qua **mức phân cấp** 1, 0 hoặc -1. Tên hiển thị được Việt hóa trung tính (hạng mục lớn, yêu cầu, công việc, sự cố, công việc con) để người ngoài ngành phần mềm dễ hiểu.

**Bảng 2.4: Ma trận hợp lệ giữa công việc cha và công việc con**

| Loại con (mức) | Cha hợp lệ | Quy tắc |
| :--- | :--- | :--- |
| Hạng mục lớn (1) | Không có cha | Luôn là gốc của cây |
| Yêu cầu, công việc, sự cố (0) | Không có cha hoặc hạng mục lớn | Đứng riêng hoặc thuộc một hạng mục lớn |
| Công việc con (-1) | Công việc mức 0 | Bắt buộc có cha, không lồng công việc con trong công việc con |

```mermaid
flowchart TD
    E["Hạng mục lớn - mức 1"] --> T1["Công việc - mức 0"]
    E --> T2["Yêu cầu - mức 0"]
    E --> T3["Sự cố - mức 0"]
    T1 --> S1["Công việc con - mức -1"]
    T1 --> S2["Công việc con - mức -1"]
    T4["Công việc đứng riêng - mức 0"] --> S3["Công việc con - mức -1"]
```

Hệ thống kiểm tra ma trận này mỗi khi tạo hoặc đổi cha, kèm các điều kiện biên: không tự làm cha của mình, cha cùng dự án và chưa bị xóa. Giới hạn ba tầng là lựa chọn có chủ ý để cây đủ nông cho việc tính tiến độ và điểm, đồng thời là hạn chế với các ngành cần nhiều tầng hơn (Chương 4).

Ví dụ: trong dự án MOC, "Thi công nội thất" (MOC-3) là hạng mục lớn; "Lắp hệ thống điện" (MOC-7) là công việc thuộc MOC-3; "Kéo dây ổ cắm quầy bar" (MOC-12) là công việc con của MOC-7.

Quản trị viên dự án được thêm, sửa, xóa loại công việc theo ngành ("yêu cầu khách hàng", "bài viết SEO", …) với các ràng buộc: tên và mã không trùng; không đổi mức của loại đã có công việc; luôn còn ít nhất một loại ở mỗi mức; không xóa loại đang được dùng.

### 2.2.7. Trạng thái công việc

Mỗi trạng thái thuộc một dự án, có tên, màu và **nhóm trạng thái**: Cần làm, Đang làm hoặc Hoàn thành. Tên do người dùng tự đặt theo ngành ("Đang duyệt mã", "Sẵn sàng nghiệm thu"…), nhưng mọi logic của hệ thống (báo cáo, tiến độ việc cha, điểm đóng góp, kết thúc giai đoạn) dựa vào **nhóm** chứ không dựa vào **tên**, nên một việc "xong" luôn được nhận diện đúng.

```mermaid
flowchart LR
    subgraph N1["Nhóm Cần làm"]
        A["Cần làm"]
        A2["Chờ duyệt yêu cầu"]
    end
    subgraph N2["Nhóm Đang làm"]
        B["Đang làm"]
        B2["Đang duyệt mã"]
        B3["Đang kiểm thử"]
    end
    subgraph N3["Nhóm Hoàn thành"]
        C["Hoàn thành"]
        C2["Đã nghiệm thu"]
    end
    N1 --> N2 --> N3
```

Để cấu hình không bị hỏng: tên trạng thái không trùng trong dự án; mỗi nhóm luôn còn ít nhất một trạng thái (không xóa hoặc đổi nhóm của trạng thái cuối cùng trong nhóm); không xóa trạng thái đang có việc dùng; khi xóa được thì các bước chuyển và cột bảng liên quan bị xóa theo. Việc mới luôn bắt đầu ở trạng thái đầu tiên của nhóm Cần làm.

### 2.2.8. Quy trình, bước chuyển và máy trạng thái

**Quy trình** là tập các **bước chuyển**, mỗi bước đi từ trạng thái nguồn tới trạng thái đích. Quy trình mặc định có ba bước:

```mermaid
stateDiagram-v2
    [*] --> CanLam: Tạo việc
    CanLam: Cần làm
    DangLam: Đang làm
    HoanThanh: Hoàn thành
    CanLam --> DangLam: Bắt đầu
    DangLam --> HoanThanh: Hoàn thành
    HoanThanh --> CanLam: Mở lại
```

Quản trị viên tạo thêm bước chuyển bất kỳ giữa hai trạng thái của dự án (đích khác nguồn, không trùng cặp). **Sơ đồ quy trình** gán quy trình cho từng loại công việc, ví dụ "sự cố" có thêm bước kiểm thử còn "công việc" đi đường ngắn. Mỗi bước chuyển mang ba cấu hình lưu dạng JSON nên thêm quy tắc mới không đổi cấu trúc dữ liệu:

Một bước chuyển có thể mang ba loại cấu hình. **Điều kiện** quyết định bước có hiện ra không (chỉ người được giao, chỉ người tạo, hoặc cần một quyền cụ thể). **Bộ kiểm tra** chạy trước khi chuyển (bắt buộc có kết quả xử lý, điền một số trường, hoặc mọi việc con phải xong). **Hàm sau chuyển** là việc tự động sau khi chuyển (ghi mốc thời gian, nhật ký, lưu bình luận đi kèm).

Hệ thống thực hiện một bước chuyển như sau:

```mermaid
flowchart TD
    S["Người dùng chọn bước chuyển"] --> A{"Bước thuộc quy trình<br/>và xuất phát từ trạng thái hiện tại?"}
    A -- "Không" --> X1["Lỗi 400"]
    A -- "Có" --> B{"Thỏa điều kiện?"}
    B -- "Không" --> X2["Lỗi 403"]
    B -- "Có" --> C{"Thỏa bộ kiểm tra?"}
    C -- "Không" --> X1
    C -- "Có" --> D{"Còn việc chặn chưa xong<br/>hoặc việc con chưa xong?"}
    D -- "Có" --> X1
    D -- "Không" --> E{"Đích thuộc nhóm Hoàn thành<br/>và người dùng không phải quản trị viên?"}
    E -- "Có" --> R["Tạo yêu cầu Tạm hoàn thành<br/>giữ nguyên trạng thái"]
    E -- "Không" --> F["Đổi trạng thái"]
    F --> G["Chạy các việc tự động sau chuyển, ghi nhật ký"]
    G --> H["Lan truyền lên việc cha"]
    H --> I["Ghi sổ đóng góp, phát sự kiện"]
```

Trạng thái được **lan truyền cha–con** hai chiều: việc con bị mở lại thì việc cha đã hoàn thành tự mở lại; việc con bắt đầu làm thì việc cha còn ở nhóm Cần làm tự chuyển sang đang làm. Mọi đường đổi trạng thái, kể cả kéo thả thẻ trên bảng tiến độ, đều đi qua máy trạng thái này để ràng buộc luôn được kiểm tra và báo cáo luôn đúng.

### 2.2.9. Liên kết giữa các công việc

Công việc liên kết với nhau theo bốn loại, mỗi loại đọc được theo hai chiều:

**Bảng 2.5: Các loại liên kết giữa công việc**

| Loại | Từ việc nguồn | Từ việc đích | Tạo phụ thuộc thực thi |
| :--- | :--- | :--- | :-: |
| Chặn | Chặn tiến độ của | Bị chặn tiến độ bởi | Có |
| Gây ra | Gây ra | Bị gây ra bởi | Có |
| Trùng lặp | Trùng lặp với | Bị trùng lặp bởi | Không, nhưng tự đóng việc nguồn |
| Liên quan | Liên quan tới | Liên quan tới | Không |

Mỗi liên kết chỉ lưu một bản ghi, chiều ngược lại được suy ra khi hiển thị. Hệ thống từ chối tự liên kết, liên kết với việc đã xóa, liên kết giữa cha và con ruột, liên kết chặn trực tiếp giữa hạng mục lớn và công việc con, và liên kết đã tồn tại.

**Chặn vòng lặp phụ thuộc.** Nếu A chặn B, B chặn C rồi C chặn A thì cả ba bị khóa vĩnh viễn. Trước khi lưu một liên kết chặn từ A tới B, hệ thống dùng thuật toán tìm kiếm theo chiều sâu (DFS) [22] tìm đường đi từ B về A trong các liên kết đã có; có đường đi nghĩa là liên kết mới sẽ khép vòng nên bị từ chối kèm chu trình dễ đọc.

```mermaid
flowchart LR
    A["MOC-1"] -- "chặn" --> B["MOC-2"]
    B -- "chặn" --> C["MOC-3"]
    C -. "thêm liên kết chặn MOC-1<br/>tạo vòng, bị từ chối" .-> A
```

Liên kết còn tác động tới các phần khác: việc bị chặn bởi một việc chưa xong thì không hoàn thành được; chi tiết công việc có cờ cảnh báo "đang bị chặn", "xung đột phụ thuộc" và "xung đột thời gian" (hạn việc con muộn hơn hạn việc cha); đánh dấu trùng lặp sẽ đóng việc nguồn với kết quả "Trùng lặp" (người không phải quản trị viên chỉ tạo yêu cầu "Tạm hoàn thành", mục 2.3); liên kết chặn báo cho người thực hiện việc bị chặn.

### 2.2.10. Tùy biến theo ngành: trạng thái, loại công việc và trường tùy chỉnh

Gom lại, mức độ tùy biến mà dự án được phép:

**Bảng 2.6: Những gì người dùng được tùy biến**

| Đối tượng | Tùy biến được | Ràng buộc giữ cấu hình hợp lệ |
| :--- | :--- | :--- |
| Loại công việc | Thêm, sửa, xóa; đặt tên, màu, biểu tượng, mức phân cấp | Luôn còn một loại mỗi mức; không đổi mức hoặc xóa loại đang có việc |
| Trạng thái | Thêm, sửa, xóa; đặt tên, màu, chọn nhóm | Luôn còn một trạng thái mỗi nhóm; không xóa trạng thái đang có việc |
| Bước chuyển, quy trình | Tạo bước chuyển bất kỳ giữa hai trạng thái; thêm điều kiện, bộ kiểm tra, hàm sau chuyển; gán quy trình theo loại | Không trùng cặp, đích khác nguồn, cùng dự án |
| Cột bảng tiến độ | Gom một hoặc nhiều trạng thái vào một cột, đặt giới hạn việc đang làm | Một trạng thái không thuộc hai cột |
| Nhãn, thành phần, phiên bản phát hành | Tự tạo để phân loại công việc | Không trùng tên trong dự án |
| Trường tùy chỉnh | Định nghĩa thêm thông tin riêng của ngành | Khóa trường không trùng trong dự án |

**Trường tùy chỉnh** dành cho thông tin riêng của từng ngành (mã căn hộ, độ ngọt nông sản…). Mỗi trường được định nghĩa trong dự án với kiểu dữ liệu (văn bản, số, chọn một, chọn nhiều, ngày, người dùng, ô đánh dấu, đường dẫn) và loại công việc áp dụng; giá trị lưu trong một cột dạng JSON của công việc nên thêm trường không cần thêm cột hay bảng. Hiện hệ thống đã lưu và nhân bản được giá trị, nhưng **chưa có giao diện để người dùng tự tạo định nghĩa mới**, là việc để lại ở hướng phát triển.

### 2.2.11. Thuộc tính của công việc, tìm kiếm và sắp xếp

**Bảng 2.7: Thuộc tính chính của công việc**

| Nhóm | Thuộc tính | Ghi chú |
| :--- | :--- | :--- |
| Nội dung | Tiêu đề (bắt buộc, tối đa 500 ký tự), mô tả | Mô tả hỗ trợ định dạng văn bản |
| Mức ưu tiên | Thấp nhất, thấp, trung bình, cao, cao nhất | Mặc định là trung bình |
| Con người | Người báo cáo, người thực hiện | Người thực hiện phải là thành viên dự án; người báo cáo mặc định là người tạo |
| Ước lượng | Điểm ước lượng; thời gian ước lượng ban đầu, còn lại, đã dùng (tính bằng giây) | Công việc con không mang điểm riêng |
| Thời gian | Ngày bắt đầu, hạn chót, thời điểm giải quyết | Hạn của con không nên muộn hơn hạn của cha |
| Kết quả xử lý | Hoàn thành, đã sửa, không làm, trùng lặp, không tái hiện được | Ghi khi sang nhóm Hoàn thành, xóa khi mở lại |
| Phân loại | Nhãn (thẻ màu, nhiều nhãn mỗi việc), thành phần (có người phụ trách), phiên bản phát hành (ngày phát hành, đã phát hành, lưu trữ) | Do dự án tự định nghĩa |
| Mở rộng | Trường tùy chỉnh | Mục 2.2.10 |

**Lọc động.** Bộ lọc ghép các tiêu chí người dùng chọn (từ khóa, loại, trạng thái, mức ưu tiên, người thực hiện, giai đoạn, nhãn, hạn chót, ngày tạo…) thành một truy vấn duy nhất và lưu lại được thành bộ lọc riêng. **Giao việc** chỉ cần quyền giao việc, người được giao phải là thành viên dự án.

**Sắp xếp bằng LexoRank.** Nếu lưu vị trí bằng số nguyên liên tiếp thì mỗi lần chèn một thẻ vào giữa phải đánh số lại cả danh sách. Hệ thống dùng LexoRank [26]: mỗi việc có một chuỗi ký tự xếp hạng, thứ tự việc là thứ tự từ điển của các chuỗi; chèn giữa hai thẻ chỉ cần tính một chuỗi nằm giữa và ghi **đúng một bản ghi**, không ảnh hưởng các thẻ khác.

**Nhật ký thay đổi.** Mọi thay đổi trên công việc được ghi vào nhật ký chỉ thêm (trường nào đổi, giá trị cũ, mới, ai, lúc nào), phục vụ thẻ Lịch sử, truy vết trách nhiệm và dựng biểu đồ tiến độ (mục 2.3.6). Khi hai người cùng sửa một thẻ, cơ chế khóa lạc quan phát hiện xung đột và trả mã 409; giao diện đưa thẻ về chỗ cũ và tải lại bảng.

### 2.2.12. Giai đoạn, kho việc và bảng tiến độ

Dự án theo giai đoạn chia công việc thành các **giai đoạn** (Sprint trong Scrum): nhịp điệu lặp lại đều đặn mà dự án luôn tiến về đích. Nhóm phần mềm chia giai đoạn hai tuần; dự án mở quán cà phê chia thành "Pháp lý, mặt bằng", "Thi công nội thất", "Tuyển dụng và khai trương".

**Vòng đời một chiều:**

```mermaid
stateDiagram-v2
    [*] --> DuKien: Tạo giai đoạn
    DuKien: Dự kiến
    DangChay: Đang chạy
    DaDong: Đã đóng
    DuKien --> DangChay: Bắt đầu
    DangChay --> DaDong: Hoàn tất
    DuKien --> [*]: Xóa được, việc về kho việc
```

Các quy tắc chính: mỗi dự án chỉ có **một giai đoạn đang chạy** (được bảo đảm cả bằng ràng buộc ở cơ sở dữ liệu); bắt đầu phải có ngày kết thúc và các giai đoạn dự kiến được bắt đầu **lần lượt** theo thứ tự kế hoạch; giai đoạn đã đóng giữ lại để lưu vết và không mở lại được; công việc con luôn cùng giai đoạn với cha.

**Kho việc** là nơi cất những việc chưa lên kế hoạch làm: người dùng chủ động đưa việc vào kho, hoặc việc được trả về kho khi bị đưa ra khỏi giai đoạn. Kho việc hiển thị cùng giai đoạn đang chạy, giai đoạn dự kiến và giai đoạn đã hoàn tất. Việc không thuộc giai đoạn nào và cũng không nằm trong kho vẫn hiện trên bảng đang chạy. **Bảng tiến độ** có hai kiểu: theo giai đoạn (việc của giai đoạn đang chạy và việc chưa xếp vào giai đoạn, không gồm kho việc) và liên tục (toàn bộ việc); mỗi cột ánh xạ tới một hoặc nhiều trạng thái (mặc định mỗi trạng thái một cột), kéo thẻ sang cột khác là một bước chuyển trạng thái đi qua máy trạng thái. Hai công cụ hỗ trợ: **giới hạn việc đang làm** chặn thẻ đi vào cột đã đầy (kéo ra hoặc sắp xếp trong cột luôn được), và **phân làn công việc** chia bảng thành các làn ngang theo hạng mục lớn, người thực hiện hoặc mức ưu tiên.

**Hoàn tất giai đoạn** là bước tinh tế nhất:

```mermaid
sequenceDiagram
    actor PM as Quản trị viên dự án
    participant SV as Hệ thống
    PM->>SV: Hoàn tất giai đoạn, chọn nơi chuyển việc dang dở
    SV->>SV: Kiểm tra giai đoạn đang chạy, đích là kho việc<br/>hoặc giai đoạn chưa đóng cùng dự án
    SV->>SV: Phân loại việc xong hoặc chưa xong theo NHÓM trạng thái
    SV->>SV: LƯU BẢN CHỤP số liệu trước khi di chuyển
    SV->>SV: Chuyển việc chưa xong sang đích, việc con đi theo cha,<br/>việc đã xong GIỮ NGUYÊN giai đoạn cũ
    SV->>SV: Đặt trạng thái Đã đóng, đóng băng số liệu đóng góp
    SV-->>PM: Kết quả, thông báo cho các thành viên
```

Hai thứ tự này quan trọng: bản chụp phải lưu **trước** khi di chuyển để mô tả đúng những gì giai đoạn đạt được; việc đã xong phải **giữ nguyên** giai đoạn cũ, nếu không giai đoạn đã đóng trông như chẳng làm được gì và năng suất mất ý nghĩa.

## 2.3. Bài toán quản lý đóng góp và quản lý tiến độ

### 2.3.1. Giới thiệu bài toán

Khi nhiều người cùng làm một dự án, quản trị viên cần biết ai đã đóng góp bao nhiêu và dự án đang tiến triển ra sao. Bài toán gồm hai phần gắn với nhau: **xác nhận hoàn thành** và **tính điểm đóng góp** (ai làm xong việc gì, có đúng hạn không), và **theo dõi tiến độ** của từng giai đoạn bằng các biểu đồ. Số liệu phải công bằng, truy vết được và không đổi về sau khi giai đoạn đã đóng.

### 2.3.2. Mục tiêu và phạm vi

Mục tiêu là số liệu **công bằng, truy vết được và bất biến**. Cụ thể, một việc chỉ được tính là xong sau khi quản trị viên dự án xác nhận; mỗi thành viên có điểm đóng góp tính theo các việc đã hoàn thành, trễ hạn hoặc bị mở lại, truy vết được từng dòng; và quản trị viên xem được biểu đồ tiến độ, năng suất, luồng trạng thái, trong đó số liệu của giai đoạn đã đóng không đổi về sau. Phạm vi giới hạn ở cấp dự án và giai đoạn; hệ thống không dùng điểm này để đánh giá nhân sự ngoài dự án.

### 2.3.3. Các thách thức chính

Thứ nhất, nếu ai cũng tự đưa việc của mình sang "Hoàn thành" thì số liệu thiếu tin cậy, nhưng nếu chặn hẳn thì phải sửa mọi nơi đếm việc đã xong. Thứ hai, điểm phải công bằng: việc trễ hạn bị trừ, việc bị mở lại phải bù trừ, việc cha có việc con không được tính trùng điểm với việc con. Thứ ba, điểm phải truy vết được và không bị sửa lén về sau. Thứ tư, biểu đồ tiến độ cần biết trạng thái của từng việc tại từng ngày trong quá khứ, trong khi bảng công việc chỉ lưu trạng thái hiện tại.

### 2.3.4. Xác nhận hoàn thành

Chỉ quản trị viên dự án mới được đưa công việc vào nhóm Hoàn thành. Khi thành viên khác chọn "Hoàn thành", trạng thái **không đổi**; hệ thống tạo một yêu cầu "Tạm hoàn thành" chờ quản trị viên xác nhận hoặc từ chối. Giữ nguyên trạng thái trong lúc chờ giúp mọi báo cáo vẫn đúng mà không phải sửa từng nơi đếm việc đã xong.

```mermaid
flowchart LR
    M["Thành viên chọn Hoàn thành"] --> C{"Là quản trị viên?"}
    C -- "Có" --> D["Hoàn thành, ghi điểm"]
    C -- "Không" --> P["Yêu cầu chờ duyệt<br/>giữ nguyên trạng thái"]
    P --> A{"Quản trị viên"}
    A -- "Xác nhận" --> OK["Hoàn thành, ghi điểm"]
    A -- "Từ chối" --> RJ["Giữ nguyên, kèm lý do"]
```

### 2.3.5. Sổ ghi đóng góp

Điểm của từng người được ghi vào một sổ chỉ thêm, không sửa không xóa, nên truy vết được từng dòng. Khi việc hoàn thành, người thực hiện nhận điểm của việc; việc cha có việc con thì tính 0 để không trùng điểm. Trễ hạn bị trừ 10% mỗi ngày, tối đa 50% (việc 5 điểm trễ 2 ngày nhận 4,0 điểm), tính theo ngày thành viên báo hoàn thành chứ không theo ngày được duyệt. Việc bị mở lại thì ghi một dòng điểm âm bù lại. Khi đóng giai đoạn, số liệu đóng góp được đóng băng để không đổi về sau.

### 2.3.6. Quản lý tiến độ

Giai đoạn đã đóng đọc số liệu từ bản chụp lưu lúc đóng. Giai đoạn đang chạy được dựng bằng cách **phát lại nhật ký thay đổi**: từ nhật ký suy ra trạng thái từng việc tại từng ngày, rồi tính điểm còn lại so với đường lý tưởng giảm đều theo ngày làm việc. Cùng cách này tạo biểu đồ luồng trạng thái; năng suất làm việc so điểm cam kết với điểm hoàn thành của các giai đoạn đã đóng.

```mermaid
flowchart LR
    L["Nhật ký thay đổi"] --> R["Phát lại theo ngày"]
    R --> B["Biểu đồ tiến độ"]
    R --> C["Biểu đồ luồng trạng thái"]
    S["Bản chụp lúc đóng giai đoạn"] --> V["Năng suất làm việc"]
```

**Theo dõi tiến độ cả dự án.** Biểu đồ mô tả một giai đoạn, còn người quản lý cần biết cả dự án có kịp hạn hay không. Hệ thống tính tỷ lệ hoàn thành (theo số việc hoặc theo điểm, tùy cài đặt của dự án), liệt kê việc quá hạn và sắp đến hạn, rồi xếp dự án vào một trong ba mức: đúng tiến độ, có rủi ro, chậm tiến độ. Với từng thành viên, số điểm còn lại được so với năng lực suy ra từ lịch sử gần đây để cảnh báo sớm người có nguy cơ trễ.

**Cảnh báo nguy cơ chậm tiến độ theo thành viên.** Một dự án đúng tiến độ về tổng thể vẫn có thể có thành viên ôm quá nhiều việc trùng hạn, nên hệ thống dùng chỉ số **tỷ lệ áp lực hạn chót** (Deadline Pressure Ratio, DPR). Tại mỗi hạn chót d của một thành viên, DPR(d) bằng khối lượng còn lại của các việc phải xong đến ngày d (kể cả việc đã quá hạn) chia cho khối lượng người đó làm được đến ngày d. Khối lượng còn lại của một việc là số điểm của nó, hoặc phần điểm còn lại theo tỷ lệ thời gian còn lại trên ước lượng ban đầu nếu việc đã ghi nhận thời gian. Khối lượng làm được bằng **năng lực** (điểm mỗi ngày làm việc) nhân với số ngày làm việc còn lại, tính cả hai đầu và bỏ thứ Bảy, Chủ nhật. Năng lực lấy từ lịch sử: tổng điểm các việc đã xong trong 42 ngày gần nhất chia cho số ngày làm việc của khoảng đó; khi thành viên chưa có ít nhất ba việc có điểm đã hoàn thành thì dùng mức mặc định 1 điểm mỗi ngày và ghi rõ điều này trong lý do hiển thị. Ví dụ, người có năng lực 1,5 điểm mỗi ngày, còn 4 ngày làm việc mà phải xong 8 điểm thì DPR bằng 8 chia 6, xấp xỉ 1,33. Trên giao diện, chỉ số này nằm ở thẻ "Nguy cơ chậm tiến độ" của trang Báo cáo và được gọi là "Năng suất", kèm chú giải cách tính khi di chuột vào.

DPR lớn hơn 1,0 xếp vào mức Nguy cơ cao, lớn hơn 0,8 xếp vào mức Cần theo dõi, còn lại là An toàn; các ngưỡng này chỉnh được trong cấu hình. Việc đã quá hạn xếp riêng vào nhóm Quá hạn, việc chưa bắt đầu mà còn tối đa hai ngày làm việc tới hạn thì ít nhất ở mức Cần theo dõi, việc chưa có hạn hoặc chưa có điểm được đánh dấu riêng để không bị tính nhầm là an toàn. Danh sách thành viên được sắp theo mức nguy cơ kém, công việc chưa giao được thống kê riêng để người quản lý phân công. Chỉ số này tính trên công việc cấp cao nhất để không đếm trùng việc cha và việc con, và dùng số điểm tại thời điểm gọi nên phản ánh ngay khi đổi người thực hiện, ước lượng, trạng thái hoặc hạn chót.

## 2.4. Bài toán mẫu dự án

### 2.4.1. Giới thiệu bài toán

Dựng một dự án từ đầu (trạng thái, quy trình, vai trò, giai đoạn, công việc) tốn nhiều thời gian, trong khi các dự án cùng ngành thường giống nhau: mọi quán cà phê mới đều cần các việc về pháp lý, thi công, tuyển dụng. Bài toán là cho phép dùng lại một dự án có sẵn làm **mẫu** để tạo dự án mới nhanh, đúng ngày bắt đầu mới và đúng nhu cầu.

### 2.4.2. Phạm vi sao chép

Một mẫu phục vụ ba nhu cầu: tạo dự án mới từ mẫu có sẵn, lưu một dự án đang chạy tốt thành mẫu, và nhân bản một dự án. Cả ba dùng chung một cơ chế. Mẫu mang **cấu hình và kế hoạch** của dự án: trạng thái, loại công việc, quy trình, vai trò, giai đoạn và công việc (được đặt lại tiến độ). Mẫu **không mang dữ liệu phát sinh khi làm việc**: thành viên, bình luận, tệp đính kèm và nhật ký. Người dùng được chỉnh nhanh ngay lúc xem mẫu (đổi tên, bỏ bớt giai đoạn hoặc công việc) rồi tạo dự án bằng một thao tác, với mọi mốc thời gian tự dời theo ngày bắt đầu mới.

### 2.4.3. Các thách thức chính

Thách thức đầu tiên là sao chép **sâu** nhiều bảng có quan hệ chằng chịt (bước chuyển trỏ tới trạng thái, cột bảng trỏ tới trạng thái, việc trỏ tới giai đoạn và việc cha), nên mã định danh cũ phải được ánh xạ sang mã mới. Thứ hai, mọi mốc thời gian phải dời đồng loạt mà vẫn giữ khoảng cách giữa các mốc. Thứ ba, tạo dự án phải là thao tác tất cả hoặc không gì cả, không để lại dự án dở dang. Thứ tư, mẫu phải luôn toàn vẹn, không bỏ sót dữ liệu khi hệ thống thêm bảng mới.

### 2.4.4. Cơ chế sao chép dùng chung

Dự án mẫu chính là một dự án được đánh dấu là mẫu, nên mang đủ trạng thái, quy trình, vai trò, giai đoạn và công việc. Một cơ chế duy nhất phục vụ tạo từ mẫu, lưu thành mẫu và nhân bản. Thành viên, bình luận, tệp đính kèm và nhật ký không được sao chép; công việc sao chép được đặt lại tiến độ.

Khi nhân bản, mọi bản ghi mới được ghi cặp mã cũ–mới để nối lại các quan hệ (bước chuyển, cột bảng, việc với giai đoạn); cây công việc sao chép hai lượt để nối quan hệ cha–con đúng.

### 2.4.5. Dời mốc thời gian

Hệ thống tính độ dời bằng số ngày từ mốc gốc của mẫu đến ngày bắt đầu mới, rồi cộng độ dời đó vào mọi mốc (giai đoạn, hạn công việc, ngày phát hành, hạn dự án). Độ dài giai đoạn và khoảng cách giữa các mốc được giữ nguyên; giai đoạn sao chép về trạng thái dự kiến.

```mermaid
flowchart LR
    M["Mẫu: mốc gốc 05/01<br/>Giai đoạn 1: 05/01 - 19/01"] -- "độ dời +269 ngày" --> D["Dự án mới: bắt đầu 01/10<br/>Giai đoạn 1: 01/10 - 15/10"]
```

### 2.4.6. Tùy chỉnh trước khi tạo

Người dùng sửa ngay trong màn hình xem trước mẫu, rồi tạo dự án bằng **một yêu cầu duy nhất** trong một giao dịch: hoặc xong cả, hoặc hoàn tác sạch, không để dự án dở dang.

**Bảng 2.8: Tùy chỉnh được trước khi tạo dự án từ mẫu**

| Đối tượng | Được phép | Không được phép |
| :--- | :--- | :--- |
| Trạng thái, loại công việc | Đổi tên | Thêm, xóa (làm sau khi tạo để không gãy quy trình) |
| Giai đoạn | Đổi tên, bỏ qua | |
| Công việc | Đổi tiêu đề, bỏ qua | |

Bỏ một giai đoạn thì việc của giai đoạn đó về kho việc; bỏ một công việc cha thì mọi việc con bị bỏ theo.

### 2.4.7. Kiểm tra toàn vẹn

Bản thiết kế của mẫu được kiểm tra toàn vẹn ở bốn thời điểm (đánh dấu mẫu, xem trước, trước và sau khi nhân bản); có lỗi thì khóa nút dùng mẫu hoặc hoàn tác.

## 2.5. Bài toán thông báo

### 2.5.1. Giới thiệu bài toán

Người dùng cần biết kịp thời những thay đổi liên quan đến mình: được giao việc, bị nhắc tên, được mời vào dự án, việc sắp đến hạn. Bài toán là gửi thông báo đến **đúng người**, đúng kênh (chuông trên giao diện và thư điện tử), mà không làm chậm nghiệp vụ chính và không báo sai.

### 2.5.2. Mục tiêu và các nhóm thông báo

Hệ thống phát thông báo cho năm loại sự kiện: được giao việc hoặc có thay đổi trên việc mình liên quan, bị nhắc tên trong bình luận, được mời vào dự án hoặc không gian làm việc, việc sắp đến hạn, và kết quả xác nhận hoàn thành. Thông báo hiện ngay trên chuông, còn việc quan trọng gửi thêm thư điện tử. Mục tiêu là mỗi người chỉ nhận những gì mình muốn: bật tắt theo nhóm và theo kênh, tắt tiếng riêng từng dự án (một số loại bắt buộc luôn hiện).

### 2.5.3. Các thách thức chính

Thứ nhất, thông báo không được mất khi dịch vụ thông báo hoặc Kafka tạm ngừng. Thứ hai, không được báo cho một thay đổi chưa hề xảy ra, ví dụ nghiệp vụ bị hoàn tác sau khi đã gửi. Thứ ba, Kafka có thể giao lặp một sự kiện nhưng người dùng không được nhận thông báo trùng. Thứ tư, thông báo phải đẩy tới trình duyệt theo thời gian thực kể cả khi dịch vụ chạy nhiều bản sao.

### 2.5.4. Hộp thư sự kiện giao dịch

Hệ thống dùng Kafka kèm **hộp thư sự kiện giao dịch** [15], [23]: nghiệp vụ ghi sự kiện vào hộp thư **trong cùng giao dịch** với dữ liệu, nên nghiệp vụ bị hoàn tác thì sự kiện cũng biến mất. Một tiến trình nền mỗi giây đẩy sự kiện lên Kafka, dịch vụ thông báo nhận, lưu và đẩy xuống trình duyệt bằng WebSocket, đồng thời gửi thư điện tử với việc quan trọng.

```mermaid
flowchart LR
    A["Nghiệp vụ<br/>ví dụ giao việc"] -->|"cùng giao dịch"| B[("Hộp thư sự kiện")]
    B --> C["Tiến trình nền<br/>mỗi 1 giây"]
    C --> D["Kafka"]
    D --> E["Dịch vụ thông báo"]
    E --> F[("Kho thông báo")]
    E --> G["Chuông trên trình duyệt"]
    E --> H["Thư điện tử"]
```

### 2.5.5. Nội dung, độ tin cậy và cài đặt cá nhân

Bên phát tính sẵn người nhận, bên nhận dựng nội dung tiếng Việt cho 56 loại thông báo chia chín nhóm (công việc, phụ thuộc, xác nhận hoàn thành, bình luận, giai đoạn, nhắc hạn, thành viên, dự án, đóng góp). Kafka tạm ngừng thì sự kiện vẫn chờ và tự gửi tiếp. Kafka giao lặp không sinh thông báo trùng nhờ khóa duy nhất cho mỗi người và mỗi sự kiện. Người dùng bật tắt theo nhóm và kênh, tắt tiếng từng dự án; dịch vụ chạy nhiều bản sao vẫn đẩy đúng người nhờ Redis.

## 2.6. Bài toán tích hợp GitHub

### 2.6.1. Giới thiệu bài toán

Với dự án phần mềm, lập trình viên làm việc trên GitHub còn kế hoạch nằm trên bảng công việc; nếu hai nơi không nối với nhau thì phải cập nhật trạng thái bằng tay hai lần. Bài toán là liên kết dự án với một kho mã để công việc tự phản ánh tiến trình lập trình.

### 2.6.2. Phạm vi tích hợp

Tích hợp dành cho dự án phần mềm và gồm ba việc. Một là liên kết dự án với một kho GitHub, từ đó tự nhận sự kiện từ GitHub. Hai là gắn nhánh và yêu cầu hợp nhất (pull request) có chứa mã công việc vào đúng công việc, đồng thời tự cập nhật trạng thái theo tiến trình lập trình. Ba là đồng bộ hai chiều giữa Vấn đề (Issue) trên GitHub và công việc trên bảng.

### 2.6.3. Các thách thức chính

Thứ nhất, bảo mật: token truy cập kho phải được bảo vệ khi lưu, và sự kiện gửi đến phải được xác thực là từ GitHub thật. Thứ hai, nhận ra đúng công việc nào mà một yêu cầu hợp nhất nhắc tới. Thứ ba, không tự đóng công việc quá sớm khi một việc cần nhiều yêu cầu hợp nhất. Thứ tư, việc tự động chuyển trạng thái vẫn phải tuân thủ quy trình và quy tắc xác nhận hoàn thành.

### 2.6.4. Liên kết và xác thực sự kiện

Quản trị viên liên kết dự án với một kho GitHub bằng cấp quyền OAuth; token được mã hóa khi lưu, tham số trao đổi được ký, sự kiện GitHub gửi đến được xác thực chữ ký.

### 2.6.5. Xử lý sự kiện và đồng bộ hai chiều

```mermaid
flowchart TD
    E["Sự kiện từ GitHub"] --> T{"Loại"}
    T -- "Yêu cầu hợp nhất được mở" --> O["Chuyển công việc sang<br/>đang xem xét"]
    T -- "Yêu cầu hợp nhất được gộp" --> M{"Có từ khóa đóng việc<br/>như Closes, Fixes, Hoàn thành?"}
    M -- "Có" --> D["Chuyển công việc sang Hoàn thành"]
    M -- "Không" --> K["Chỉ gắn liên kết"]
    T -- "Vấn đề (Issue)" --> I["Đồng bộ công việc tương ứng"]
```

Hệ thống nhận ra mã công việc (ví dụ MOC-12) trong tên nhánh, tiêu đề và mô tả của yêu cầu hợp nhất rồi gắn vào công việc. Chỉ yêu cầu nhắm vào nhánh chính mới tự chuyển trạng thái, và việc đóng công việc bắt buộc có từ khóa đóng để việc cần nhiều yêu cầu không bị hoàn thành sớm. Mọi chuyển trạng thái đều đi qua máy trạng thái và quy tắc xác nhận hoàn thành. Chiều ngược lại, công việc hoàn thành thì Issue được đóng, đổi người thực hiện thì đồng bộ sang GitHub.

## 2.7. Bài toán trợ lý hỗ trợ quản lý công việc

### 2.7.1. Giới thiệu bài toán

Người dùng muốn hỏi bằng ngôn ngữ tự nhiên ("tuần này tôi còn việc gì?", "giao MOC-12 cho Lan") thay vì lần qua nhiều màn hình. Bài toán là xây dựng một trợ lý dùng mô hình ngôn ngữ lớn (Claude) để tra cứu dữ liệu và thực hiện thao tác thay người dùng, nhưng **không vượt quyền** của họ và **không tự ý thay đổi dữ liệu**.

### 2.7.2. Mục tiêu và phạm vi

Trợ lý phục vụ hai nhóm việc. Nhóm thứ nhất là **tra cứu**: tìm công việc, xem việc của tôi, xem báo cáo tiến độ và đóng góp, trả lời dựa trên dữ liệu thật trong phạm vi quyền của người hỏi. Nhóm thứ hai là **thao tác**: tạo, sửa, giao việc, chuyển trạng thái, bình luận, liên kết, luôn qua thẻ xác nhận hiển thị nội dung sắp thực hiện. Khi yêu cầu còn thiếu hoặc mơ hồ, trợ lý hỏi ngược lại. Trợ lý nhớ ngữ cảnh hội thoại và bộ nhớ của người dùng, người dùng xem, sửa, xóa hoặc tắt được bộ nhớ này. Chi phí được giới hạn ở 40 lượt gọi mô hình mỗi người mỗi ngày.

### 2.7.3. Các thách thức chính

Thứ nhất, mô hình ngôn ngữ có thể hiểu sai nên mọi thao tác ghi dữ liệu phải qua người dùng duyệt. Thứ hai, trợ lý không được có quyền hơn người dùng: thao tác vượt quyền hay vi phạm quy tắc nghiệp vụ phải bị từ chối như khi người dùng tự làm. Thứ ba, yêu cầu có thể mơ hồ (hai người trùng tên) nên hội thoại phải tạm dừng để hỏi lại rồi tiếp tục đúng chỗ. Thứ tư, hội thoại dài vượt giới hạn ngữ cảnh của mô hình và mỗi lần gọi tốn chi phí, nên cần giới hạn lịch sử gửi đi và số lượt gọi.

### 2.7.4. Vòng lặp tác tử và ba loại công cụ

Trợ lý chạy trong một dịch vụ riêng (`ai-service`). Mỗi lượt hội thoại là một **vòng lặp**: gọi mô hình, nếu mô hình yêu cầu dùng công cụ thì xử lý theo loại công cụ, rồi gửi kết quả lại cho mô hình, lặp đến khi mô hình trả lời xong. Công cụ chia ba loại:

**Bảng 2.9: Ba loại công cụ của trợ lý**

| Loại | Hành vi | Ví dụ |
| :--- | :--- | :--- |
| Đọc | Chạy ngay, kết quả đưa lại cho mô hình | Tìm công việc, xem công việc, xem việc của tôi, báo cáo tiến độ, báo cáo đóng góp |
| Ghi | Tạo yêu cầu chờ duyệt và **dừng vòng lặp** cho đến khi người dùng quyết định | Tạo việc, tạo việc con, sửa, chuyển trạng thái, giao việc, bình luận, liên kết |
| Ngắt | Dừng vòng lặp để hỏi người dùng | Hỏi lại khi thiếu thông tin hoặc có nhiều lựa chọn |

```mermaid
flowchart TD
    U["Người dùng gửi tin"] --> L["Gọi mô hình"]
    L --> Q{"Mô hình cần công cụ?"}
    Q -- "Không" --> OK["Trả lời, kết thúc lượt"]
    Q -- "Đọc" --> R["Chạy ngay, trả kết quả cho mô hình"]
    R --> L
    Q -- "Ghi hoặc Ngắt" --> W["Lưu yêu cầu chờ, dừng lượt"]
    W --> H{"Người dùng"}
    H -- "Duyệt hoặc trả lời" --> X["Thực hiện, trả kết quả cho mô hình"]
    H -- "Từ chối hoặc bỏ qua" --> Y["Báo mô hình là không thực hiện"]
    X --> L
    Y --> L
```

Với thao tác ghi, người dùng thấy thẻ xác nhận nêu nội dung sắp thực hiện, có thể duyệt, sửa tham số rồi duyệt, hoặc từ chối; chỉ khi duyệt công cụ mới chạy. Khi người dùng gõ tin mới thay vì trả lời thẻ đang chờ, thẻ đó được coi là bị bỏ qua. Câu trả lời được truyền về trình duyệt theo từng phần qua kênh luồng sự kiện (SSE), nên người dùng thấy chữ hiện dần.

**Lựa chọn giải pháp: gọi công cụ thay vì truy hồi tăng cường (RAG).** Giải pháp của trợ lý là mô hình ngôn ngữ **gọi công cụ** (tool use, còn gọi là function calling): mô hình không tự biết dữ liệu của dự án mà yêu cầu một công cụ có tên và tham số xác định, hệ thống thực thi công cụ đó rồi trả kết quả lại cho mô hình. Hướng truy hồi tăng cường sinh văn bản (Retrieval-Augmented Generation, RAG) [29], tức là chia tài liệu thành đoạn, mã hóa thành vectơ và truy hồi các đoạn gần nghĩa để đưa vào câu hỏi, đã được cân nhắc nhưng không được chọn. Dữ liệu công việc là dữ liệu có cấu trúc, thay đổi liên tục và phân theo quyền, nên truy vấn trực tiếp qua giao diện của dịch vụ công việc cho kết quả chính xác, mới và đúng quyền, còn một chỉ mục vectơ phải đồng bộ lại sau mỗi thay đổi và khó giữ được ranh giới quyền theo từng người dùng. Vì vậy hệ thống không dùng mô hình mã hóa vectơ hay cơ sở dữ liệu vectơ; việc tìm lại hội thoại cũ chỉ là so khớp chuỗi trên cơ sở dữ liệu quan hệ (mục 2.7.6).

### 2.7.5. Bảo đảm quyền và quy tắc nghiệp vụ

Các công cụ không truy cập cơ sở dữ liệu mà gọi điểm cuối nội bộ của dịch vụ công việc, kèm khóa nội bộ và mã người dùng đang hỏi. Dịch vụ công việc kiểm tra quyền và quy tắc nghiệp vụ như với một thao tác do chính người dùng thực hiện (mục 2.1.6, 2.2.8); thao tác vượt quyền bị từ chối và trợ lý báo lại lý do. Nhờ vậy việc mô hình hiểu sai hay bị dẫn dắt cũng không thể phá vỡ phân quyền. Danh sách công cụ khai báo trong một tệp cấu hình (tên, loại, tham số, mẫu tóm tắt hiển thị trên thẻ), thêm công cụ mới không cần viết thêm mã gọi.

### 2.7.6. Quản lý ngữ cảnh, bộ nhớ và chi phí

**Lịch sử hội thoại.** Lịch sử gửi cho mô hình được cắt theo ngân sách ký tự; phần cũ bị cắt được tóm tắt và chèn vào đầu cửa sổ, kết quả công cụ cũ hơn ba lượt gần nhất được rút gọn để tiết kiệm.

**Bộ nhớ người dùng.** Trợ lý lưu các thông tin lâu dài (sở thích, quy ước làm việc) bằng một công cụ ghi nhớ và tìm lại trong các hội thoại cũ của chính người dùng bằng phép so khớp chuỗi (`ILIKE`) của PostgreSQL, trả tối đa 10 đoạn trích, không dùng vectơ nhúng; người dùng xem, sửa, xóa hoặc tắt bộ nhớ.

**Giới hạn chi phí.** Mỗi người dùng tối đa 40 lượt gọi mô hình mỗi ngày và mỗi lượt tối đa 8 vòng gọi công cụ; vượt thì trợ lý dừng và báo rõ. Mỗi hội thoại chỉ xử lý một lượt tại một thời điểm.

## 2.8. Tổng kết chương

Chương này đã trình bày bảy bài toán kỹ thuật cốt lõi và giải pháp tương ứng. Điểm chung là đưa quy tắc nghiệp vụ vào đúng tầng bảo đảm chúng: quyền được quyết định tập trung theo hướng từ chối mặc định; loại công việc, trạng thái và quy trình là dữ liệu do dự án tự cấu hình nhưng luôn được giữ hợp lệ; mọi thay đổi trạng thái đi qua một máy trạng thái duy nhất; số liệu báo cáo được chụp bất biến hoặc phát lại từ nhật ký; thông báo gắn với giao dịch qua hộp thư sự kiện; trợ lý chỉ thực hiện thao tác ghi sau khi người dùng duyệt và dưới đúng quyền của họ. Chương tiếp theo đặc tả yêu cầu, phân tích và thiết kế chi tiết hệ thống.
