# Hướng dẫn sửa báo cáo theo ý kiến của thầy

Tệp được đối chiếu: `Khung_DATN (1).md`. Mọi nội dung "sau khi sửa" dưới đây đã được kiểm với mã nguồn trong repo (đường dẫn ghi kèm). Những chỗ chưa kiểm chứng được bằng mã nguồn được đánh dấu **[CẦN XÁC NHẬN]**.

---

## PHẦN A. Yêu cầu của thầy và hiện trạng bản nộp

| # | Yêu cầu của thầy | Hiện trạng trong tệp | Mức độ |
|---|---|---|---|
| 1 | Không bỏ gạch đầu dòng đối phó; phải viết thành đoạn văn hoàn chỉnh. Phần kết luận là các câu rời rạc, xuống dòng liên tục. Còn nhiều gạch đầu dòng, nhất là phần cuối bài; sửa toàn diện | Còn hơn 40 dòng gạch đầu dòng ở 3.3.2, 3.3.3, 4.1.x, 4.2.1, 4.3.2, 4.5.1, 4.5.2; các dòng một câu ở 2.6; danh sách 10 use case ở 3.1.5; **toàn bộ mục KẾT LUẬN** (Nhược điểm, Hướng phát triển là các dòng ngắn tách rời) | Chưa đạt |
| 2 | Mục 2.7 gọi là RAG rồi lại giải thích không dùng embedding/vector. Thực tế là trợ lý gọi công cụ. Mô tả và đặt tên đúng; bài [2] chỉ dẫn như hướng đã cân nhắc rồi không chọn | Mục 2.7 vẫn viết "áp dụng hướng tiếp cận RAG", "agentic RAG", "vẫn tuân theo đúng ba bước của RAG". Bảng viết tắt còn dòng RAG; mục Nhược điểm còn nhắc "chỉ mục vector" | Chưa đạt |
| 3 | Chương 1 nói microservice có thể dùng DB và ngôn ngữ khác nhau, thực tế dùng chung 1 PostgreSQL, toàn Java. Phải nêu đây là lựa chọn có chủ đích ngay ở 1.2.1 | 1.2.1 **đã có** đoạn giải thích (cuối mục) nhưng chưa dùng chữ "lựa chọn có chủ đích", nói sai "chỉ truy cập **Schema** của riêng mình" (thực tế dùng chung schema `public`, tách theo bảng) và chưa nhắc "toàn bộ viết bằng Java" ở câu mở | Cần chỉnh nhỏ |
| 4 | Mục 2.3.4 nêu DPR và năng lực điểm mỗi ngày nhưng Chương 4 chưa có kết quả minh họa; phải bổ sung | Chương 4 không có hình/bảng nào cho DPR. Giao diện **đã có** (tab "Nguy cơ chậm tiến độ" trong trang Báo cáo) | Chưa đạt |
| 5 | Mục 1.2.4 dùng hai lần; Keycloak phải là 1.2.5 | Còn nguyên (cả Mục lục) | Chưa đạt |
| 6 | Mục 2.2 nhảy 2.2.2 → 2.2.4 | Còn nguyên | Chưa đạt |
| 7 | "2.7. Tổng kết chương" phải là 2.8 | Còn nguyên | Chưa đạt |
| 8 | "4.4. Đánh giá hệ thống" phải là 4.5 | Còn nguyên | Chưa đạt |
| 9 | Lời dẫn nội bộ sai: 2.4.1, 2.3.8, "Mục 2.5"; Danh mục hình nhảy 3.17 → 3.19; Hình 4.20 và 4.22 trùng tên | Còn nguyên, và phát hiện thêm nhiều chỗ sai cùng loại (xem Phần C) | Chưa đạt |
| 10 | Chính tả/ngữ pháp: "dsự án", "dữ liệu hãy ngữ cảnh", câu 2.1.1 đứt ở "từ, gọi tới Keycloak" | Còn nguyên cả ba, cộng thêm các lỗi khác (xem Phần D) | Chưa đạt |

Ngoài ý kiến của thầy, khi đối chiếu mã nguồn tôi tìm thêm các **số liệu lệch với source** (Phần F). Hội đồng dễ bắt các lỗi này hơn lỗi trình bày.

---

## PHẦN B. Sửa theo từng heading (nội dung sau khi sửa)

### B1. `1.2.1. Kiến trúc Microservice sử dụng chung 1 Cơ sở dữ liệu`

**Giữ** đoạn định nghĩa và đoạn đặc điểm. **Thay** đoạn bắt đầu "Tuy rằng theo chuẩn đầy đủ của Microservice..." bằng:

> Theo chuẩn đầy đủ của kiến trúc Microservice, mỗi dịch vụ có thể sở hữu một cơ sở dữ liệu riêng và dùng ngôn ngữ lập trình riêng. Đồ án **chủ động không áp dụng hai điểm này** mà chọn một cơ sở dữ liệu PostgreSQL dùng chung và một ngôn ngữ duy nhất là Java cho toàn bộ các dịch vụ. Đây là lựa chọn có chủ đích, phù hợp với phạm vi một nhóm nhỏ và một máy chủ triển khai, chứ không phải do chưa tách được. Việc dùng chung không có nghĩa là các dịch vụ đọc ghi lẫn vào bảng của nhau: mỗi dịch vụ chỉ truy cập các bảng của mình, giữ lịch sử migration riêng, và chỉ tham chiếu dữ liệu của dịch vụ khác qua mã định danh chứ không qua khóa ngoại. Riêng bảng hộp thư sự kiện (outbox) được dịch vụ công việc và dịch vụ không gian làm việc dùng chung. Về cơ sở dữ liệu, một PostgreSQL duy nhất giúp vận hành, sao lưu và theo dõi đơn giản hơn nhiều so với nhiều cơ sở dữ liệu. Về ngôn ngữ, việc dùng chung Java cho phép các dịch vụ dùng chung module `common` (hợp đồng sự kiện thông báo, các lớp phản hồi và ngoại lệ chuẩn) và nhóm chỉ cần một bộ kỹ năng. Cái giá phải trả là các dịch vụ chưa độc lập hoàn toàn về dữ liệu và cơ sở dữ liệu trở thành điểm lỗi chung. Vì mỗi dịch vụ chỉ truy cập bảng của mình nên khi quy mô tăng, việc tách thành cơ sở dữ liệu riêng cho từng dịch vụ không đòi hỏi đổi mã nghiệp vụ; hướng này được nêu lại ở mục 4.5.4.

Lý do sửa: mã nguồn không khai báo schema riêng (không có `default_schema`/`currentSchema` trong `application.yaml` của các dịch vụ), nên mọi bảng nằm chung schema `public`. "Schema riêng" là sai. Cách tách thật là theo bảng và theo bảng lịch sử Flyway (`flyway_work_schema_history`, `flyway_workspace_schema_history`, `flyway_notification_schema_history`).

---

### B2. Đánh số lại mục 1.2

| Hiện tại | Sửa thành |
|---|---|
| 1.2.4. Cơ sở dữ liệu | 1.2.4. Cơ sở dữ liệu (giữ) |
| 1.2.4. Keycloak | **1.2.5. Keycloak** |
| 1.2.6 Redis, 1.2.7 MinIO, 1.2.8, 1.2.9, 1.2.10 | giữ nguyên |

Trong 1.2.4 (Flyway) sửa câu cuối thành: "Flyway được dùng ở dịch vụ công việc, dịch vụ không gian làm việc, dịch vụ thông báo và dịch vụ trợ lý AI." Lý do: `ai-service` có `db/migration` (V1, V2).

---

### B3. Đánh số lại mục 2.2 (không có 2.2.3)

| Hiện tại | Sửa thành |
|---|---|
| 2.2.1 Loại công việc và phân cấp ba tầng | giữ |
| 2.2.2 Trạng thái công việc | giữ |
| 2.2.4 Luồng xử lý trạng thái công việc | **2.2.3** |
| 2.2.5 Liên kết giữa các công việc | **2.2.4** |
| 2.2.6 Tùy biến dự án theo ngành... | **2.2.5** |
| 2.2.7 Giai đoạn, kho công việc | **2.2.6** |

Đồng thời đổi: `2.7. Tổng kết chương` → `2.8. Tổng kết chương`; `4.4. Đánh giá hệ thống` → `4.5. Đánh giá hệ thống` (các mục 4.5.1–4.5.4 giữ nguyên). Sau đó **cập nhật lại Mục lục** (Update Field trong Word) vì Mục lục hiện còn ghi sai các số này.

---

### B4. `2.7. Giải pháp trợ lý AI` → đổi tên và viết lại phần mở đầu

**Đổi tên mục:** `2.7. Giải pháp trợ lý AI dựa trên gọi công cụ (tool use)`.

