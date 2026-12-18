# ARMOTION – Đánh giá và phục hồi vận động tay

ARMOTION (Arm Movement Assessment & Rehabilitation) là website đọc chuyển động trái–phải của một tay cầm trượt tự làm. Tay cầm được chế từ chuột USB và đọc qua chế độ giữ chuột (Pointer Lock) của trình duyệt.

- **Bệnh nhân:** hiệu chuẩn thiết bị, làm 3 bài kiểm tra và chơi trò chơi phục hồi 3 cấp độ.
- **Bác sĩ:** theo dõi kết quả, đặt giới hạn cấp độ và xuất báo cáo CSV hoặc PDF.

Website chỉ gồm HTML, CSS và JavaScript thuần, không cần cài thư viện. Dữ liệu lưu trong **LocalStorage** của trình duyệt.

> Đây là công cụ hỗ trợ đo và luyện tập, **không tự động chẩn đoán**. Các ngưỡng đánh giá hiện là tạm thời và chưa được kiểm chứng lâm sàng.

## Chạy trên máy

Cần cài [Node.js](https://nodejs.org) phiên bản 18 trở lên.

1. Nhấp đúp `start.bat`, hoặc chạy lệnh `npm start` trong thư mục dự án.
2. Mở http://localhost:5178 bằng **Chrome hoặc Edge** trên máy tính.

Không có tay cầm thật thì dùng **chế độ mô phỏng** trong trang Thiết bị: bấm phím mũi tên trái và phải thay cho tay cầm.

## Vào thử

Trang Đăng nhập có sẵn ba nút, bấm là vào, không cần mật khẩu:

- **Bác sĩ Demo**
- **Bệnh nhân Demo A** (đã có 8 buổi tập mô phỏng)
- **Bệnh nhân Demo B** (chưa có buổi tập nào)

Các hồ sơ demo là hư cấu, dữ liệu mô phỏng luôn có nhãn **mô phỏng**.

## Các chức năng

| Phần | Nội dung |
|---|---|
| Thiết bị | Kiểm tra tay cầm, hiệu chuẩn bằng thước (đo 6 lần, sai lệch ≤ 5%), đặt điểm giữa |
| Kiểm tra | Biên độ vận động (ROM), Tốc độ, Kiểm soát vận động |
| Trò chơi | 3 cấp độ, không tự vượt quá giới hạn bác sĩ đặt |
| Lịch sử | Biểu đồ kết quả qua từng buổi |
| Bác sĩ | Tổng quan, hồ sơ và kế hoạch tập, ghi chú, xuất CSV hoặc PDF |
| Dữ liệu | Sao lưu, khôi phục, xem dung lượng, xóa tất cả |
| Webcam | Tùy chọn, chỉ để xem tư thế, không ghi hình |

Luôn có nút **Dừng** khẩn cấp. Khi chưa hiệu chuẩn bằng thước, kết quả hiện bằng đơn vị "count" thay vì cm.

## Lưu ý về dữ liệu (LocalStorage)

- **Cùng một máy, cùng một trình duyệt:** bác sĩ chỉ thấy kết quả khi dùng đúng trình duyệt bệnh nhân đã tập. Muốn chuyển máy thì dùng tệp sao lưu.
- **Có thể mất:** xóa dữ liệu duyệt web là mất hết, nên hãy sao lưu sau mỗi ngày đo.
- **Không bảo mật:** người dùng chung máy có thể đọc được dữ liệu. Nên dùng mã thay cho tên thật của bệnh nhân.
- **Dung lượng:** khoảng 5 MB, đủ cho hơn 100 buổi tập. Đường chuyển động được lưu ở 20 mẫu/giây.

## Cấu trúc thư mục

```
public/            Toàn bộ website (phần đưa lên Vercel)
  index.html
  css/app.css      Giao diện
  js/app.js        Điều hướng các trang, đăng nhập
  js/store.js      Lưu dữ liệu vào LocalStorage
  js/seed.js       Tài khoản và dữ liệu demo
  js/motion.js     Đọc tay cầm (giữ chuột) và tay cầm mô phỏng
  js/device.js     Kiểm tra thiết bị, hiệu chuẩn
  js/activities.js Các bài kiểm tra và trò chơi
  js/runner.js     Khung chạy một bài tập (bắt đầu, tạm dừng, dừng)
  js/signal.js     Lọc tín hiệu
  js/metrics.js    Tính các chỉ số
  js/charts.js     Vẽ biểu đồ
  js/patient.js    Các trang của bệnh nhân
  js/doctor.js     Các trang của bác sĩ
  js/webcam.js     Xem webcam
  js/state.js      Trạng thái buổi tập đang mở
  js/ui.js         Nút, hộp thoại, thông báo dùng chung
test/              Kiểm thử tự động (chạy: npm test)
server.js          Máy chủ nhỏ để chạy trên máy
start.bat          Nhấp đúp để chạy
vercel.json        Cấu hình Vercel
DEPLOY.md          Hướng dẫn đưa lên Vercel
```

## Đưa lên mạng

Xem [DEPLOY.md](DEPLOY.md).
