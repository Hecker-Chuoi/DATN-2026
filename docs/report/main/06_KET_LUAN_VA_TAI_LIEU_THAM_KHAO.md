# KẾT LUẬN

## 1. Kết quả đạt được

Đồ án đã xây dựng được một hệ thống quản lý dự án và công việc theo mô hình Agile, học hỏi cách tổ chức của Jira nhưng đơn giản hơn và dùng được cho nhiều ngành nghề. Hệ thống gồm sáu thành phần chạy riêng theo kiến trúc Microservice (cổng giao tiếp API, dịch vụ định danh, dịch vụ công việc, dịch vụ không gian làm việc, dịch vụ thông báo, dịch vụ trợ lý AI) cùng giao diện React, đóng gói bằng Docker và được triển khai tự động lên cụm Kubernetes (k3s) trên máy chủ AWS EC2 có HTTPS.

Về chức năng, hệ thống đáp ứng các mục tiêu đề ra ở Chương 1. Về xác thực và phân quyền, đăng nhập được tập trung ở Keycloak (OAuth2, OpenID Connect, JWT) với đăng ký có xác thực email, đăng nhập Google, quên và đặt lại mật khẩu; quyền được phân theo từng dự án bằng ma trận vai trò và quyền lưu thành dữ liệu, cưỡng chế bằng aspect theo nguyên tắc mặc định từ chối, và toàn hệ thống dùng một định danh người dùng duy nhất là Keycloak `sub`. Về quản lý công việc, hệ thống có dự án, công việc phân cấp ba tầng và workflow cấu hình được với điều kiện, bộ kiểm tra và hàm sau chuyển; các liên kết giữa công việc được kiểm tra chu trình phụ thuộc bằng DFS, việc sắp xếp kéo thả dùng LexoRank chỉ cần ghi một bản ghi mỗi lần kéo, mọi thay đổi được ghi nhật ký và bảo vệ bằng khóa lạc quan, còn chi tiết công việc và bình luận đang mở được cập nhật tức thời.

Về Agile, hệ thống có giai đoạn (Sprint) với vòng đời một chiều, Kho việc (Backlog) và bảng Scrum hoặc Kanban có giới hạn WIP và phân làn. Báo cáo Burndown, Velocity và CFD đúng cả với giai đoạn đang chạy (phát lại nhật ký thay đổi) lẫn giai đoạn đã đóng (bản chụp bất biến). Hệ thống còn theo dõi tiến độ cả dự án và cảnh báo sớm thành viên có nguy cơ trễ hạn bằng chỉ số tỷ lệ áp lực hạn chót (DPR) tính từ năng lực làm việc của từng người. Để bảo đảm chất lượng và công bằng, quy trình "Tạm hoàn thành" chỉ cho quản trị viên dự án xác nhận một công việc đã xong, còn sổ ghi đóng góp chỉ thêm, tính điểm có phạt trễ hạn và có bản chụp theo giai đoạn để đánh giá đóng góp của từng thành viên.

Hệ thống thông báo hướng sự kiện gồm 56 loại: sự kiện được ghi vào hộp thư outbox cùng giao dịch với nghiệp vụ, đẩy qua Kafka, lưu có chống trùng, rồi đẩy xuống trình duyệt bằng WebSocket/STOMP và gửi email; người dùng cài đặt được theo nhóm và kênh, và dịch vụ chạy được nhiều bản sao. Để hỗ trợ tạo dự án, hệ thống có dự án mẫu, nhân bản sâu với ánh xạ mã định danh và dời ngày, kiểm tra toàn vẹn của mẫu, cùng tích hợp GitHub gồm OAuth, webhook, đồng bộ Issue và liên kết pull request. Trợ lý AI cho phép tra cứu và thao tác công việc bằng ngôn ngữ tự nhiên qua mô hình Claude bằng cách gọi công cụ, truyền câu trả lời bằng SSE; thao tác ghi phải được người dùng duyệt, quyền luôn được kiểm tra theo chính người đang dùng, và trợ lý có bộ nhớ dài hạn cùng hạn mức lượt gọi mỗi ngày.

Về vận hành, quy trình CI/CD bằng GitHub Actions chạy kiểm thử, dựng bảy ảnh Docker, đẩy lên Docker Hub rồi triển khai lên Kubernetes qua SSH với khóa bị hạn chế, cập nhật cuốn chiếu, kiểm tra sau triển khai và tự quay về bản trước khi lỗi. Cơ sở dữ liệu được sao lưu hằng ngày, còn trạng thái triển khai và cảnh báo máy chủ được gửi về Discord.

Về chất lượng, có 632 bài kiểm thử đơn vị (work-service 421, workspace-service 48, notification-service 154, ai-service 9) đều đạt; hệ thống thông báo còn được kiểm thử tích hợp với Kafka và PostgreSQL thật, kiểm thử giao diện đầu cuối và kiểm thử hai bản sao dùng chung Redis. Về khả năng tổng quát hóa, khảo sát mô phỏng 20 ngành nghề cho thấy mô hình phù hợp tốt với phần mềm, game, marketing, F&B, thương mại điện tử và sự kiện.

## 2. Hạn chế