**Xóa** toàn bộ 3 đoạn bắt đầu "Để trợ lý trả lời dựa trên dữ liệu thật, đồ án áp dụng hướng tiếp cận RAG...", "Đồ án lựa chọn hướng truy xuất thông qua công cụ thường gọi là agentic RAG..." và "Như vậy, trợ lý vẫn tuân theo đúng ba bước của RAG...". **Thay bằng** 3 đoạn sau (đoạn mở đầu "Mô hình ngôn ngữ lớn hiểu được câu hỏi tự nhiên..." giữ, chỉ sửa lỗi chính tả, xem D):

> Có hai hướng để đưa dữ liệu thật của hệ thống vào câu trả lời của mô hình ngôn ngữ. Hướng thứ nhất là sinh câu trả lời tăng cường bằng truy xuất (Retrieval-Augmented Generation, RAG) [2]: tài liệu được chia thành các đoạn nhỏ, mỗi đoạn được chuyển thành vector bằng một mô hình embedding và lưu trong cơ sở dữ liệu vector; khi có câu hỏi, hệ thống tìm các đoạn gần nghĩa nhất rồi đưa vào ngữ cảnh của mô hình. Đồ án đã cân nhắc hướng này nhưng **không chọn**, vì dữ liệu của một hệ thống quản lý công việc không phải là kho văn bản. Công việc, trạng thái, người thực hiện, hạn chót, giai đoạn đều là các trường có cấu trúc trong cơ sở dữ liệu quan hệ, và những câu hỏi như "việc nào của tôi đang quá hạn" hay "dự án còn bao nhiêu việc chưa xong" cần lọc và đếm chính xác, điều mà tìm kiếm theo độ gần nghĩa không bảo đảm. Dữ liệu này còn thay đổi nhiều lần trong ngày nên một chỉ mục vector phải liên tục tạo lại embedding, nếu không sẽ trả về thông tin cũ. Ngoài ra, kho vector dùng chung khiến việc lọc theo quyền phức tạp và dễ để lộ dữ liệu giữa các dự án.
>
> Hướng thứ hai, cũng là hướng đồ án sử dụng, là để mô hình **gọi công cụ** (tool use, hay function calling). Hệ thống khai báo cho mô hình một danh sách công cụ, mỗi công cụ có tên, mô tả và các tham số đầu vào, tương ứng với một chức năng sẵn có của hệ thống như tìm công việc, xem tiến độ giai đoạn hay giao việc. Khi nhận câu hỏi, mô hình tự quyết định cần gọi công cụ nào; dịch vụ AI thực hiện lời gọi đó bằng cách gọi lại Work Service với danh tính của người hỏi rồi trả kết quả về cho mô hình, và mô hình có thể gọi tiếp nhiều công cụ trong cùng một lượt hỏi trước khi trả lời. Nhờ vậy câu trả lời luôn dựa trên dữ liệu mới nhất, mọi truy xuất đều đi qua kiểm tra quyền như thao tác thủ công, và hệ thống không phải vận hành thêm mô hình embedding hay cơ sở dữ liệu vector.
>
> Hạn chế của cách làm này là trợ lý chưa tìm kiếm được theo ngữ nghĩa trên các nội dung văn bản dài. Công cụ tìm công việc chỉ so khớp từ khóa trong tiêu đề và mô tả; tệp đính kèm chỉ đọc được từng tệp khi người dùng nêu tên. Nếu cần tìm theo nghĩa trên mô tả, bình luận hay tệp đính kèm, hướng mở rộng là bổ sung truy xuất vector cho riêng các nội dung văn bản này, bên cạnh cơ chế gọi công cụ hiện có.

**Sửa tiếp trong 2.7.1:**

- Đoạn "Hệ thống có 20 công cụ nghiệp vụ..." → thay bằng:
  > Hệ thống có 23 công cụ. Trong đó 19 công cụ nghiệp vụ được khai báo trong tệp cấu hình `agent-tools.yml` (11 công cụ đọc và 8 công cụ ghi), và 4 công cụ nội bộ của dịch vụ AI gồm hỏi lại người dùng, lưu ghi nhớ, xóa ghi nhớ và tìm lại hội thoại cũ. Công cụ chỉ đọc dữ liệu được chạy ngay, còn công cụ làm thay đổi dữ liệu phải chờ người dùng phê duyệt, để trợ lý không bao giờ tự ý sửa dữ liệu khi chưa được đồng ý.

  Nguồn: `backend/ai-service/src/main/resources/agent-tools.yml` có đúng 19 mục `- name:` (11 `kind: READ`, 8 `kind: WRITE`); `agent/tool/builtin/` có `AskUserTool`, `SaveMemoryTool`, `DeleteMemoryTool`, `SearchPastConversationsTool`. Bản nộp ghi "20 + 4" là sai.

- **Bảng 2.9** (đổi số thành **Bảng 2.3**) sửa lại:

| Loại | Cách xử lý | Ví dụ |
|---|---|---|
| Đọc | Chạy ngay, kết quả gửi lại cho mô hình | Tìm công việc, xem tiến độ giai đoạn, xem báo cáo đóng góp, đọc tệp đính kèm, lưu ghi nhớ |
| Ghi | Dừng lại, hiện thẻ xác nhận; chỉ chạy khi người dùng bấm Duyệt | Tạo công việc, tạo công việc con hàng loạt, sửa, giao, chuyển trạng thái, chuyển vào giai đoạn, bình luận, liên kết |
| Ngắt | Dừng vòng lặp để hỏi lại người dùng | Hỏi thêm thông tin khi thiếu hoặc mơ hồ (ví dụ có hai người cùng tên) |

  Lý do: không có công cụ "lập kế hoạch dự án" trong `agent-tools.yml`; công cụ ngắt duy nhất là `ask_user`; các công cụ ghi nhớ có `ToolKind.READ` nên chạy ngay, không qua thẻ duyệt.

**Sửa trong 2.7.2:**

- Đoạn "Mô hình." thay bằng:
  > Mô hình. Trợ lý gọi Claude qua Claude API bằng thư viện Java chính thức. Môi trường chạy thật dùng Claude Haiku 5.5 (`AI_AGENT_MODEL` trong `infrastructure/k8s/deploy.sh`) vì đây là mô hình có chi phí thấp và độ trễ nhỏ nhất trong họ Claude 5, đủ cho việc tra cứu và thao tác qua công cụ; việc tóm tắt lịch sử hội thoại cũng dùng mô hình này. Khi cần chất lượng cao hơn có thể đổi mô hình bằng cấu hình mà không sửa mã.

  **Xóa** các con số giá "0,10 / 0,50 USD", "1/20 Sonnet 5.5" nếu không có nguồn chính thức trích dẫn: không có số nào trong mã nguồn xác nhận chúng. **[CẦN XÁC NHẬN]** nếu muốn giữ thì phải thêm tài liệu tham khảo [3] là trang giá của nhà cung cấp.

- Đoạn "Kiểm soát chi phí:" **xóa câu** "Các thư viện trợ lý phổ biến thường mặc định khoảng 10 - 20 vòng..." (không có nguồn), giữ: mỗi người dùng tối đa 40 lần gọi mô hình mỗi ngày (`daily-request-limit-per-user: 40`), mỗi lượt hỏi tối đa 8 vòng dùng công cụ (`max-iterations: 8`).

- Đoạn "Ghi nhớ" giữ. Con số 120.000 ký tự khớp `history-char-budget: 120000`. "Giữ cố định danh sách công cụ để tận dụng bộ nhớ đệm" khớp `cacheControl(BetaCacheControlEphemeral)` trong `ClaudeLlmClient`.

**Các chỗ khác còn dùng chữ RAG / vector:**

- Bảng "Danh mục các từ và thuật ngữ viết tắt", dòng 10 (RAG): giữ nhưng thêm cuối chú giải "(hướng đã cân nhắc, không sử dụng, xem mục 2.7)", hoặc xóa dòng nếu muốn gọn.
- Mục KẾT LUẬN, Nhược điểm: xem B9, đã viết lại câu về "chỉ mục vector".

---

### B5. Kết quả minh họa DPR và năng lực điểm mỗi ngày (bổ sung vào Chương 4)

Chèn vào cuối `4.4.3. Giao diện báo cáo, đóng góp, thành viên, thông báo và trợ lý AI`, **sau Hình 4.22 (Năng suất làm việc)** và trước báo cáo đóng góp. Các hình sau đó dịch số thêm một (4.23 → 4.24, ..., 4.27 → 4.28).

