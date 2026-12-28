# ARMOTION – Đánh giá và phục hồi vận động tay

> Muốn biết cách dùng trang web? Xem [Hướng dẫn sử dụng](QUY-TRINH.md). Tài liệu này dành cho người đọc và sửa mã.

ARMOTION là viết tắt của Arm Movement Assessment & Rehabilitation. Đây là trang web hỗ trợ đánh giá và luyện tập vận động tay bằng một tay cầm làm từ chuột USB.

- **Bệnh nhân** kiểm tra tư thế bằng webcam, hiệu chỉnh tay cầm, rồi làm các bài trái – phải, đường tròn, ziczac và chơi trò chơi.
- **Bác sĩ** xem kết quả từng buổi, biểu đồ tiến triển, so sánh các buổi, đặt kế hoạch tập, xuất CSV hoặc PDF.

> Đây là **dự án học tập thuộc lĩnh vực Kỹ thuật Y sinh**, không phải sản phẩm y tế chính thức. Hệ thống **không tự động chẩn đoán**. Các ngưỡng là ngưỡng kỹ thuật để thử nghiệm, chưa được kiểm chứng lâm sàng.

## Tóm tắt nhanh

| Mục | Thông tin |
|---|---|
| Trang web | https://labysinh.vercel.app |
| Mã nguồn | https://github.com/justarandomguy2712/ysinhlab |
| Công nghệ | HTML, CSS, JavaScript thuần. Không có máy chủ, không cần cài thư viện |
| Lưu dữ liệu | LocalStorage của trình duyệt |
| Nhận diện qua webcam | MediaPipe Pose, chạy ngay trong trình duyệt |



## 1. Chạy trên máy