Hạn chế đầu tiên nằm ở mô hình công việc, nơi có những giới hạn cố ý hoặc chưa kịp mở rộng: ba tầng phân cấp, ba nhóm trạng thái, một người thực hiện duy nhất, đơn vị đo chỉ là điểm câu chuyện và thời gian, chưa có tự động lập lịch theo đường găng và chưa có giao diện quản lý trường tùy chỉnh. Vì vậy các ngành như xây dựng, sản xuất, kiểm toán và luật chưa phù hợp. Về thời gian thực, hiện mới có thông báo, chi tiết công việc và bình luận đang mở được cập nhật tức thời, còn bảng tiến độ và danh sách công việc chưa tự cập nhật khi người khác thay đổi.

Về chất lượng, độ phủ dòng của kiểm thử đơn vị mới đạt 45,8%, đồng thời chưa có kiểm thử tự động cho frontend và kiểm thử đầu cuối trong CI. Về hạ tầng, các dịch vụ dùng chung một cơ sở dữ liệu theo lựa chọn đã nêu ở mục 1.2.1, và cụm Kubernetes chỉ có một nút trên một máy chủ nên chưa chịu lỗi ở mức máy chủ. Cuối cùng, trợ lý AI mới ở mức cơ bản và phụ thuộc dịch vụ mô hình bên ngoài, còn dịch vụ cộng đồng mới ở mức thiết kế, chưa có mã nguồn.

## 3. Hướng phát triển

Trước hết, trợ lý AI có thể được mở rộng để chủ động nhắc các công việc có nguy cơ trễ hạn dựa trên phần phân tích tiến độ sẵn có, gợi ý lập kế hoạch giai đoạn và đo chất lượng câu trả lời bằng một bộ câu hỏi đánh giá. Tiếp theo, bảng tiến độ cần được bổ sung khả năng thời gian thực theo kế hoạch đã nghiên cứu, gồm phát sự kiện thay đổi, hiển thị người đang xem và giải quyết xung đột theo từng trường, tận dụng kênh WebSocket đã có của dịch vụ công việc.

Về mô hình công việc, hệ thống có thể thêm nhóm trạng thái ngoại lệ như hủy và tạm dừng, cho phép nhiều người thực hiện, đơn vị đo tùy chọn, giao diện quản lý trường tùy chỉnh và tự động dời lịch theo phụ thuộc. Hệ thống cũng có thể xây dựng dịch vụ cộng đồng (sáng kiến, bài viết chia sẻ) và tích hợp thêm các công cụ bên ngoài. Cuối cùng, về chất lượng và vận hành, cần nâng độ phủ kiểm thử, bổ sung kiểm thử giao diện tự động và kiểm thử đầu cuối trong CI, theo dõi bằng chỉ số và nhật ký tập trung, tách cơ sở dữ liệu theo dịch vụ và mở rộng cụm thành nhiều nút khi quy mô tăng.

---

# TÀI LIỆU THAM KHẢO

Các mục [1] đến [19], [27] và [28] đã được dẫn ở Chương 1; các mục [20] đến [26] và [29] bổ sung cho Chương 2 đến Chương 4.

[1] Martin Fowler, "Microservices", martinfowler.com/articles/microservices.html

[2] Spring Cloud Gateway, docs.spring.io/spring-cloud-gateway

[3] Spring Boot Reference Documentation, docs.spring.io/spring-boot

[4] React, react.dev

[5] Vite, vite.dev

[6] Keycloak Documentation, keycloak.org/documentation

[7] RFC 6749, The OAuth 2.0 Authorization Framework

[8] OpenID Connect Core 1.0, openid.net/specs/openid-connect-core-1_0.html

[9] RFC 7519, JSON Web Token (JWT)

[10] PostgreSQL Documentation, postgresql.org/docs

[11] Flyway Documentation, documentation.red-gate.com/flyway

[12] Redis Documentation, redis.io/docs

[13] MinIO Documentation, min.io/docs

[14] Apache Kafka Documentation, kafka.apache.org/documentation

[15] Chris Richardson, "Transactional outbox", microservices.io/patterns/data/transactional-outbox.html

[16] RFC 6455, The WebSocket Protocol

[17] STOMP Protocol Specification, stomp.github.io

[18] Docker Documentation, docs.docker.com

[19] GitHub Actions Documentation, docs.github.com/actions

[20] Ken Schwaber, Jeff Sutherland, "The Scrum Guide", scrumguides.org

[21] David J. Anderson, "Kanban: Successful Evolutionary Change for Your Technology Business", Blue Hole Press, 2010

[22] Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein, "Introduction to Algorithms", MIT Press (mục tìm kiếm theo chiều sâu, DFS)

[23] Chris Richardson, "Microservices Patterns", Manning, 2018

[24] OWASP Foundation, "OWASP Top 10: A01 Broken Access Control", owasp.org/Top10

[25] Spring Security Reference, docs.spring.io/spring-security

[26] Atlassian, tài liệu về xếp hạng công việc (ranking) và LexoRank của Jira Software, support.atlassian.com

[27] Kubernetes Documentation, kubernetes.io/docs

[28] K3s Documentation, docs.k3s.io

[29] Yunfan Gao và cộng sự, "Retrieval-Augmented Generation for Large Language Models: A Survey", arXiv:2312.10997, 2023