**Việc bạn cần làm:** chụp màn hình dự án có dữ liệu, vào *Báo cáo → tab "Nguy cơ chậm tiến độ"* (`ProjectReportsPage.jsx`, thành phần `MemberRiskReport.jsx`). Nên chụp hai ảnh: (a) toàn tab với 5 thẻ số liệu và biểu đồ "Phân bổ khối lượng theo mức nguy cơ"; (b) sau khi bấm chọn một thành viên, hiện biểu đồ "Áp lực deadline — tên thành viên" cùng thẻ "Năng lực dự kiến". Nên chọn dự án có ít nhất một thành viên mức "Cần theo dõi" hoặc "Nguy cơ cao" để minh họa rõ.

**Đoạn văn chèn trước ảnh:**

> Báo cáo Nguy cơ chậm tiến độ hiện thực hóa tỉ lệ áp lực hạn chót (DPR) đã trình bày ở mục 2.3.4. Phía trên màn hình là các thẻ số liệu tổng hợp gồm số thành viên có nguy cơ, số công việc quá hạn, số công việc nguy cơ cao, số điểm còn lại và số công việc thiếu dữ liệu. Biểu đồ "Phân bổ khối lượng theo mức nguy cơ" xếp các thành viên theo mức nguy cơ, mỗi thanh chia khối lượng điểm còn lại theo từng mức (An toàn, Cần theo dõi, Nguy cơ cao, Quá hạn), kèm số công việc quá hạn và công việc nguy cơ cao của người đó. Khi chọn một thành viên, hệ thống hiện thẻ "Năng lực dự kiến" tính bằng điểm trên ngày làm việc từ 42 ngày gần nhất, và biểu đồ "Áp lực deadline" với trục hoành là các hạn chót, trục tung là DPR, kèm đường ngưỡng tại 1,0; điểm nào vượt ngưỡng 0,8 được xếp Cần theo dõi và vượt 1,0 được xếp Nguy cơ cao. Ở hình minh họa, thành viên **[tên]** có năng lực dự kiến **[x]** điểm/ngày, còn **[y]** điểm phải xong trước hạn **[ngày]** với **[z]** ngày làm việc còn lại, nên DPR = y / (x × z) ≈ **[kết quả]** và được xếp **[mức]**. Số liệu này khớp với công thức ở mục 2.3.4.

(Thay các chỗ `[...]` theo đúng ảnh chụp; không bịa số. Ví dụ tính tay của 2.3.4, 1,5 điểm/ngày, 4 ngày, 8 điểm → 8/6 ≈ 1,33, **đúng** công thức; ngưỡng 42 ngày, 3 việc, mặc định 1 điểm/ngày, 0,8, 1,0, 2 ngày làm việc khớp `WorkloadProperties` và `application.yaml` mục `app.progress.workload`.)

**Caption:** `Hình 4.23: Giao diện báo cáo nguy cơ chậm tiến độ theo thành viên (DPR)` và `Hình 4.24: Biểu đồ áp lực hạn chót của một thành viên`.

**Cập nhật kèm theo:** Hình 4.20 và 4.22 trùng tên "Giao diện Biểu đồ tiến độ giai đoạn" → đổi:

- Hình 4.20: `Giao diện Biểu đồ tiến độ giai đoạn (Burndown)`
- Hình 4.22: `Giao diện Biểu đồ năng suất làm việc (Velocity)`

(khớp tên tab trong code: "Tiến độ giai đoạn", "Phân bổ luồng trạng thái", "Năng suất làm việc"). Thêm 1 dòng vào Bảng 4.13: `Cảnh báo nguy cơ chậm tiến độ theo thành viên (DPR) | Đạt | Mục 2.3.4; WorkloadProperties, MemberWorkloadAnalyzer; Hình 4.23`.

---

### B6. Mục 2.3.3 và các lời dẫn nội bộ

| Vị trí | Hiện tại | Sửa thành |
|---|---|---|
| 2.3.3, "Quy tắc đếm dùng chung" | "đã qua bước xác nhận ở mục 2.4.1" | "ở mục 2.3.1" |
| 2.3.3, "Biểu đồ giai đoạn" | "bản chụp lưu lúc hoàn tất (mục 2.3.8)" | "(mục 2.2.6)" (sau khi đánh số lại) |
| Bảng 4.13 hàng "Quản lý công việc ba tầng, quy trình cấu hình được, phụ thuộc không chu trình" | "Mục 2.3" | "Mục 2.2.1, 2.2.3 và 2.2.4" |
| Bảng 4.13 hàng "Giai đoạn, Backlog, bảng tiến độ..." | "Mục 2.3.8" | "Mục 2.2.6" |
| Bảng 4.13 hàng "Dự án mẫu..." | "Mục 2.5" | "Mục 2.4" |
| Bảng 4.13 hàng "Xác nhận hoàn thành và đóng góp" | (không có mục dẫn) | thêm "Mục 2.3.1, 2.3.2" |
| Mục 4.3.6, câu cuối "Nhận xét" | "(mục 4.5.4)" | giữ (đúng sau khi đổi 4.4 → 4.5) |
| 1.2.1 | "mục 4.5.4" | giữ (đúng sau khi đổi) |
| 3.2.2 phần GitHub, đầu mô tả Hình đồng bộ PR | "Hình 3.21 ... Bảng 3.12" | "Hình 3.19 ... Bảng 3.10" |
| 3.2.2 phần Trợ lý AI, câu đầu | "Hình 3.21 ... Bảng 3.15" | "Hình 3.20 ... Bảng 3.12" |
| 3.2.2 phần Trợ lý AI, đoạn về thao tác ghi | "Hình 3.23 ... Bảng 3.13" | "Hình 3.21 ... Bảng 3.12" |
| 3.1.4 | "Trong Hình trên" | "Trong Hình 3.1" |

(Số hình/bảng ở ba dòng cuối của phần 3.2.2 là số **sau** khi đánh số lại ở B7.)

---

### B7. Danh mục hình và bảng: đánh số lại

**Hình** (Chương 3): thiếu Hình 3.18, nên dồn từ 3.19 trở đi giảm một:

| Hiện tại | Sửa thành |
|---|---|
| Hình 3.19 (GitHub: cấp quyền, kết nối kho) | Hình 3.18 |
| Hình 3.20 (đồng bộ theo Pull Request) | Hình 3.19 |
| Hình 3.21 (trợ lý AI, công cụ chỉ đọc) | Hình 3.20 |
| Hình 3.22 (trợ lý AI, thao tác ghi) | Hình 3.21 |
| Hình 3.23 (kiến trúc hệ thống) | Hình 3.22 |
| Hình 3.24–3.28 (sơ đồ lớp) | Hình 3.23–3.27 |
| Hình 3.29–3.35 (cơ sở dữ liệu) | Hình 3.28–3.34 |

**Bảng** (Chương 2 và 3):

| Hiện tại | Sửa thành |
|---|---|
| Bảng 2.9 (ba loại công cụ AI) | **Bảng 2.3** (Chương 2 chỉ có Bảng 2.1, 2.2) |
| Bảng 3.10 (GitHub) | giữ Bảng 3.10 |
| Bảng 3.10 (Nhận thông báo, **trùng số**) | Bảng 3.11 |
| Bảng 3.11 (Trợ lý AI) | Bảng 3.12 |
| Bảng 3.12 (Công nghệ và trách nhiệm từng dịch vụ) | Bảng 3.13 |
| Bảng 3.13 (Định tuyến tại cổng API) | Bảng 3.14 |
| Bảng 3.14 (Tổng hợp thực thể) | Bảng 3.15 |

Sau đó tạo lại **Danh mục hình ảnh** và **Danh mục bảng biểu** (References → Update Table). Thêm các hình/bảng mới của B5.

Đồng thời sửa các tiêu đề ở 3.2.2 cho liên tục: các mục hiện là a, b, c, d, e, f, g, **j** → đổi `j. Trò chuyện với trợ lý AI` thành `h.`; sửa tiêu đề kịch bản "g, Kịch bản chuẩn Nhận thông báo" cho đúng định dạng `#### g, Kịch bản chuẩn Nhận thông báo:` (hiện thiếu dấu `####` nên không thành tiêu đề).

---

### B8. Tổng kết chương: `2.8. Tổng kết chương` và `Kết luận chương 3`

**2.8. Tổng kết chương**: đoạn hiện tại nói "sáu bài toán". Thực tế Chương 2 có **bảy** nhóm (2.1 xác thực và phân quyền, 2.2 công việc, 2.3 đóng góp và tiến độ, 2.4 dự án mẫu, 2.5 thông báo, 2.6 GitHub, 2.7 trợ lý AI). Thay bằng:

