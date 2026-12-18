# ARMOTION V2.0 – Đánh giá và phục hồi vận động tay

ARMOTION (Arm Movement Assessment & Rehabilitation) là hệ thống hỗ trợ đánh giá và phục hồi chức năng vận động tay. Website đọc chuyển động trái–phải của một tay cầm trượt chế từ chuột USB, qua chế độ giữ chuột (Pointer Lock) của trình duyệt. Webcam nhận diện tư thế đầu và vai bằng MediaPipe Pose, chạy ngay trong trình duyệt.

- **Bệnh nhân** đi qua 8 bước: kiểm tra chuột, kiểm tra tư thế, hiệu chỉnh tâm, hiệu chỉnh phạm vi trái–phải, đánh giá, trò chơi, kết quả, rồi bác sĩ xem báo cáo.
- **Bác sĩ** xem thẻ chỉ số, phân tích tư thế, so sánh các buổi, đặt kế hoạch tập và ngưỡng tư thế, xuất CSV hoặc PDF.

Đại học Bách khoa Hà Nội – Hanoi University of Science and Technology.

> Đây là **dự án học tập thuộc lĩnh vực Kỹ thuật Y sinh**, không phải sản phẩm y tế chính thức và chưa được nhà trường chứng nhận. Hệ thống **không tự động chẩn đoán**. Các ngưỡng vận động và tư thế là ngưỡng kỹ thuật thử nghiệm, chưa được kiểm chứng lâm sàng.

## Chạy trên máy

