# ARMOTION

Website đánh giá và hỗ trợ phục hồi chức năng vận động tay, dùng tay cầm trượt nhận diện như chuột USB.

## Chạy

Cần Node.js 18 trở lên để mở trên máy. Không cần cài thêm thư viện và không cần mạng.

1. Nhấp đúp `start.bat`, hoặc chạy `npm start`.
2. Mở http://localhost:5178 bằng **Chrome hoặc Edge** trên máy tính.

Kiểm thử: `npm test`.

### Tài khoản trình diễn

Ở trang Đăng nhập, bấm thẳng vào **Bác sĩ Demo**, **Bệnh nhân Demo A** (có 8 buổi mô phỏng) hoặc **Bệnh nhân Demo B** (chưa có buổi nào). Không cần mật khẩu. Khi đổi mật khẩu của tài khoản nào, nút vào nhanh của tài khoản đó biến mất.

Nếu cần nhập tay: `bacsi`, `benhnhan`, `benhnhan2`, mật khẩu chung `armotion-demo`.

## Dữ liệu

Toàn bộ nằm trong **LocalStorage** của trình duyệt, không có máy chủ.

- Bệnh nhân và bác sĩ dùng chung một máy và một trình duyệt. Máy khác sẽ không thấy dữ liệu.
- Xóa dữ liệu duyệt web hoặc dùng cửa sổ ẩn danh sẽ mất dữ liệu. Hãy vào **Bác sĩ → Dữ liệu → Tải tệp sao lưu** sau mỗi ngày đo.
- Sức chứa khoảng 5 MB, tương đương hơn 100 buổi tập đầy đủ. Trang **Dữ liệu** hiện mức đã dùng.
- Đăng nhập chỉ để tách hai giao diện, không phải lớp bảo mật: người rành máy tính dùng chung máy vẫn đọc được dữ liệu. Nên dùng mã thay cho tên thật của bệnh nhân.
- Chỉ số được tính từ tín hiệu đầy đủ (khoảng 60–80 mẫu/giây). Đường chuyển động lưu lại và xuất CSV được thưa về 20 mẫu/giây.

## Chuẩn bị tay cầm thật

1. Cắm tay cầm. Không chạm vào chuột khác hay bàn di chuột khi đo, vì Windows cộng dồn tín hiệu của mọi chuột.
2. Vào **Thiết bị → Kiểm tra thiết bị**: đưa sang phải rồi sang trái. Website tự nhận trục và chiều lắp của chuột.
3. Dán hai vạch cách nhau đúng 10 cm (đo bằng thước), rồi **Hiệu chuẩn bằng thước**: 6 lượt qua lại. Chỉ lưu khi sai số lặp lại (CV) không quá 5%.
4. Làm lại bước 3 khi thay chuột, đổi DPI hoặc đổi mức thu phóng trình duyệt.

Khi chuột đang bị giữ, dùng phím: **Space** xác nhận hoặc tạm dừng, **Esc** dừng ngay. Bấm nút chuột cũng tạm dừng bài tập.

Chưa có thiết bị thì chọn **Mô phỏng bằng bàn phím** (← → di chuyển, Shift đi chậm, ↓ về giữa). Các buổi này luôn mang nhãn “Mô phỏng”.

## Cách đo

- **Vị trí** = tổng chuyển động tương đối (`movementX/Y`) từ mốc 0, đọc qua Pointer Lock với `unadjustedMovement`. Không dùng vị trí con trỏ trên màn hình.
- **cm** = count ÷ (count/cm đo bằng thước). Nếu chưa hiệu chuẩn, trình duyệt có gia tốc con trỏ, hoặc mức thu phóng đã đổi, kết quả hiển thị bằng *count*, không có cm.
- **Dead Zone** = 1,25 × dao động đo được khi giữ yên 3 giây. Chỉ bỏ rung khi tay đứng yên, không trừ vào quãng đường khi tay di chuyển.
- **Trôi tín hiệu** chỉ được phát hiện và cảnh báo, không tự bù trừ. Mốc 0 chỉ đặt lại ở bước người dùng xác nhận.
- **Tạm dừng** làm mất dấu vị trí tay cầm, nên khi tiếp tục phải lấy lại mốc giữa.

| Chỉ số | Định nghĩa |
|---|---|
| ROM | Xa nhất bên trái + xa nhất bên phải |
| Tốc độ trung bình | Quãng đường ÷ thời gian, tính từ lúc tay bắt đầu chuyển động đến khi vào vùng đích |
| Tốc độ lớn nhất | Đỉnh tốc độ sau lọc thông thấp Butterworth 6 Hz (không lệch pha) |
| Thời gian phản hồi | Từ tín hiệu đến khi tốc độ vượt 10% đỉnh. Dưới 0,1 giây xem là đoán trước và bỏ qua |
| Độ chính xác | Mục tiêu hoàn thành ÷ tổng mục tiêu × 100% |
| Dao động khi giữ đích | Độ lệch chuẩn vị trí trong 0,4 giây cuối |
| Độ mượt | SPARC (Balasubramanian và cs., 2012), càng gần 0 càng mượt |

Các ngưỡng (CV 5%, rung 0,3 cm, lệch tâm 5% và 15%, thay đổi 5%) là giá trị khởi đầu. Cần xác nhận lại bằng thử nghiệm trên thiết bị thật.

## Giới hạn

- Trình duyệt không phân biệt được tay cầm với chuột khác và không báo trực tiếp khi rút cáp. Website chỉ suy ra từ việc không có tín hiệu.
- Webcam chỉ hiển thị hình trực tiếp kèm khung căn tư thế. Chưa có ước lượng tự động vị trí đầu, vai hay hướng nhìn.
- Xuất PDF dùng hộp thoại in của trình duyệt (chọn “Lưu dưới dạng PDF”).
- Kết quả hỗ trợ theo dõi, không phải chẩn đoán. Phần mềm chưa được kiểm định như thiết bị y tế.

## Triển khai

Xem [DEPLOY.md](DEPLOY.md).

## Cấu trúc

```
public/                toàn bộ website
  js/motion.js         đọc chuột, mốc 0, quy đổi cm
  js/signal.js         lọc tín hiệu, vùng chết, tốc độ, SPARC
  js/metrics.js        công thức chỉ số
  js/device.js         kiểm tra thiết bị, hiệu chuẩn thước, hiệu chỉnh
  js/runner.js         khung chạy bài tập
  js/activities.js     ba bài kiểm tra và trò chơi
  js/store.js          lưu và đọc LocalStorage, sao lưu
  js/seed.js           dữ liệu trình diễn
  js/patient.js, doctor.js, charts.js, webcam.js, ui.js, state.js, app.js   giao diện
server.js, start.bat   mở website trên máy này
test/                  kiểm thử
```