> Chương này đã trình bày bảy bài toán kỹ thuật cốt lõi và giải pháp tương ứng. Điểm chung là đưa quy tắc nghiệp vụ vào đúng tầng bảo đảm chúng: quyền được quyết định tập trung theo hướng từ chối mặc định; loại công việc, trạng thái và quy trình là dữ liệu do dự án tự cấu hình nhưng luôn được giữ hợp lệ; mọi thay đổi trạng thái đi qua một máy trạng thái duy nhất; số liệu báo cáo được chụp bất biến hoặc phát lại từ nhật ký; thông báo gắn với giao dịch qua hộp thư sự kiện; hoạt động mã nguồn trên GitHub được đồng bộ về công việc qua webhook có xác thực chữ ký; và trợ lý AI chỉ truy cập dữ liệu thông qua các công cụ có kiểm tra quyền, với thao tác ghi luôn chờ người dùng duyệt. Chương tiếp theo đặc tả yêu cầu, phân tích và thiết kế chi tiết hệ thống.

**Kết luận chương 3**: sửa câu "Phần phân tích làm rõ tám kịch bản chính và mười luồng nghiệp vụ qua biểu đồ hoạt động có làn." thành:

> Phần phân tích làm rõ tám kịch bản chính và tám luồng nghiệp vụ được mô tả bằng biểu đồ tuần tự.

Lý do: Mục 3.2.2 chỉ có 8 luồng (a–h), toàn bộ là biểu đồ **tuần tự** (Hình 3.12–3.21), không phải biểu đồ hoạt động có làn.

---

### B9. Viết lại phần KẾT LUẬN (thành đoạn văn liền mạch)

Giữ nguyên tên mục `KẾT LUẬN`, bỏ ba nhãn in đậm rời rạc, tổ chức lại thành các đoạn sau (chữ số khớp mã nguồn: 15 khóa quyền, bậc thang 12 luật, 53 loại thông báo, 40 lượt/ngày):

> **Kết quả đạt được.** Đồ án đã xây dựng được một hệ thống quản lý dự án và quản lý công việc dùng được cho nhiều ngành nghề, không chỉ cho nhóm phát triển phần mềm. Hệ thống học hỏi cách tổ chức công việc của Jira nhưng lược bỏ những cấu hình rườm rà: dữ liệu chỉ chia hai cấp là không gian làm việc và dự án; trong mỗi dự án, công việc được sắp xếp trên bảng theo cột trạng thái và có thể gom thành từng giai đoạn để theo dõi tiến độ. Hệ thống được thiết kế theo kiến trúc Microservice gồm năm dịch vụ nghiệp vụ và một cổng giao tiếp API, đóng gói bằng Docker và đã được triển khai tự động lên máy chủ thật bằng quy trình CI/CD.
>
> Về xác thực và phân quyền, hệ thống hỗ trợ đăng ký có xác thực thư điện tử, đăng nhập thường và đăng nhập bằng Google, quên và đặt lại mật khẩu, tất cả dựa trên máy chủ định danh Keycloak. Quyền được xét ở hai cấp: không gian làm việc dùng thang bậc bốn vai trò, còn dự án dùng mô hình RBAC với 15 khóa quyền mà quản trị viên dự án tự điều chỉnh được; mọi quyết định đều theo nguyên tắc mặc định từ chối. Về quản lý công việc, công việc được phân cấp ba tầng, loại công việc, trạng thái và quy trình do từng dự án tự cấu hình nhưng luôn được giữ hợp lệ, liên kết phụ thuộc được kiểm tra để không tạo vòng lặp, và hệ thống có kho việc, giai đoạn, bảng tiến độ với giới hạn việc đang làm và phân làn.
>
> Hệ thống cũng giải quyết bài toán ghi nhận kết quả công việc một cách khách quan. Công việc chỉ được tính là xong sau khi quản trị viên dự án xác nhận, và điểm đóng góp của từng thành viên được ghi vào một sổ chỉ thêm, có trừ điểm khi trễ hạn nên truy vết được từng dòng. Các biểu đồ Burndown, Velocity và CFD có số liệu không đổi sau khi giai đoạn kết thúc; tình trạng dự án được đánh giá bằng bậc thang 12 luật kèm lý do cụ thể, và những thành viên có nguy cơ không kịp hạn được cảnh báo sớm nhờ tỉ lệ áp lực hạn chót.
>
> Ở phần hỗ trợ và tích hợp, người dùng có thể tạo dự án từ mẫu với mọi mốc thời gian tự dời theo ngày bắt đầu, lưu dự án thành mẫu và nhân bản dự án; dự án phần mềm có thể liên kết với kho GitHub để tự cập nhật trạng thái công việc theo pull request và đồng bộ Issue. Thông báo hiện ngay trên chuông qua WebSocket và gửi kèm thư điện tử, cho phép tắt từng nhóm hoặc tắt tiếng một dự án, và nhờ hộp thư sự kiện cùng Kafka nên không bị mất khi một dịch vụ tạm ngừng. Trợ lý AI cho phép tra cứu và thao tác công việc bằng hội thoại tự nhiên thông qua cơ chế gọi công cụ, trong đó mọi thao tác ghi đều phải được người dùng duyệt.
>
> Qua quá trình thực hiện, nhóm đã vận dụng được nhiều kiến thức thực tế như thiết kế hệ thống nhiều dịch vụ, xác thực tập trung theo OAuth2 và OpenID Connect, mô hình phân quyền RBAC, truyền sự kiện bất đồng bộ với mẫu Outbox, giao tiếp thời gian thực, tích hợp mô hình ngôn ngữ lớn theo hướng gọi công cụ, đóng gói và triển khai tự động. Nhóm cũng rèn luyện được kỹ năng làm việc nhóm trên cùng một kho mã, chia nhánh và rà soát mã nguồn.
>
> **Hạn chế.** Hệ thống còn một số hạn chế. Về mô hình công việc, hệ thống giới hạn ở ba tầng phân cấp, ba nhóm trạng thái, một người thực hiện cho mỗi công việc và hai đơn vị đo là điểm và thời gian; trường tùy chỉnh đã có dữ liệu nhưng chưa có giao diện quản lý, và lịch chưa tự dời theo quan hệ phụ thuộc. Trợ lý AI mới ở mức cơ bản: trợ lý chỉ phản hồi khi được hỏi mà chưa chủ động nhắc việc hay cảnh báo nguy cơ; do chỉ truy xuất qua công cụ nên chưa tìm kiếm được theo ngữ nghĩa trên các văn bản dài như mô tả, bình luận hay tệp đính kèm; trợ lý phụ thuộc dịch vụ mô hình bên ngoài nên khi dịch vụ này gián đoạn thì không hoạt động và nội dung hội thoại phải gửi ra ngoài hệ thống; chất lượng câu trả lời và độ chính xác khi chọn công cụ chưa được đo bằng bộ câu hỏi đánh giá; và hạn mức 40 lượt gọi mỗi ngày đang áp dụng chung cho mọi người dùng. Về kiến trúc và vận hành, các dịch vụ dùng chung một cơ sở dữ liệu, cụm triển khai chỉ có một nút nên chưa chịu lỗi ở mức máy chủ, máy chủ thư trên môi trường phát triển vẫn là Mailpit, và chưa có hệ thống theo dõi chỉ số, nhật ký tập trung. Về phạm vi, dịch vụ cộng đồng mới dừng ở thiết kế, số công cụ tích hợp bên ngoài còn ít và chưa có ứng dụng di động.
>
> **Hướng phát triển.** Trước hết, nhóm dự định nâng cao độ chính xác của dự báo tiến độ bằng cách hỗ trợ lịch làm việc riêng của từng nhóm và ngày nghỉ lễ, dùng đường kế hoạch thực tế thay cho giả định tăng đều, và dự báo ngày hoàn thành dựa trên năng suất của các giai đoạn trước. Với trợ lý AI, hướng tiếp theo là tự đề xuất chia nhỏ công việc lớn và soạn mô tả công việc, tóm tắt tiến độ giai đoạn, giải thích các cảnh báo nguy cơ và gợi ý cách phân bổ lại việc cho thành viên quá tải, đồng thời xây dựng bộ đánh giá tự động cho câu trả lời, cho phép chuyển đổi giữa nhiều mô hình để giảm chi phí, và bổ sung truy xuất vector cho các văn bản dài khi cần tìm theo ngữ nghĩa. Về chất lượng phần mềm, nhóm sẽ đưa công cụ đo độ phủ vào Maven và quy trình CI/CD, bổ sung kiểm thử cho lớp báo cáo và trợ lý AI, cùng kiểm thử tự động cho giao diện và kiểm thử đầu cuối cho các luồng chính. Về hạ tầng, hướng hoàn thiện là tách mỗi dịch vụ một cơ sở dữ liệu riêng, chạy nhiều bản sao dịch vụ sau bộ cân bằng tải, bổ sung giám sát và cảnh báo, và chuyển sang máy chủ thư thật khi đưa vào sử dụng chính thức. Cuối cùng, phạm vi sử dụng có thể mở rộng bằng ứng dụng di động, dịch vụ cộng đồng và tích hợp thêm GitLab, Google Calendar, Slack. Với nền tảng kiến trúc đã xây dựng, các hướng trên có thể được bổ sung dần mà không phải thay đổi lớn ở phần lõi; nhóm hy vọng hệ thống sẽ tiếp tục được hoàn thiện để trở thành một công cụ quản lý công việc đơn giản, chặt chẽ và hữu ích cho các nhóm làm việc trong thực tế.