Cần cài [Node.js](https://nodejs.org) phiên bản 18 trở lên. Không cần `npm install` vì dự án không dùng thư viện cài thêm.

1. Nhấp đúp `start.bat`, hoặc chạy `npm start` trong thư mục dự án.
2. Mở http://localhost:5178 bằng **Chrome hoặc Edge** trên máy tính.

Không có tay cầm thật thì chọn **Mô phỏng bằng bàn phím** ở trang Thiết bị: phím mũi tên trái, phải thay cho tay cầm. Kết quả khi đó luôn có nhãn **Mô phỏng**.

Kiểm thử tự động: `npm test`.

## Vào thử

Trang Đăng nhập có ba nút, bấm là vào, không cần mật khẩu:

- **Bác sĩ Demo**
- **Bệnh nhân Demo A**: có 8 buổi tập mô phỏng, kèm dữ liệu tư thế mô phỏng.
- **Bệnh nhân Demo B**: chưa có buổi tập nào.

Các hồ sơ demo là hư cấu.

## Kiểm tra tư thế bằng webcam

1. **Camera:** xin phép trước khi bật. Người dùng chọn có lưu chỉ số tư thế hay không. Hình ảnh chỉ được xử lý trên máy, không ghi hình, không chụp ảnh, không gửi đi.
2. **Tư thế tham chiếu:** bệnh nhân ngồi thoải mái. Khi tư thế ổn định, người hướng dẫn bấm **Ghi tư thế tham chiếu**. Mỗi bệnh nhân có tham chiếu riêng, không dùng một tỷ lệ cơ thể chung.
3. **Kiểm tra:** bảng 7 tiêu chí cập nhật liên tục.
   - Các tiêu chí: camera, khuôn mặt, hai vai, vị trí đầu, độ nghiêng đầu, độ cân bằng vai, giữ ổn định.
   - Khi mọi tiêu chí đạt liên tục trong thời gian quy định (mặc định 3 giây), dấu tích xanh hiện ra và nút **Xác nhận và tiếp tục** được bật.

Các chỉ số dùng:

| Chỉ số | Cách tính |
|---|---|
| Độ cân bằng vai | `atan2(yPhải − yTrái, xPhải − xTrái)`, đưa về góc nhỏ nhất so với phương ngang, so với tham chiếu |
| Độ nghiêng đầu | Cùng công thức cho đường nối hai mắt (hoặc hai tai nếu không thấy mắt) |
| Vị trí đầu | Độ lệch ngang giữa trung điểm hai mắt và trung điểm hai vai, chia cho độ rộng vai (%) |
| Ổn định | Các tiêu chí phải đạt liên tục trong thời gian cấu hình được |

Mọi số đo là tỷ lệ trên ảnh 2D. Website không quy đổi pixel webcam ra cm và không coi góc trên ảnh là góc khớp cổ thực tế. Khi mất nhận diện, hệ thống không bao giờ báo đạt.

**Không có camera hoặc bệnh nhân không đồng ý:** người hướng dẫn xác nhận tư thế thủ công, ghi rõ lý do. Báo cáo ghi rõ phương pháp xác nhận.

**Trong lúc tập:**
- **Cột camera:** nếu bác sĩ bật theo dõi, webcam hiện ở cột bên phải, không che mục tiêu. Phím **C** thu nhỏ hoặc ẩn cột này.
- **Lệch tư thế:** lệch ngắn không làm dừng bài. Lệch liên tục quá thời gian cấu hình thì có nhắc nhở nhẹ, và có thể tạm dừng nếu bác sĩ bật.
- **Tỷ lệ đạt:** tính trên thời gian có dữ liệu camera hợp lệ. Thời gian mất nhận diện được hiện riêng.
- **Máy yếu:** bác sĩ hoặc bệnh nhân có thể tắt theo dõi, khi đó chỉ kiểm tra tư thế trước khi tập.

## Hiệu chỉnh chuột (giữ nguyên từ bản 1)

- **Trước mỗi buổi:** đưa tay cầm về giữa, giữ yên 3 giây để đo độ ổn định và vùng chết. Con trỏ ảo được đặt về giữa (mốc 0). Sau đó ghi giới hạn trái, phải và trở về giữa để kiểm tra sai lệch.
- **Mốc 0 khi đang tập:** không bao giờ tự đặt lại. Mất Pointer Lock, tạm dừng hoặc trình duyệt khựng thì bài tập dừng và phải lấy lại mốc.
- **Đơn vị cm và cm/s:** chỉ hiển thị sau khi hiệu chuẩn bằng thước (6 lượt, sai số lặp lại ≤ 5%). Nếu chưa hiệu chuẩn, kết quả tính bằng count.
- **Dữ liệu chuyển động:** lưu cả vị trí thô và vị trí sau vùng chết. Các chỉ số tính từ tín hiệu đã lọc thông thấp.

## Lưu ý về dữ liệu (LocalStorage)

- **Cùng một máy, cùng một trình duyệt:** bác sĩ chỉ thấy kết quả trên đúng trình duyệt bệnh nhân đã tập. Muốn chuyển máy thì dùng tệp sao lưu ở **Bác sĩ → Dữ liệu**.
- **Có thể mất:** xóa dữ liệu duyệt web là mất hết, nên hãy sao lưu sau mỗi ngày đo.
- **Không bảo mật:** người dùng chung máy có thể đọc được dữ liệu. Nên dùng mã thay cho tên thật của bệnh nhân. Không đưa tệp sao lưu có dữ liệu bệnh nhân lên GitHub; `.gitignore` đã loại các tệp này.
- **Dung lượng:** khoảng 5 MB, đủ cho hơn 100 buổi tập.

## Cấu trúc thư mục

```
public/                    Toàn bộ website (phần đưa lên Vercel)
  index.html
  css/app.css              Giao diện đỏ – vàng – trắng
  img/logo-bach-khoa.webp  Logo Đại học Bách khoa Hà Nội (tệp gốc, không chỉnh sửa)
  fonts/                   Font Be Vietnam Pro (giấy phép SIL OFL, xem OFL.txt)
  vendor/mediapipe/        MediaPipe Tasks Vision 1.4.0 và mô hình pose_landmarker_lite (giấy phép Apache 2.0)
  js/app.js                Khung trang, điều hướng, đăng nhập
  js/posture.js            Webcam, tải MediaPipe khi cần, lớp phủ, màn hình kiểm tra tư thế
  js/posture-math.js       Tính góc vai, góc đầu, lệch đầu, độ ổn định, nhật ký tư thế
  js/store.js              Lưu dữ liệu vào LocalStorage
  js/seed.js               Tài khoản và dữ liệu demo (mô phỏng)
  js/motion.js             Đọc tay cầm (Pointer Lock) và tay cầm mô phỏng
  js/device.js             Kiểm tra thiết bị, hiệu chuẩn thước, hiệu chỉnh tâm và phạm vi
  js/activities.js         Ba bài đánh giá và trò chơi Hứng quả
  js/runner.js             Khung chạy bài tập, theo dõi tư thế trong lúc tập
  js/signal.js, metrics.js Lọc tín hiệu và tính chỉ số vận động
  js/charts.js             Biểu đồ
  js/patient.js, doctor.js Các trang của bệnh nhân và bác sĩ
  js/state.js, ui.js       Trạng thái phiên và thành phần giao diện dùng chung
test/                      Kiểm thử tự động
server.js, start.bat       Chạy trên máy (dùng cùng header bảo mật với Vercel)
vercel.json                Cấu hình Vercel
DEPLOY.md                  Hướng dẫn đưa lên Vercel
```

## Về công nghệ

Dự án dùng HTML, CSS và JavaScript thuần, không chuyển sang React, TypeScript, Tailwind hay Recharts, để không phải xây lại từ đầu và không bắt người dùng cài môi trường lập trình. Biểu đồ vẽ bằng SVG, trò chơi vẽ bằng HTML5 Canvas. Dữ liệu lưu bằng LocalStorage thay cho IndexedDB.

## Đưa lên mạng

Xem [DEPLOY.md](DEPLOY.md).