Cần cài [Node.js](https://nodejs.org) từ phiên bản 18 trở lên. Không cần chạy `npm install`.

1. Nhấp đúp vào `start.bat`, hoặc chạy `npm start` trong thư mục dự án.
2. Mở http://localhost:5178 bằng Chrome hoặc Edge.

Không có tay cầm thật thì vào trang **Thiết bị**, chọn **Mô phỏng bằng bàn phím**. Dùng các phím mũi tên để di chuyển, phím Home để về giữa, giữ Shift để đi chậm. Kết quả khi đó luôn được gắn nhãn **Mô phỏng**.

Kiểm thử tự động có hai phần:

| Lệnh | Kiểm gì | Cần gì |
|---|---|---|
| `npm test` | Phần tính toán, lưu trữ, trạng thái bài | Chỉ cần Node.js |
| `npm run test:e2e` | Kiểm tra website trong trình duyệt thật, gồm các bài cũ, góc tay, thời lượng và các biến thể trò chơi | Chrome hoặc Edge, và chạy `npm install` một lần trong thư mục `test/e2e` |

Muốn chạy riêng vài trường hợp thì thêm mã vào sau, ví dụ `node test/e2e/run.mjs TC46 BS`.

## 2. Tài khoản thử

Trang Đăng nhập có ba nút, bấm là vào luôn, không cần mật khẩu. Các hồ sơ này đều là hư cấu.

| Nút | Có gì |
|---|---|
| **Bác sĩ Demo** | Quản lý hai bệnh nhân demo bên dưới |
| **Bệnh nhân Demo A** | Có sẵn 8 buổi tập mô phỏng, kèm dữ liệu tư thế |
| **Bệnh nhân Demo B** | Chưa có buổi tập nào |

## 3. Trang web hoạt động thế nào?

```mermaid
flowchart LR
    A[Tay cầm USB] --> B[motion.js đọc chuột]
    W[Webcam] --> P[posture.js nhận diện]
    B --> R[runner.js chạy bài]
    P --> R
    R --> M[metrics.js, geometry.js tính chỉ số]
    M --> S[store.js lưu vào trình duyệt]
    S --> D[doctor.js báo cáo, biểu đồ, CSV]
```

Một buổi tập đi qua 8 bước: thiết bị, tư thế, tâm chuột, phạm vi trái – phải, chọn bài tập, trò chơi, kết quả, bác sĩ xem. Thanh 8 bước luôn hiện trên đầu trang của bệnh nhân.

## 4. Đọc tay cầm và đổi ra cm

### Tay cầm được đọc ra sao

- Trang web dùng **Pointer Lock** để giữ con trỏ, rồi đọc `movementX` và `movementY` của từng sự kiện chuột. Vị trí con trỏ trên màn hình không được dùng.
- Mỗi sự kiện được cộng ngay khi nhận, nên quãng đường không phụ thuộc màn hình vẽ nhanh hay chậm.
- Trục ngang dương là sang phải. Trục dọc dương là đẩy tay cầm ra xa người.
- Rung nhỏ tại chỗ bị bỏ qua nhờ **vùng lọc rung**. Khi tay đã thật sự di chuyển, vị trí thật được trả về đầy đủ, nên chuyển động nhỏ có chủ đích không bị mất.

### Tay cầm một chiều và hai chiều

Bước **Kiểm tra thiết bị** cho người dùng đẩy sang phải, sang trái, lên và xuống. Tay cầm chỉ trượt trái – phải thì người dùng nhấn N ở bước đẩy lên. Khi thử trục Y, hệ thống bỏ phần trượt ngang còn dư và đo chiều kéo về từ điểm đẩy xa nhất. Biểu đồ đổi sang trục dọc ở bước đẩy lên. Trang Trò chơi hiện cả ba trò, chỉ mở nút chơi hai chiều sau khi xác nhận cả hai trục và hiệu chỉnh riêng từng dạng theo hệ số thước hiện tại. WAITER SIMULATOR giữ mã `wipeGame` để đọc lại lịch sử.

| Loại | Dùng được | Ghi chú |
|---|---|---|
| Một chiều | Các bài trái – phải, trò chơi Thu hoạch trái cây | Bài đường tròn, ziczac bị khóa. Hệ thống không tự tạo dữ liệu hai chiều |
| Hai chiều | Tất cả các bài | Cần hiệu chuẩn cả trục X và trục Y để có cm |

### Hiệu chuẩn bằng thước

| Bước | Cách làm | Kết quả |
|---|---|---|
| Trục X | Đi qua lại 6 lượt giữa hai vạch ngang đã biết khoảng cách | **Kx** bằng số count trung bình chia khoảng cách thật |
| Trục Y | Như trên, theo phương dọc. Phải làm trục X trước | **Ky** |
| Kiểm tra độ chính xác | Đo một khoảng cách khác trên thước | Sai số tuyệt đối và sai số tương đối |

- Nhấn Space ở A để lấy mốc, rồi nhấn tại mỗi vạch đích trong 6 lượt đi và về. Hệ thống tự lưu từng trục khi hệ số biến thiên CV không quá 5%. Đây là độ lặp lại. Dùng mục Đo thử để kiểm tra độ chính xác.
- Làm lại trục X sẽ xóa trục Y cũ, vì đổi chuột hoặc DPI làm cả hai trục thay đổi.
- Tay cầm thật phải qua kiểm tra và hiệu chuẩn X trước khi tập. Thiết bị hai chiều cần thêm Y. Mỗi trục cần đủ sáu lượt đo, hệ số khớp khoảng cách trên thước và CV không quá 5%. Hệ số được dùng chung cho các tài khoản trong cùng hồ sơ trình duyệt và cùng địa chỉ web. Khi thay chuột hoặc đổi DPI, phải đo lại. Chế độ mô phỏng có nhãn riêng.
- Xem [công thức quy đổi và cách xác nhận hai vạch](công%20thức.md).
- Đổi mức phóng to của trình duyệt sau khi hiệu chuẩn thì hệ thống báo cần hiệu chuẩn lại.

### Mốc tâm trước mỗi bài

Trước mỗi bài và trò chơi: đưa tay cầm về giữa, nhấn Space, giữ yên 3 giây. Hệ thống kiểm tra rung và trôi trên cả hai trục, đặt mốc 0 cho bài một chiều hoặc mốc 0 trên cả hai trục cho bài hai chiều, hiện dấu tích xanh, đếm ngược rồi mới bắt đầu. Mốc không bao giờ tự đặt lại khi đang đo. Mất Pointer Lock, tạm dừng hoặc trình duyệt bị khựng thì bài tạm dừng và phải lấy lại mốc trước khi làm tiếp.

### Các công thức chính

| Đại lượng | Công thức |
|---|---|
| Quãng đường mỗi sự kiện | deltaX_cm = dX / Kx, deltaY_cm = dY / Ky, deltaS = √(deltaX_cm² + deltaY_cm²) |
| Tổng quãng đường | S = tổng các deltaS |
| Tốc độ trung bình | V = S / t |
| Sai số so với thước | Sai số tuyệt đối = \|đo được − thật\|, sai số tương đối = sai số tuyệt đối / thật × 100% |
| Bán kính tới tâm | R = √((X − Cx)² + (Y − Cy)²) |
| Chu vi đường tròn mẫu | C = 2 × π × R mục tiêu |
| Sai lệch đường tròn | \|R − R mục tiêu\| |
| Đoạn ziczac | L = √((X2 − X1)² + (Y2 − Y1)²) |
| Góc | Theta = atan2(Y − Cy, X − Cx) × 180 / π |
| Tốc độ góc | Độ thay đổi góc chia thời gian |

Góc quét được cộng dồn liên tục qua mốc ±180°, ví dụ 179° sang −179° là thêm 2°. Đi qua lại trên một cung nhỏ hoặc cắt ngang qua tâm không được tính thành vòng.

Bài đánh giá đường tròn dùng cùng góc quét tích lũy trong lúc tập để xét hoàn thành, tính số vòng và tốc độ góc. Khung hình vượt mốc 360° có thể đến trước lần lưu tọa độ kế tiếp. Vì vậy, `circleMetrics` chỉ tính lại góc từ chuỗi tọa độ khi không có góc quét trực tiếp. Khi tập tiếp sau tạm dừng, điểm đầu tiên chỉ dùng làm mốc mới. Khi làm lại bài, góc được tính từ đầu.

## 5. Các bài tập

| Dạng | Bài | Đo gì | Tệp |
|---|---|---|---|
| Trái – phải | Phạm vi vận động | Xa nhất mỗi bên, ROM | `activities.js` |
| Trái – phải | Tốc độ vận động | Tốc độ, thời gian phản hồi, độ mượt SPARC | `activities.js` |
| Trái – phải | Kiểm soát vận động | Độ chính xác, độ vững khi giữ đích | `activities.js` |
| Trái – phải | Trò chơi Thu hoạch trái cây | Điểm, độ chính xác, quãng đường | `activities.js` |
| Đường tròn | Chuyển động theo đường tròn | Số vòng, góc quét, sai lệch quỹ đạo, tỷ lệ bám đúng | `activities2d.js` |
| Đường tròn | Đo góc quét bằng chuột | Góc lớn nhất, nhỏ nhất, tổng góc quét, sai lệch so với mục tiêu | `activities2d.js` |
| Đường tròn | Trò chơi Chinh phục vòng tròn | Điểm, ngôi sao, số vòng | `activities2d.js` |
| Ziczac | Chuyển động theo đường ziczac | Số điểm đúng thứ tự, số lần và góc đổi hướng, sai lệch | `activities2d.js` |
| Ziczac | Trò chơi WAITER SIMULATOR | Điểm, phần trăm sạch, tỷ lệ bám đường, số lần và góc đổi hướng | `wipe-game.js`, `wipe.js` |
| Webcam | Góc khuỷu tay | Góc lớn nhất, nhỏ nhất, biên độ | `elbow.js` |

Bài đường tròn và ziczac cần **hiệu chỉnh riêng** trong `calib2d.js`: giữ yên ở tâm, đo phạm vi trái, phải, lên, xuống, thử vẽ vòng tròn theo hai chiều hoặc thử một đường ziczac ngắn. Hệ thống đề xuất kích thước, người hướng dẫn xác nhận. Kích thước không được vượt phạm vi đã đo. Hai mức Dễ và Trung bình chỉ đổi độ rộng đường dẫn, cỡ khăn, số ngôi sao hoặc vết bẩn, số lần đổi hướng và số vòng.

**Vòng tròn lớn trên màn hình, bán kính thật không đổi.** Hàm `circleView` trong `geometry.js` chọn tỷ lệ vẽ sao cho đường kính chiếm từ 80% đến 90% cạnh ngắn của khu vực chơi, và cả dải dung sai vẫn nằm trọn trong khung. Tỷ lệ này chỉ dùng để vẽ. Bán kính mục tiêu, quãng đường, tốc độ và góc luôn tính từ vị trí thật của tay cầm.

**Cách tính độ sạch của trò chơi lau bàn.** Ở dạng cơ bản, vết bẩn nằm dọc đường ziczac và cố định theo mức độ. Dạng liên tục đổi cách rải vết bẩn theo lượt. Dạng toàn mặt bàn cho phép lau tự do. Mặt bàn được chia thành lưới ô nhỏ gọi là mặt nạ:

- Khăn đi một đoạn thì mỗi ô bớt bẩn theo đúng độ dài đoạn đường khăn phủ lên ô đó. Cách tính này không phụ thuộc số khung hình, nên chuột đi nhanh vệt lau vẫn liền.
- Khăn chạm nhẹ chỉ làm mờ. Phải chà đủ quãng đường bằng hai phần ba bán kính khăn thì ô mới sạch hẳn.
- Mức độ sạch bằng số ô đã sạch chia số ô bẩn ban đầu, nhân 100%. Mỗi ô chỉ được đếm một lần nên không vượt quá 100%.
- Hình ảnh được vẽ từ chính mặt nạ này, nên nhìn thấy sạch ở đâu thì số liệu tính sạch ở đó.

Trò chơi ziczac cũ tên là Hành trình ziczac, mã `zigzagGame`. Trò này không còn chơi được nhưng kết quả đã lưu vẫn hiện đầy đủ trong báo cáo.

**Ba loại góc khác nhau**, không thay thế cho nhau:

| Góc | Nguồn | Ý nghĩa |
|---|---|---|
| Góc quét | Tay cầm, quanh tâm quay do người hướng dẫn đặt | Tay cầm quay được bao nhiêu độ trên mặt bàn, không phải góc khớp |
| Góc đổi hướng | Tay cầm, tại các đỉnh ziczac | Đường đi bẻ hướng bao nhiêu độ |
| Góc khuỷu tay | Webcam, từ ba điểm vai, khuỷu tay, cổ tay | Góc ước lượng trên ảnh 2D. Không đo được động tác xoay sấp – ngửa cẳng tay |

Màn hình bài tập chỉ hiện vài con số cho bệnh nhân. Toàn bộ chỉ số nằm trong báo cáo của bác sĩ. Ý nghĩa từng con số được giải thích trong [Hướng dẫn sử dụng](QUY-TRINH.md).

### Thời gian và kết quả trò chơi

Hai mức Dễ và Trung bình luôn mở cho cả ba trò. Bác sĩ chỉ đề nghị mức khởi đầu. Cấu hình mức cũ vẫn được giữ để đọc lịch sử.

Để kết thúc buổi, `gameProgress` trong `store.js` kiểm tra các bản ghi đã lưu của chính buổi đó. Phải có đủ `game`, `circleGame` và `wipeGame` đã hoàn thành với đơn vị cm từ tay cầm thật. Chơi lặp một trò, bài đánh giá, lượt dở và trò ziczac cũ không thay thế trò còn thiếu. Khi đổi tay hoặc thiết bị mà phải tạo buổi mới, buổi cũ chưa đủ điều kiện được đánh dấu dở bằng `interrupted`. Dữ liệu vẫn còn trong lịch sử.

Chỉ buổi đã kết thúc và đủ ba trò mới được xuất PDF ở cả hai tài khoản. Báo cáo trên màn hình và CSV vẫn cho phép xem lại bài dở.

Cả ba trò chơi có các mốc 30 giây, 1, 2, 3, 5, 10 và 15 phút, thời gian tự nhập theo giây và chế độ tự do. Thu hoạch trái cây dùng thời gian mặc định theo kế hoạch của bác sĩ. Hai trò hai chiều mặc định theo số lượt để giữ cách chơi cũ. Khi chọn thời gian hoặc chơi tự do, hoàn thành một lượt sẽ mở lượt kế tiếp cùng mức độ.

Ba trò dùng chung số đo khi chốt bài, lưu thời gian đến phần nghìn giây và hiển thị đến phần trăm giây. CSV chuyển động giữ mẫu có tốc độ cao nhất kể cả khi giảm mật độ mẫu. Bảng từng lượt được đưa vào bản in. Với bài đổi bán kính, xem bán kính từng lượt trong bảng và ở dòng `luot_targetRadius` của CSV.

Trong WAITER SIMULATOR, điểm đặt khăn không tính là một mốc đã qua. Chỉ cộng thêm số mốc và diện tích của bàn kế tiếp khi đã đặt khăn xuống. Số lần tạm dừng mỗi lượt tính từ đầu lượt đó.

Đồng hồ bắt đầu sau khi đặt tâm và đếm ngược. Quãng đường trò chơi gồm cả đoạn đi đến điểm xuất phát và giữa các lượt. Trục ngang cộng trị tuyệt đối từng bước sau lọc rung, chia cho Kx. Hai chiều dùng cả Kx và Ky theo công thức ở phần 4. Tốc độ trung bình bằng tổng quãng đường chia thời gian chơi, kể cả lúc đứng yên trong bài. Tốc độ hiện tại tính từ quãng đường tăng thêm trong khoảng 0,1 giây gần nhất chia cho thời gian thực của khoảng đó. Tốc độ lớn nhất lấy từ các khoảng này. Khi nghỉ, đồng hồ và bộ cộng quãng đường đều dừng. Tiếp tục sẽ lấy lại tâm chuột và bắt đầu một đoạn ghi mới.

Trong bài đánh giá đường tròn và ziczac, chỉ đo từ khi vào đường mẫu như trước. Trong trò chơi, độ bám đường và sai lệch cũng chỉ xét các đoạn có đường mẫu đang theo. Tổng độ sạch bằng tổng số ô sạch chia tổng số ô bẩn ban đầu của các bàn đã tính. Mỗi lượt có kết quả riêng. Một cung và một lần đi nửa vòng rồi trở lại đều tính là lượt, không cộng thành vòng 360°.

### Trạng thái của một bài và cách rời bài giữa chừng

Mọi màn hình toàn trang, từ hiệu chỉnh đến trò chơi, đều dùng chung lớp `Stage` trong `ui.js`. Cả website chỉ có tối đa một màn hình như vậy hoạt động. Mở cái mới thì cái cũ tự đóng.

| Trạng thái | Nghĩa |
|---|---|
| `IDLE` | Không có bài nào đang mở |
| `READY` | Đã mở màn hình bài, chưa bắt đầu |
| `CALIBRATING` | Đang hiệu chỉnh, hoặc đang đặt tâm trước khi đo |
| `RUNNING` | Đang đo |
| `PAUSED` | Đang tạm dừng, dữ liệu và tiến trình còn nguyên |
| `COMPLETED` | Đã làm xong |
| `CANCELLED` | Kết thúc khi chưa xong |
| `ERROR` | Có lỗi. Bài dừng, chuột được nhả, có nút đóng |

- **Tạm dừng:** bấm chuột, Esc, mất Pointer Lock, đổi thẻ, đổi cửa sổ, thoát toàn màn hình đều đi qua cùng một hàm `hold`. Chuột được nhả và thanh menu nổi lên trên màn hình bài để bấm được.
- **Lỗi khi lưu bài.** Nếu ghi dữ liệu thất bại, nút Quay về cũng hỏi trước khi rời bài. Lựa chọn bỏ lưu chỉ có hiệu lực trong hộp thoại đang báo lỗi. Chọn ở lại rồi chuyển trang lần nữa sẽ thử lưu lại. Nếu lịch sử đã ghi thành công nhưng cập nhật `sessionStorage` thất bại, trang cảnh báo về tiến độ của thẻ và không ghi trùng bài.
- **Rời bài dở:** bấm menu, nút Quay lại, Tiến tới hay Đăng xuất đều qua hàm `guard` hoặc trình nghe `hashchange` trong `app.js`. Website hỏi một lần rồi mới đi. Khi có ít nhất một sự kiện trong bài, từ 1 giây đo và hơn 10 mẫu, phần đã đo được lưu với `complete` bằng 0. Ở chế độ tự do, người tập chủ động chọn **Kết thúc và lưu** để hoàn thành, còn rời qua menu vẫn là bỏ dở.
- **Dọn dẹp:** trình nghe sự kiện, vòng vẽ, bộ hẹn giờ đăng ký qua lớp `Scope` trong `lifecycle.js`, đóng màn hình là gỡ hết. Hàm đóng gọi nhiều lần vẫn an toàn.
- **Việc trả lời muộn:** yêu cầu giữ chuột và mở camera đều có số thứ tự. Nếu trình duyệt trả lời khi bài đã đóng thì chuột được nhả ngay và camera được tắt ngay.

## 6. Webcam

Trang web luôn hỏi trước khi bật camera, và người dùng chọn có lưu chỉ số hay không. Hình ảnh chỉ được xử lý trên máy, không quay phim, không chụp ảnh, không gửi đi đâu. Chỉ các con số được lưu.

**Kiểm tra tư thế trước buổi tập:** người hướng dẫn ghi **tư thế tham chiếu** của chính bệnh nhân, rồi bảng 7 tiêu chí được kiểm tra liên tục. Dấu tích xanh hiện khi người tập giữ tư thế đạt yêu cầu đủ thời gian bác sĩ đặt, mặc định là 3 giây.

| Chỉ số | Cách tính |
|---|---|
| Độ cân bằng vai | Góc của đường nối hai vai so với phương ngang |
| Độ nghiêng đầu | Góc của đường nối hai mắt. Không thấy mắt thì dùng hai tai |
| Vị trí đầu | Khoảng lệch ngang giữa điểm giữa hai mắt và điểm giữa hai vai, chia bề ngang hai vai, tính theo phần trăm |
| Ổn định | Các tiêu chí phải đạt liên tục trong thời gian bác sĩ đặt |

- Mọi số đo là tỷ lệ trên ảnh 2D, không đổi ra cm và không coi là góc khớp cổ thật.
- Mất nhận diện thì không bao giờ báo đạt.
- Không có camera hoặc bệnh nhân không đồng ý thì người hướng dẫn xác nhận thủ công, báo cáo ghi rõ cách xác nhận.

**Trong lúc tập:** nếu bác sĩ bật theo dõi, webcam hiện ở cột bên phải, phím C để thu nhỏ hoặc ẩn. Lệch tư thế ngắn thì bài vẫn chạy, lệch lâu thì nhắc nhẹ và có thể tạm dừng nếu bác sĩ bật. Tỷ lệ tư thế đạt chỉ tính trên thời gian camera có dữ liệu hợp lệ. Máy yếu thì có thể tắt theo dõi trong lúc tập.

### Theo dõi tay khi chơi

Chọn camera chính diện ở bước tư thế. Để đo tay, chọn camera nhìn xuống trong màn hình chuẩn bị trò chơi. Có thể đổi vị trí cùng một camera. Hai chế độ dùng chung MediaPipe Pose Landmarker và lần lượt dùng một luồng video. Khi đo tay, chương trình dừng theo dõi tư thế đầu và vai.

- Dùng `elbowOf` để đưa điểm trên ảnh soi gương về cùng đơn vị chiều cao khung hình. Loại điểm ngoài khung, độ tin cậy dưới 0,6 hoặc đoạn tay ngắn hơn 3% chiều cao ảnh.
- Hướng trước vuông góc với đường từ vai trái đến vai phải. Nếu chỉ có một vai, người hướng dẫn phải xác nhận bắp tay đang hướng trước. Khi đó không có đường vai độc lập để kiểm tra hướng.
- Giữ yên 3 giây để ghi mốc. Góc ban đầu so với hướng trước và góc hiện tại so với bắp tay lúc đặt mốc đều dùng atan2 của tích có hướng và tích vô hướng. Quy ước dương khi mở ra ngoài cho cả hai bên. Cộng chênh lệch góc ngắn nhất để tránh nhảy qua ±180°.
- Góc khuỷu dùng arccos của tích vô hướng giữa hai vector từ khuỷu đến vai và cổ tay, chia tích độ dài, giới hạn từ −1 đến 1. Tay thẳng gần 180°. Biên độ từng góc bằng cực đại trừ cực tiểu. Khoảng cách vai đến cổ tay chia cho chiều dài bắp tay trên ảnh lúc đặt mốc.
- Lọc mượt góc theo thời gian với hằng số 0,09 giây. Tốc độ mở bắp tay lấy độ lớn chênh lệch góc chia thời gian. Chỉ cộng thời gian nhận diện khi có hai mẫu hợp lệ liên tiếp, cách nhau không quá 0,45 giây. Không tính tốc độ qua khoảng mất tín hiệu hay tạm dừng.
- Cảnh báo khi vai dịch quá 12% chiều cao ảnh, đường vai đổi hướng trên 15° hoặc bề rộng vai thay đổi trên 20%. Đây là dấu hiệu cần kiểm tra lại vị trí camera và người tập. Không thể phân biệt chắc chắn hai nguyên nhân hoặc phát hiện mọi dịch chuyển.

Đây là ước lượng trên mặt phẳng ảnh. Chưa kiểm chứng độ chính xác ở góc nhìn từ trên xuống. Không dùng làm góc khớp giải phẫu 3D, góc xoay sấp – ngửa hay căn cứ chẩn đoán.

## 7. Dữ liệu

Dữ liệu nằm trong LocalStorage của trình duyệt, không có máy chủ.

| Điều cần biết | Chi tiết |
|---|---|
| Phải dùng chung máy | Bác sĩ chỉ thấy kết quả trên đúng trình duyệt mà bệnh nhân đã tập. Chuyển máy bằng tệp sao lưu ở **Bác sĩ → Dữ liệu** |
| Có thể mất | Xóa dữ liệu duyệt web là mất hết. Nên sao lưu sau mỗi ngày đo |
| Không bảo mật | Người dùng chung máy đọc được. Nên dùng mã thay tên thật. Tệp `.gitignore` đã chặn tệp sao lưu khỏi GitHub |
| Dung lượng | Trang web ước tính giới hạn lưu trữ là 5 MB. Số buổi lưu được tùy vào dung lượng trình duyệt cho phép, số bài mỗi buổi, thời lượng từng bài và số mẫu được lưu. Khi lưu, hệ thống giảm tần suất lấy mẫu chuyển động xuống khoảng 20 mẫu mỗi giây |
| Dữ liệu cũ | Bản mới vẫn đọc được dữ liệu và tệp sao lưu của bản trước |

Mỗi bài được lưu kèm: bên tay, loại bài, kết quả hiệu chỉnh, hệ số Kx và Ky, chuỗi tọa độ X và Y, các chỉ số, điểm số, trạng thái hoàn thành và điều kiện bài như bán kính, kích thước ziczac, mức độ. Khi so sánh hai buổi, bác sĩ chỉ thấy mức tăng giảm của bài đường tròn và ziczac nếu hai lần có cùng điều kiện.

Kết quả trò chơi lưu thời điểm bắt đầu, kết thúc, thời lượng đã chọn, thời gian chơi và từng lượt. Chuỗi `armotion.samples.<id>g` lưu thời gian chơi, quãng đường tích lũy, tốc độ, góc bắp tay, góc khuỷu, tốc độ góc bắp tay, khoảng cách vai đến cổ tay tương đối và số đoạn ghi. Chỉ lưu số đo tay khi có đồng ý. Khi chơi lâu, hệ thống giảm mật độ mẫu để tiết kiệm bộ nhớ, vẫn cộng quãng đường theo sự kiện. Dung lượng trình duyệt vẫn có giới hạn.

Khoảng cách và tốc độ được tính bằng cm và cm/s ngay khi đo. Báo cáo, PDF và CSV dùng số đã lưu của từng bài, không chia lại cho hệ số hiện tại. Với bài cũ thiếu hiệu chuẩn, `reportSession` loại số đo phụ thuộc thước khỏi bản báo cáo và tệp xuất. Bản gốc trong bộ nhớ trình duyệt và bản sao lưu vẫn nguyên vẹn.

CSV chỉ số có cột `don_vi_chi_so`. CSV chuyển động ghi riêng `don_vi_quang_duong` và `don_vi_toc_do`. Vị trí thô là vị trí trước lọc rung và đã đổi sang cm khi có hiệu chuẩn.

CSV chỉ số có thêm dạng bài, thời điểm chơi, số lượt và mã bài. CSV chuyển động phân biệt dòng `vi_tri` với `trong_game`. Ghép theo mã bài, đoạn ghi và thời gian tính từ lúc chơi. Ô trống là thiếu dữ liệu.

## 8. Chức năng của từng tệp

### Thư mục gốc

| Tệp | Chức năng |
|---|---|
| `README.md` | Tài liệu kỹ thuật này |
| `QUY-TRINH.md` | Hướng dẫn sử dụng viết bằng lời thường, kèm giải thích các con số |
| `DEPLOY.md` | Hướng dẫn đưa trang web lên Vercel |
| `package.json` | Thông tin dự án và ba lệnh `npm start`, `npm test`, `npm run test:e2e` |
| `server.js` | Máy chủ nhỏ để chạy trên máy tại localhost:5178, dùng chung header bảo mật với Vercel |
| `start.bat` | Nhấp đúp để chạy trên Windows: kiểm tra Node.js, mở trình duyệt, khởi động `server.js` |
| `vercel.json` | Cấu hình Vercel: lấy thư mục `public` làm trang web, đặt header bảo mật và quyền dùng camera |
| `.gitignore` | Các tệp không đưa lên GitHub, như dữ liệu bệnh nhân và tệp sao lưu |
| `.vercelignore` | Các tệp không đưa lên Vercel, như tài liệu và kiểm thử |

### Thư mục `public`

| Tệp | Chức năng |
|---|---|
| `index.html` | Trang duy nhất của website, mọi trang con được vẽ vào đây |
| `css/app.css` | Toàn bộ giao diện: màu xanh, menu, thẻ chỉ số, màn hình tập, khung camera, thanh 8 bước, kiểu in |
| `vendor/mediapipe/vision_bundle.mjs` | Thư viện MediaPipe Tasks Vision bản 1.4.0 |
| `vendor/mediapipe/wasm/` | Phần lõi của MediaPipe chạy trong trình duyệt |
| `vendor/mediapipe/pose_landmarker_lite.task` | Mô hình nhận diện tư thế bản nhẹ, khoảng 5,5 MB |
| `vendor/mediapipe/LICENSE` | Giấy phép Apache 2.0 của MediaPipe |

### Thư mục `public/js`, chia theo nhóm

**Khung trang và giao diện**

| Tệp | Chức năng |
|---|---|
| `app.js` | Điểm khởi đầu: điều hướng, khung trang, menu, trang giới thiệu, đăng nhập, hỏi trước khi rời bài dở |
| `ui.js` | Thành phần dùng chung: tạo HTML an toàn, thông báo, hộp thoại, thanh 8 bước, thanh trượt minh họa, màn hình tập toàn trang `Stage` |
| `lifecycle.js` | Tám trạng thái của một bài và lớp gom việc dọn dẹp khi rời bài |
| `state.js` | Ghi nhớ người đăng nhập, buổi tập đang mở và lần kiểm tra tư thế, kể cả khi tải lại trang |
| `patient.js` | Các trang của bệnh nhân: trang chủ, đồng ý thu thập dữ liệu, thiết bị, tư thế, hiệu chỉnh, chọn bài tập, trò chơi, kết thúc buổi, lịch sử |
| `doctor.js` | Các trang của bác sĩ và báo cáo buổi tập dùng chung cho hai vai trò |

**Đọc tay cầm và hiệu chỉnh**

| Tệp | Chức năng |
|---|---|
| `motion.js` | Giữ và nhả chuột qua Pointer Lock, đọc chuyển động, cộng dồn vị trí một chiều và hai chiều, đo quãng đường theo từng sự kiện, tay cầm mô phỏng |
| `device.js` | Kiểm tra tay cầm một chiều hay hai chiều, hiệu chuẩn trục X và Y, đo thử và tính sai số, hiệu chỉnh tâm và phạm vi trái – phải |
| `calib2d.js` | Hiệu chỉnh trước bài đường tròn và ziczac, đề xuất kích thước bài |
| `signal.js` | Xử lý tín hiệu: vùng lọc rung một chiều và hai chiều, kiểm tra độ ổn định, bộ lọc, vận tốc, độ mượt SPARC |

**Bài tập và chỉ số**

| Tệp | Chức năng |
|---|---|
| `runner.js` | Khung chạy chung cho mọi bài: lấy mốc tâm, đếm giờ, tạm dừng, rời bài giữa chừng, theo dõi tư thế, tính và lưu kết quả đúng một lần |
| `game-options.js` | Tùy chọn trước khi chơi và kiểm tra giới hạn đã hiệu chỉnh |
| `routes.js` | Tạo đường dẫn và chọn bán kính, chiều đi cho từng lượt |
| `rounds.js` | Tách kết quả các lượt trò chơi hai chiều và tính tổng |
| `arm-camera.js` | Chọn camera nhìn xuống, xem trước và hiển thị góc trong trò chơi |
| `arm-math.js` | Đặt mốc, tính góc, kiểm tra độ ổn định và tổng hợp số đo tay |
| `activities.js` | Ba bài trái – phải và trò chơi Thu hoạch trái cây |
| `activities2d.js` | Bài đường tròn, ziczac, đo góc quét, trò chơi Chinh phục vòng tròn và các mức độ của trò chơi hai chiều |
| `wipe.js` | Lõi của trò chơi lau bàn: rải vết bẩn dọc đường ziczac, mặt nạ và phần trăm sạch |
| `wipe-game.js` | Trò chơi WAITER SIMULATOR: luật chơi, điểm số, vẽ mặt bàn, vết bẩn và khăn |
| `metrics.js` | Chỉ số của các bài trái – phải, tên và đơn vị hiển thị của mọi chỉ số |
| `geometry.js` | Toán hai chiều: góc, góc quét qua ±180°, khoảng cách tới đoạn thẳng, đường ziczac mẫu, tỷ lệ vẽ trên màn hình, chỉ số bài đường tròn, ziczac, góc quét, góc khuỷu |

**Webcam**

| Tệp | Chức năng |
|---|---|
| `posture.js` | Bật webcam, tải MediaPipe khi cần, vẽ điểm nhận diện, màn hình kiểm tra tư thế |
| `posture-math.js` | Tính góc vai, góc đầu, độ lệch đầu, nhật ký tư thế, ngưỡng mặc định và góc khuỷu tay |
| `elbow.js` | Màn hình đo góc khuỷu tay: vẽ hai đoạn tay và cung góc, ghi góc lớn nhất, nhỏ nhất, biên độ |

**Dữ liệu và biểu đồ**

Trong `charts.js`, biểu đồ theo thời gian dùng mốc chia đầu và cuối để đặt giới hạn trục dọc. Khi chiều rộng thay đổi, biểu đồ tính lại khoảng cách giữa các nhãn thời gian. Mỗi tiêu đề nằm cùng khối với biểu đồ để tránh ngắt trang giữa hai phần khi in.

Khi rê chuột hoặc chạm vào biểu đồ, trang tìm mẫu gần nhất theo thời gian trong dữ liệu gốc. Với quỹ đạo hai chiều, trang tìm điểm gần nhất trên mặt phẳng và hiện thời điểm cùng tọa độ X, Y. Các phím mũi tên chuyển theo thứ tự mẫu đã ghi. Không nối đường qua chỗ mất tín hiệu hoặc tạm dừng. Nhãn tương tác chỉ hiện trên màn hình.

| Tệp | Chức năng |
|---|---|
| `store.js` | Lưu tài khoản, hồ sơ, buổi tập, hiệu chuẩn, nhận xét. Xuất CSV, sao lưu và khôi phục |
| `seed.js` | Tạo tài khoản demo và 8 buổi tập mô phỏng |
| `charts.js` | Biểu đồ tiến triển, chuyển động, tư thế, quỹ đạo mẫu so với quỹ đạo thực tế cùng tỷ lệ hai trục, góc khuỷu tay |

### Thư mục `test`

| Tệp | Kiểm tra điều gì |
|---|---|
| `core.test.mjs` | Vùng lọc rung, độ ổn định, bộ lọc, độ mượt, cách tính phạm vi vận động |
| `posture.test.mjs` | Góc vai, góc đầu, độ lệch, không báo đạt khi mất nhận diện, nhật ký tư thế |
| `geometry.test.mjs` | Đi chéo 3 cm và 4 cm ra 5 cm, chu vi đường tròn, tốc độ trung bình, góc vuông, góc qua ±180°, đi qua lại không thành vòng, ziczac, góc quét, góc khuỷu |
| `store.test.mjs` | Tài khoản, phân quyền, buổi tập, CSV, sao lưu, bộ nhớ đầy, dữ liệu tư thế |
| `wipe.test.mjs` | Chỉ vùng khăn đi qua mới sạch, lau lại không cộng thêm, chuột nhanh không đứt vệt, tỷ lệ vẽ vòng tròn, trạng thái bài, dọn dẹp |
| `upgrade.test.mjs` | Góc hai bên tay, mất tín hiệu, hệ số thước và phạm vi các đường dẫn |
| `e2e/cases.mjs` | Các ca TC và BS cũ, các nhóm VC, CG, LB, TD, TG và KT cho trò chơi, camera, hiệu chuẩn và thời gian |
| `e2e/kit.mjs` | Bộ công cụ: mở Chrome, đăng nhập, di tay cầm, kiểm tra không còn gì chạy ngầm sau mỗi trường hợp |
| `e2e/run.mjs` | Chạy các trường hợp song song rồi in số PASS và FAIL |
| `e2e/package.json`, `e2e/package-lock.json` | Khai báo thư viện Playwright, tách riêng để website vẫn không phụ thuộc gói nào |

Muốn kiểm tra đủ 1, 3, 5, 10 và 15 phút theo đồng hồ thật, chạy trong PowerShell như dưới đây. Các phiên dài dùng tín hiệu thử và chạy riêng với nhóm TG dùng đồng hồ mô phỏng.

```powershell
$env:E2E_LONG = '1'
node test/e2e/run.mjs REAL
Remove-Item Env:E2E_LONG
```

Kiểm thử trong trình duyệt dùng camera giả và mô hình nhận diện giả. Khóa chuột được giả lập, riêng `BS12` dùng khóa chuột thật của Chrome. Vẫn cần kiểm chứng nhận diện trên người thật và đo độ chính xác của tay cầm thật bằng thước theo mục **Đo thử** ở trang **Thiết bị**.

## 9. Đưa lên mạng

Sau khi sửa, mở PowerShell rồi chạy:

```powershell
cd "C:\Users\manhh\OneDrive\Documents\ARMOTION"
```

```powershell
npx --yes vercel@latest deploy --prod --yes
```

Hướng dẫn đầy đủ, gồm cả cách đưa lên lần đầu và cách kiểm tra webcam, có trong [DEPLOY.md](DEPLOY.md).