Ghi chú đối chiếu: đã bỏ câu "sao lưu tự động" ra khỏi mục Hướng phát triển vì mục 4.1.4 cho biết **đã có** CronJob sao lưu PostgreSQL 02:00 và `monitor.sh`; phần "giám sát" còn thiếu là chỉ số và nhật ký tập trung. Bản cũ ghi "Bổ sung giám sát, cảnh báo và sao lưu tự động" mâu thuẫn với 4.1.4.

---

### B10. Các chỗ gạch đầu dòng khác (nội dung sau khi sửa)

**3.1.5 (danh sách 10 use case chủ chốt)** → thay 10 dòng bằng một câu:

> Trong phần này, đồ án trình bày chi tiết mười use case chủ chốt bằng biểu đồ, gồm đăng ký và xác thực thư điện tử (UC01), đăng nhập, quên và đặt lại mật khẩu (UC02), tạo và cấu hình dự án (UC06), tạo, chỉnh sửa và giao công việc (UC08), liên kết công việc (UC09), chuyển trạng thái và xác nhận hoàn thành (UC10), bảng tiến độ và báo cáo tiến độ (UC13), nhận thông báo (UC14), tích hợp GitHub (UC15) và trò chuyện với trợ lý AI (UC16).

**3.3.1** (các dòng "Sự kiện:", "Dữ liệu:", "Frontend...", "Bảo mật:" sau mô tả dịch vụ) → gộp thành một đoạn:

> Về trao đổi sự kiện, các dịch vụ nghiệp vụ không gửi thẳng lên Kafka mà ghi vào hộp thư sự kiện cùng giao dịch; một tiến trình nền ở Work Service đọc bảng này mỗi giây rồi gửi lên Kafka nên sự kiện không bị mất. Về dữ liệu, hệ thống dùng một cơ sở dữ liệu PostgreSQL chung, trong đó mỗi dịch vụ chỉ truy cập bảng của mình. Giao diện là ứng dụng React viết bằng JavaScript thuần, giữ hai bộ phiên đăng nhập (người dùng và quản trị) và tự gia hạn khi mã hết hạn. Về bảo mật, xác thực tập trung ở Keycloak, mọi dịch vụ là OAuth2 resource server, phân quyền do từng dịch vụ quyết định theo nguyên tắc mặc định từ chối, và mọi định danh người dùng đều dùng mã `sub` của Keycloak.

**3.3.2 "Điểm đặc biệt trong thiết kế"** → thay 4 gạch đầu dòng bằng:

> Thiết kế có bốn điểm đáng lưu ý. Thứ nhất, các dịch vụ không có quan hệ trực tiếp với nhau: thay vì khóa ngoại liên dịch vụ, chúng lưu mã tham chiếu (ví dụ `Project.workspaceId` tham chiếu đến Workspace trong Workspace Service) và giao tiếp qua REST hoặc Kafka, nên khóa ngoại chỉ tồn tại giữa các bảng cùng dịch vụ và quan hệ trong sơ đồ lớp được biểu diễn theo mã. Thứ hai, thực thể người dùng không bị lưu trùng lặp: các dịch vụ khác chỉ lưu mã người dùng là `sub` của Keycloak và gọi Identity Service khi cần tên hiển thị, nhờ đó bảo đảm một nguồn dữ liệu duy nhất. Thứ ba, công việc và dự án không gọi trực tiếp Notification Service mà ghi sự kiện vào hộp thư sự kiện cùng giao dịch, một tiến trình nền gửi lên Kafka rồi Notification Service tiêu thụ bất đồng bộ. Cách tổ chức này bảo đảm tính module hóa, cho phép phát triển song song, mở rộng từng dịch vụ riêng lẻ và giảm rủi ro khi một dịch vụ gặp sự cố.

**3.3.3 "Chiến lược lưu trữ"** → thay 4 gạch đầu dòng bằng:

> Mỗi loại dữ liệu được đặt vào nơi lưu trữ phù hợp với tính chất của nó. PostgreSQL lưu dữ liệu nghiệp vụ có quan hệ chặt chẽ và cần giao dịch ACID, đồng thời dùng kiểu JSONB cho các cấu hình linh hoạt như điều kiện, bộ kiểm tra và việc sau chuyển của bước chuyển, hay dữ liệu biểu đồ của bản chụp báo cáo. Redis giữ dữ liệu tạm thời có thời hạn như khóa và bộ đếm lượt gọi. MinIO lưu nội dung tệp đính kèm, còn Kafka lưu tạm các sự kiện thông báo trên đường đến dịch vụ thông báo.

**1.2.2 (danh sách thành phần Spring)** → thay 5 dòng "Spring Web: ...", "Spring Data JPA...", ... bằng:

> Trong dự án, các thành phần của Spring được dùng như sau. Spring Web xây dựng các giao diện REST mà giao diện người dùng gọi tới. Spring Data JPA và Hibernate ánh xạ các bảng thành đối tượng Java để truy vấn và lưu dữ liệu mà không phải viết thủ công từng câu lệnh; với các bộ lọc công việc có điều kiện thay đổi, hệ thống dùng thêm cơ chế Specification để ghép điều kiện linh hoạt. Spring Security bảo vệ các giao diện và phối hợp với máy chủ định danh để kiểm tra mã xác thực của từng yêu cầu. Spring AOP cho phép đặt chú thích lên phương thức để tự động kiểm tra quyền trước khi chạy, tránh viết lặp đoạn kiểm tra ở từng nơi. Spring Validation kiểm tra dữ liệu đầu vào, còn Actuator cung cấp điểm kiểm tra tình trạng của dịch vụ khi triển khai.

**2.6 (ba dòng về xử lý sự kiện GitHub)** → thay ba dòng ngắn sau câu "hệ thống xử lý theo loại sự kiện như ở Hình 2.18:" bằng:

> Khi một PR nhắm vào nhánh chính được mở, công việc liên quan chuyển sang trạng thái đang xem xét. Khi PR được hợp nhất, hệ thống kiểm tra từ khóa đóng đứng trước mã công việc: nếu có thì công việc chuyển sang hoàn thành, nếu không thì PR chỉ được gắn liên kết, nhờ đó một công việc cần nhiều PR không bị hoàn thành sớm; PR nhắm vào nhánh khác cũng chỉ được gắn liên kết. Với Issue, một Issue mới tạo công việc tương ứng, và Issue bị đóng hoặc mở lại thì công việc cũng được đóng hoặc mở lại; hệ thống chống tạo trùng công việc khi GitHub gửi lại cùng một sự kiện.

**4.1.1 (sau Bảng 4.1)** → thay 5 gạch đầu dòng và đoạn "Cấu trúc kho mã" bằng:

> Về công cụ, nhóm dùng IntelliJ IDEA để chạy và gỡ lỗi từng dịch vụ Java, Visual Studio Code cho giao diện React, Git và GitHub để quản lý mã nguồn với toàn bộ hệ thống nằm trong một kho mã duy nhất, Maven và npm để quản lý thư viện của backend và frontend, pgAdmin (có sẵn trong Docker Compose) để xem PostgreSQL, và Docker Desktop để chạy các thành phần hạ tầng. Kho mã gồm bốn thư mục chính: `backend/` (Maven nhiều module), `frontend/`, `infrastructure/` (các tệp Docker Compose, cấu hình Keycloak, thư mục `prod/` chứa cấu hình chạy thật và `k8s/` chứa manifest Kubernetes) và `docs/` (tài liệu).

**4.1.2 ("Lợi ích của cách làm này")** → thay 3 gạch đầu dòng bằng:

> Cách làm này giúp mọi thành viên khởi động toàn bộ môi trường phát triển chỉ bằng một lệnh `docker compose up -d`, cùng dùng một phiên bản hạ tầng nên tránh được lỗi "chạy được trên máy tôi", và không làm thay đổi hệ điều hành của lập trình viên vì mọi thành phần chạy trong container.

**4.1.3 a. Backend** → thay 4 gạch đầu dòng bằng:

> Maven đọc `pom.xml` cha và các module con; module `common` chứa hợp đồng sự kiện dùng chung nên phải được cài đặt (install) trước, nếu thiếu sẽ gặp lỗi `NoClassDefFoundError` khi chạy dịch vụ khác. Mỗi dịch vụ được cấu hình trỏ tới PostgreSQL, Keycloak, Kafka, Redis và MinIO do Docker Compose dựng, với các cổng mặc định là gateway 8081, identity 8082, work 8083, ai-service 8084, workspace 8087 và notification 9994. Các dịch vụ được khởi chạy từ IDE hoặc bằng tập lệnh `start-dev.ps1` để mở lần lượt từng dịch vụ và theo dõi nhật ký. Về cơ sở dữ liệu, work-service, workspace-service, notification-service và ai-service tự áp dụng các migration Flyway khi khởi động, còn identity-service tự tạo bảng bằng JPA.

(Cổng 8084 của ai-service, các cổng còn lại: khớp `application.yaml` và CLAUDE.md.)

**4.1.4** → thay 3 + 5 gạch đầu dòng bằng hai đoạn:

> Hệ thống chạy 18 pod trên một nút k3s: bảy Deployment ứng dụng, trong đó Frontend, API Gateway, Identity và Work chạy hai bản sao còn Workspace, Notification và AI Service chạy một bản, mỗi dịch vụ có probe khởi động, sẵn sàng và còn sống kèm mức RAM, CPU yêu cầu và giới hạn; bảy thành phần hạ tầng gồm PostgreSQL, Kafka, Redis, MinIO, Keycloak, Mailpit và pgAdmin với dữ liệu nằm trên các volume riêng. Traefik Ingress nhận HTTPS (chứng chỉ Let's Encrypt do cert-manager cấp) và chuyển theo ba tên miền con tới frontend, Keycloak và pgAdmin, còn API Gateway cùng các dịch vụ khác chỉ truy cập được bên trong cụm, có NetworkPolicy giới hạn kết nối giữa các pod.
>
> Quy trình CI/CD được thiết kế với một số quyết định đáng chú ý. Khóa SSH của GitHub Actions trên máy chủ bị hạn chế, chỉ chạy được `deploy.sh` với bốn lệnh `data`, `deploy <tag>`, `rollback` và `check`, và thẻ ảnh phải là chuỗi SHA hợp lệ. Mỗi lần triển khai gửi kèm gói manifest, cấu hình và realm theo đúng commit nên cấu hình và ảnh luôn đồng bộ, còn mật khẩu nằm ở `secrets.env` trên máy chủ, được nạp thành Secret của Kubernetes, không đi theo gói và không nằm trong kho mã. Sau khi triển khai, `deploy.sh` kiểm tra sức khỏe của identity, work, workspace, ai-service và trang chủ, nếu lỗi thì tự quay về bản trước (cấu trúc cơ sở dữ liệu đã chuyển đổi không được hoàn tác) và giữ năm bản phát hành gần nhất. Pull request chỉ chạy kiểm thử và build, không dùng secret và không triển khai, còn lượt chạy trên main không bị hủy giữa chừng. Về vận hành, một CronJob sao lưu PostgreSQL lúc 02:00 hằng ngày, tập lệnh `monitor.sh` trên máy chủ kiểm tra đĩa, RAM, pod, bản sao lưu và chứng chỉ mỗi 5 phút, và một quy trình GitHub Actions riêng kiểm tra website từ bên ngoài mỗi 10 phút, với mọi cảnh báo gửi về Discord.

**4.2.1** → thay 4 gạch đầu dòng bằng:

> Hệ thống được kiểm thử trên hệ điều hành Windows 11 bằng hai trình duyệt Google Chrome và Microsoft Edge, hạ tầng chạy bằng Docker gồm PostgreSQL, Keycloak, Kafka, Redis, MinIO và Mailpit, với ba tài khoản đại diện cho vai trò quản trị viên dự án, thành viên và người xem.

**4.3.2** → thay "Ưu điểm/Nhược điểm" và 4 gạch đầu dòng bằng:

> Ưu điểm của phương pháp này là phát hiện lỗi sớm và kiểm soát được từng nhánh logic, đồng thời chạy nhanh nên đưa được vào quy trình CI vì không cần hạ tầng. Nhược điểm là bài kiểm thử gắn chặt với cài đặt nên mã đổi thì phải sửa theo, và đối tượng giả lập không phát hiện được lỗi truy vấn thật hay cấu hình môi trường, do đó cần kiểm thử hệ thống bổ sung.

**4.4.x (các dòng nhãn trước mỗi hình)**: các dòng như "Trang giới thiệu: nơi khách...", "Thư xác thực: sau khi...", "Tạm hoàn thành: khi...", "Chuông thông báo: ..." đang là dạng "nhãn: mô tả" rời rạc. Gộp các dòng cùng mục con thành một đoạn mở đầu, rồi dẫn hình trong câu. Ví dụ 4.4.1:

> Khách truy cập bắt đầu từ trang giới thiệu để xem tổng quan sản phẩm rồi chuyển sang đăng nhập hoặc đăng ký (Hình 4.6). Sau khi đăng ký, hệ thống gửi thư chứa liên kết xác thực; ở môi trường phát triển thư nằm trong Mailpit (Hình 4.7). Sau khi đăng nhập, người dùng thấy danh sách các không gian làm việc mình tham gia cùng các lời mời đang chờ (Hình 4.8), còn Chủ sở hữu và Quản trị viên có thể mời thành viên, đổi vai trò và chỉnh thông tin không gian (Hình 4.9).

Làm tương tự cho 4.4.2 và 4.4.3 (mỗi mục con một đoạn, dẫn đủ số hình, bỏ dạng "Nhãn: ...").

**4.5.1 và 4.5.2b** → thay các gạch đầu dòng:

*4.5.1 a. Các điểm tích cực*:
> Giao diện nhất quán và gọn: ít chữ, mỗi dòng một ý, chỉ một màu nhấn, không đổ bóng và gradient, và thao tác nguy hiểm được xác nhận bằng hộp thoại có mức nghiêm trọng (danger, warning) nêu rõ hậu quả. Giao diện phản ánh quyền của người dùng: nút không được phép bị ẩn hoặc làm mờ kèm lý do, và cột bảng tiến độ không thể kéo tới bị vô hiệu hóa trước khi kéo. Phản hồi nhanh nhờ thao tác kéo thả và công tắc dùng cập nhật lạc quan, hoàn lại nếu máy chủ từ chối, cùng thông báo đến theo thời gian thực. Cuối cùng, hệ thống dễ làm quen với người ngoài ngành phần mềm nhờ thuật ngữ được Việt hóa theo bộ quy ước chung, ví dụ Sprint hiển thị là "Giai đoạn".

(Lưu ý: bản nộp ghi "'Giai đoạn' hoặc 'Chu kỳ' tùy ngữ cảnh", trong khi ghi chú của nhóm yêu cầu không dùng chữ "chu kỳ"/"Sprint" khi hiển thị; nên viết thống nhất là "Giai đoạn". Cũng nên đổi "Biểu đồ tiến độ chu kỳ" và "Bảng theo chu kỳ" trong bảng yêu cầu chức năng FR6.3, FR8.1 thành "giai đoạn".)

*4.5.1 b. Các điểm hạn chế*:
> Giao diện chưa có kiểm thử tự động nên việc kiểm tra hiện dựa vào thao tác tay và lint. Kênh thời gian thực riêng cho bảng tiến độ, để nhiều người cùng thấy thẻ di chuyển ngay, mới ở mức thiết kế và hiện chỉ có thông báo là thời gian thực. Ngoài ra hệ thống chưa có ứng dụng di động.

*4.5.2 b. Các điểm hạn chế*: thay 3 gạch đầu dòng, đồng thời bỏ các ý trùng với 4.5.4:
> Hạn chế chính của hệ thống nằm ở ba điểm. Về mô hình công việc, giới hạn cứng ba tầng phân cấp, chỉ ba nhóm trạng thái, một người thực hiện duy nhất và đơn vị đo chỉ là điểm hoặc thời gian khiến một số ngành như xây dựng, sản xuất, kiểm toán hay luật khó dùng; hệ thống chưa tự lập lịch theo đường găng và chưa có giao diện quản lý trường tùy chỉnh dù bảng dữ liệu đã có. Về thời gian thực, thông báo là thời gian thực nhưng bảng tiến độ và danh sách công việc chưa tự cập nhật khi người khác thay đổi (đã có kế hoạch riêng ở `docs/services/work_service/realtime/`). Về trợ lý AI, hệ thống phụ thuộc dịch vụ mô hình bên ngoài, có chi phí theo lượt gọi (đã giới hạn 40 lượt mỗi người mỗi ngày) và chất lượng câu trả lời chưa được đo bằng bộ kiểm thử tự động.

**Bảng Tổng hợp đóng góp và các ô có gạch đầu dòng trong bảng** (Bảng đóng góp thành viên; Điều kiện tiên quyết ở Bảng 3.5–3.12): đổi "- A- B- C" thành câu có dấu chấm phẩy, ví dụ Bảng 3.5, Precondition: "Khách chưa có tài khoản trong hệ thống; khách có địa chỉ thư điện tử nhận được thư; dịch vụ định danh và hệ thống thư điện tử đang hoạt động." Bảng đóng góp: "Tài liệu và báo cáo; triển khai Front End; setup hệ thống; thiết kế hệ thống phân quyền." (các ô hiện bị dính chữ không có khoảng cách).

**Các danh sách đánh số trong 3.2.2 (lời gọi giữa các lớp)**: đây là chú thích cho từng biểu đồ tuần tự, không phải gạch đầu dòng, nên **có thể giữ**. Nếu thầy vẫn không đồng ý, phương án an toàn là mỗi luồng viết 1–2 đoạn tóm tắt ngay trước hình và chuyển danh sách đầy đủ xuống Phụ lục.

---

### B11. Chính tả và ngữ pháp (Phần D chi tiết)

Xem Phần D.

---

## PHẦN C. Lời dẫn nội bộ sai (tổng hợp)

| Vị trí | Sai | Đúng |
|---|---|---|
| 2.3.3 | "mục 2.4.1" (2.4 là dự án mẫu) | mục 2.3.1 |
| 2.3.3 | "mục 2.3.8" (Chương 2 không có) | mục 2.2.6 |
| Bảng 4.13 | "Mục 2.3", "Mục 2.3.8", "Mục 2.5" | Mục 2.2.1, 2.2.3, 2.2.4 / Mục 2.2.6 / Mục 2.4 |
| 3.2.2 (GitHub) | "Hình 3.21", "Bảng 3.12" | Hình 3.19, Bảng 3.10 |
| 3.2.2 (AI, công cụ đọc) | "Hình 3.21", "Bảng 3.15" | Hình 3.20, Bảng 3.12 |
| 3.2.2 (AI, thao tác ghi) | "Hình 3.23", "Bảng 3.13" | Hình 3.21, Bảng 3.12 |
| Danh mục hình | Hình 3.17 → 3.19 | đánh lại (B7) |
| Hình 4.20 và 4.22 | cùng tên | B5 |
| Bảng 3.10 | xuất hiện hai lần | B7 |
| Bảng 2.9 | Chương 2 chỉ có 2.1, 2.2 | Bảng 2.3 |
| Hình "2.5 :" (có khoảng trắng trước dấu hai chấm) | `Hình 2.5 : Sơ đồ...` | `Hình 2.5: Sơ đồ...` |

---

## PHẦN D. Lỗi chính tả, ngữ pháp, định dạng

| Vị trí | Sai | Sửa thành |
|---|---|---|
| FR9.1 (Bảng 3.1) | "tạo **dsự án** từ mẫu" | "tạo dự án từ mẫu" |
| 2.7 mở đầu | "không biết dữ liệu **hãy ngữ cảnh** của hệ thống tại thời điểm hỏi nó có thể bịa ra..." | "không biết dữ liệu và ngữ cảnh của hệ thống tại thời điểm hỏi, nên có thể bịa ra mã công việc hoặc tên người; và nếu được ghi dữ liệu tự do thì có thể làm hỏng dữ liệu." |
| 2.1.1 | "nhận các yêu cầu đăng ký, đăng nhập, làm mới mã và đăng xuất **từ, gọi tới** Keycloak để tạo tài khoản hoặc đổi tên đăng nhập và mật khẩu lấy cặp mã..." | "nhận các yêu cầu đăng ký, đăng nhập, làm mới mã và đăng xuất từ trình duyệt, rồi gọi tới Keycloak để tạo tài khoản hoặc đổi tên đăng nhập và mật khẩu lấy cặp mã truy cập (access token) và mã gia hạn (refresh token), sau đó trả kết quả về trình duyệt." |
| 2.1.1, đoạn cuối | "người **dung**" | "người dùng" |
| 2.1.1, đoạn cuối | "Mã truy cập đồng thời được ghi vào tệp dữ liệu theo dõi truy cập trên trình duyệt (cookie) nên mã độc chạy trên trang không đọc được." | "Mã truy cập đồng thời được ghi vào cookie httpOnly trên trình duyệt nên mã độc chạy trên trang không đọc được." |
| 2.1.1 cuối | "Ngoài ra hệ thống cũng có một vai trò quản trị hệ thống, quản lý người dùng để quản lý và giám sát hệ thống." | "Ngoài ra, hệ thống có vai trò quản trị hệ thống, chịu trách nhiệm quản lý người dùng và giám sát hệ thống." |
| 2.4 (Thông tin có sẵn trong dự án mẫu) | đoạn lộn xộn: "Các trường người dùng được tùy chỉnh... Bao gồm: Trạng thái, loại công việc, Giai đoạn, Công việc (Đổi tên), Khi bỏ một giai đoạn..." | viết lại: "Người dùng có thể tùy chỉnh ngay trong màn hình xem trước mẫu: đổi tên trạng thái, loại công việc, giai đoạn và công việc, hoặc bỏ bớt giai đoạn và công việc. Khi bỏ một giai đoạn, các việc của giai đoạn đó được đưa về kho việc; khi bỏ một công việc cha, mọi việc con cũng bị bỏ theo. Dự án mới được tạo bằng một yêu cầu duy nhất: hoặc xong cả, hoặc hoàn tác sạch, không để dự án dở dang." |
| 3.2.1 Bảng 3.10 (GitHub), bước 1 | "dự án \"**CAFFE**\"" | "CAFE" (đúng mã dự án các bảng khác) |
| 3.2.1 Bảng 3.10, bước 9 | "mô tả có từ khóa trong hệ thống quy định đóng tác vụ \"FINAL CAFE-12\"" | "mô tả có từ khóa đóng công việc theo cấu hình của dự án, ví dụ \"FINAL CAFE-12\"" |
| 3.2.1 Bảng 3.11 (AI), Precondition | "Dịch vụ mô hình **LLM** đang hoạt động" | "Dịch vụ mô hình ngôn ngữ lớn (LLM) đang hoạt động" (LLM chưa có trong danh mục viết tắt; thêm hoặc viết đầy đủ) |
| 3.3.1 | câu cuối "...dịch vụ mô hình ngôn ngữ Claude" thiếu dấu chấm | thêm dấu chấm |
| 3.1.4 | "Trong Hình trên" | "Trong Hình 3.1" |
| Hình 3.2, 3.3 | "Đăng **kí**" | thống nhất "Đăng ký" (hiện lẫn "kí" và "ký") |
| Hình 3.12 | "đăng **kí** tài khoản" | "đăng ký tài khoản" |
| Hình 3.35 | `**Hình 3.35:** **Cơ sở dữ liệu: trợ lý A**I` (bị tách chữ AI) | `Hình 3.34: Cơ sở dữ liệu: trợ lý AI` (và đánh số mới) |
| Heading 1.2.1 | có ký tự tab thừa cuối dòng | xóa |
| Heading `2.3.1` và `2.3.2` | kết thúc bằng dấu chấm ("Xác nhận hoàn thành 1 công việc.") | bỏ dấu chấm; "1 công việc" → "một công việc" |
| Hình 3.8 | `Tiến độ** ****` có dấu `*` thừa | `Hình 3.8: Sơ đồ Use case Tiến độ` |
| Hình 2.6, 2.8, 2.12, 2.14, 2.15, 2.18, 3.35 | định dạng `**Hình** **2.6:** **Ba** **nhóm**...` (mỗi từ in đậm riêng) | một kiểu caption thống nhất, ví dụ in nghiêng toàn dòng |
| Tiêu đề chương | "CHƯƠNG 1." và "CHƯƠNG 2:" (hai dạng dấu) | thống nhất "CHƯƠNG 2." như các chương khác |
| Lời cảm ơn | lẫn "em" và "chúng em/nhóm" | thống nhất "nhóm chúng em" |
| Chương 2 mở đầu | câu cuối thiếu dấu chấm ("...để người đọc có thể đối chiếu") | thêm dấu chấm |
| 1.2.10 | "Docker ... tổng cộng sáu ảnh" nhưng 4.1.4 / Bảng 4.3 ghi "đẩy **7** ảnh" (frontend, gateway, identity, work, workspace, notification, ai = 7) | sửa 1.2.10 thành "bảy ảnh" |

---

## PHẦN E. Chương 3: kịch bản và thứ tự

- `3.2.1`: câu đầu "tám use case quan trọng" đúng (a–h). Giữ.
- Đổi nhãn tiêu đề từ `j.` thành `h.` ở mục Trợ lý AI trong 3.2.2 (B7).
- Mục 3.2.2 chỉ có luồng cho UC01, UC02, UC06, UC08, UC09, UC10, UC15, UC16. Hai use case chủ chốt khác của 3.1.5 là UC13 (bảng tiến độ và báo cáo) và UC14 (nhận thông báo) **không có biểu đồ tuần tự** (UC14 có kịch bản Bảng 3.11). Thêm một câu cuối 3.2.2 hoặc đầu 3.2.2: "Luồng của UC13 và UC14 được mô tả qua biểu đồ use case (Hình 3.8, 3.9) và kịch bản ở Bảng 3.11; không vẽ lại biểu đồ tuần tự vì cơ chế dựng số liệu đã trình bày ở mục 2.3 và cơ chế thông báo ở mục 2.5." Nếu còn thời gian thì vẽ thêm hai biểu đồ này, khi đó Chương 3 kết luận "tám luồng" đổi thành "mười luồng" và đổi tên thành đúng.

---

## PHẦN F. Số liệu lệch với mã nguồn (cần sửa để "chuẩn so với source")

| # | Vị trí | Bản nộp ghi | Mã nguồn cho thấy | Sửa |
|---|---|---|---|---|
| F1 | 2.7.1 | "20 công cụ nghiệp vụ trong agent-tools.yml và 4 công cụ nội bộ" | 19 công cụ (11 đọc, 8 ghi) + 4 nội bộ = 23 | B4 |
| F2 | Bảng 2.9 | ví dụ "lập kế hoạch dự án"; "Ngắt = xác nhận thực thi ghi dữ liệu" | Không có công cụ lập kế hoạch; ngắt chỉ là `ask_user`; xác nhận thao tác ghi là cơ chế của loại Ghi | B4 |
| F3 | 2.7.2 | Giá "0,10 / 0,50 USD", "1/20 Sonnet 5.5", "thư viện phổ biến mặc định 10–20 vòng" | Không có nguồn trong repo | Xóa hoặc dẫn nguồn (B4) |
| F4 | 2.7.2 | "Claude Haiku 5.5" | `application.yaml` mặc định là `claude-opus-5-5`; chỉ máy local ghi đè bằng `ai-secrets.yml` (bị gitignore); bản chạy thật đặt `AI_AGENT_MODEL=claude-haiku-5-5` qua `deploy.sh` | Nói rõ là cấu hình triển khai thật (B4) |
| F5 | 1.2.1 | "chỉ truy cập Schema của riêng mình" | Dùng chung schema `public`, tách theo bảng | B1 |
| F6 | 1.2.4 | Flyway dùng ở work, workspace, notification | Cả ai-service cũng có Flyway | B2 |
| F7 | 1.2.10 | "sáu ảnh" | 7 ảnh (Bảng 4.3 ghi 7) | Sửa thành bảy |
| F8 | Bảng 4.2 (PostgreSQL) | "Lưu dữ liệu của cả bốn dịch vụ có cơ sở dữ liệu" | 5 dịch vụ có bảng: identity, work, workspace, notification, ai | "năm dịch vụ" |
| F9 | Kết luận chương 3 | "mười luồng... biểu đồ hoạt động có làn" | 8 luồng, biểu đồ tuần tự | B8 |
| F10 | Bảng 4.4 | Phân nhóm 6/4/5/3/1 (tổng 19) | Bảng 4.5–4.7 chia 6 / 7 / 6 (TC-AUTH 6, TC-WORK 7, TC-COL 6 = 19) | Bảng mới bên dưới |
| F11 | 4.2.2 | "năm nhóm chức năng cốt lõi" | Bảng 4.5–4.7 là ba nhóm | "ba nhóm" |
| F12 | Kết luận chương 4 | "13 container" | 18 pod (11 ứng dụng + 7 hạ tầng, theo `overlays/8gb/kustomization.yaml`) và đoạn 4.1.4 cũng ghi 18 | "18 pod trên một nút k3s" |
| F13 | Kết luận chương 4 | "23 test case hệ thống... trong đó 14 case có bài kiểm thử đơn vị tương ứng" | Tổng ở Bảng 4.4 là 19; không có bảng nào chứng minh "14 case" | "19 test case hệ thống" và bỏ cụm "14 case" hoặc bổ sung bảng ánh xạ |
| F14 | Hình 4.5, Bảng 4.10, Bảng 4.11 | work 344, workspace 48, notification 148, ai 9, tổng 549 | `.github/workflows/ci-cd.yml` (dòng 54) cũng ghi 549 (344/48/148/9), nên **báo cáo khớp CI**. Thư mục `target/surefire-reports` trên máy chỉ là bản cũ/khác (408/48/154/9), không dùng làm căn cứ | **Không cần sửa**; có thể chạy lại `mvn test` để chắc chắn trước khi nộp |
| F15 | Hướng phát triển | "Bổ sung giám sát, cảnh báo và sao lưu tự động" | Đã có CronJob sao lưu, `monitor.sh`, cảnh báo Discord (mục 4.1.4) | B9 |
| F16 | 4.1.1 Bảng 4.1 | "Kubernetes k3s (máy chủ)" | khớp | giữ |
| F17 | Kết luận chương 4 | "Hạ tầng dựng bằng Docker Compose... bản chạy thật 13 container... AWS EC2" | Cụm k3s trên EC2 m7i-flex.large | F12 |
| F18 | 4.1.3 b | proxy `/identity, /work, /workspace, /ai, /notification` | khớp `vite.config.js` | giữ |
| F19 | 4.1.4 | "Hướng dẫn... docs/cicd/deploy_kubernetes/DEPLOY_KUBERNETES.md" | thư mục `docs/cicd/deploy_kubernetes` có tồn tại **[CẦN XÁC NHẬN]** tên tệp | kiểm lại tên tệp |

**Bảng 4.4 sửa lại (khớp Bảng 4.5–4.7):**

| STT | Chức năng chính | Tổng số case | Pass | Fail | Tỷ lệ Pass |
|---|---|---|---|---|---|
| 1 | Xác thực và phân quyền | 6 | 6 | 0 | 100% |
| 2 | Công việc, giai đoạn và bảng tiến độ | 7 | 7 | 0 | 100% |
| 3 | Hoàn thành, thông báo, báo cáo và dự án mẫu | 6 | 6 | 0 | 100% |
| | Tổng | 19 | 19 | 0 | 100% |

**Kết luận chương 4 (đoạn 1 và 2) sau khi sửa:**

> Chương 4 đã hoàn thành giai đoạn cuối của đồ án gồm cài đặt, kiểm thử và đánh giá hệ thống. Hệ thống được cài đặt theo kiến trúc nhiều dịch vụ: hạ tầng dựng bằng Docker Compose, các dịch vụ Spring Boot và giao diện React chạy từ môi trường phát triển; bản chạy thật gồm 18 pod trên một nút k3s tại máy chủ AWS EC2, với quy trình CI/CD bằng GitHub Actions tự kiểm thử, đóng gói, triển khai và có thể quay về bản trước.
>
> Về kiểm thử, 19 test case hệ thống thuộc ba nhóm chức năng đều đạt. Toàn bộ bài kiểm thử đơn vị của các dịch vụ đều đạt trong lượt chạy thực tế **[điền số tổng sau khi chạy lại ở F14]**. Độ phủ dòng đo bằng JaCoCo là **[x]%** toàn backend, nhưng đạt từ 77% đến 98% ở các thuật toán và quy tắc lõi như phát hiện chu trình, phân cấp, cổng xác nhận hoàn thành, nhân bản dự án và dựng thông báo; các phần còn thiếu kiểm thử được nêu rõ để bổ sung.

(Ở bản nộp: "87% đến 98%" nhưng Bảng 4.12 có WorkflowEngineServiceImpl chỉ 77%; sửa "từ 77% đến 98%" cho khớp. Cũng sửa trong Bảng 4.13: "độ phủ 87% đến 98% ở các thuật toán lõi" → "77% đến 98%" hoặc ghi cụ thể lớp.)

---

## PHẦN G. Thứ tự làm việc đề xuất

1. Sửa văn bản theo Phần B (đặc biệt B4, B5, B9) và Phần D.
2. Đánh lại số mục, hình, bảng (B2, B3, B7), rồi cập nhật Mục lục, Danh mục hình, Danh mục bảng và các lời dẫn (Phần C).
3. Chụp 2 ảnh DPR (B5).
4. Chạy lại kiểm thử để chốt số liệu (F14), cập nhật Hình 4.5, Bảng 4.10–4.12, Kết luận chương 4.
5. Rà lại toàn bài bằng cách tìm các dòng bắt đầu bằng "- ", dòng ngắn dưới 15 từ, và các chữ "RAG", "vector", "chu kỳ", "Sprint", "13 container", "20 công cụ".
6. Mục 1.2.4, 2.2.3, 2.7, 4.4 trong Mục lục phải khớp thân bài (Word: chuột phải → Update field → Update entire table).
