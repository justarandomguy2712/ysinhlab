# Đưa ARMOTION lên Vercel

Website chỉ gồm các tệp tĩnh. Không cần cơ sở dữ liệu, không cần biến môi trường. Dự án có khoảng 21 MB tệp MediaPipe và mô hình nhận diện tư thế trong `public/vendor`, nên lần đưa lên đầu tiên sẽ lâu hơn một chút.

## Các bước

1. Tạo tài khoản tại https://vercel.com/signup.
2. Mở PowerShell tại thư mục dự án, tức là thư mục có tệp `vercel.json`, rồi đăng nhập:

   ```powershell
   npx.cmd vercel@latest login
   ```

3. Đưa lên mạng:

   ```powershell
   npx.cmd vercel@latest --prod
   ```

   Đặt tên dự án là `armotion`, thư mục mã để `./`. Nếu được hỏi đổi cài đặt hoặc kết nối Git, chọn **No**.

4. Mở địa chỉ trong mục **Domains** của dự án bằng Chrome hoặc Edge trên máy tính.

Sửa mã xong, chạy lại lệnh ở bước 3 để cập nhật. Dữ liệu trong trình duyệt của người dùng không bị mất.

## Kiểm tra webcam sau khi đưa lên

Webcam chỉ hoạt động khi trang web chạy qua **https** hoặc `localhost`. Vercel đã có sẵn https nên không cần cài thêm gì. Sau khi đưa lên:

1. Mở `https://<địa-chỉ-của-bạn>/vendor/mediapipe/pose_landmarker_lite.task`. Trình duyệt phải tải về một tệp khoảng 5,5 MB. Nếu báo 404 thì thư mục `public/vendor` chưa được đưa lên.
2. Đăng nhập **Bệnh nhân Demo A** → **Tư thế** → **Bật camera**. Lần đầu mô hình tải mất vài giây. Sau đó các điểm nhận diện hiện trên hình.
3. Nếu trình duyệt hỏi quyền dùng camera, chọn **Cho phép**. Nếu lỡ chặn, bấm biểu tượng camera trên thanh địa chỉ để cho phép lại.

## Dữ liệu nằm ở đâu

Trong trình duyệt của từng máy, không nằm trên Vercel. Vì vậy:

- Bệnh nhân và bác sĩ phải dùng **cùng một máy, cùng một trình duyệt** thì bác sĩ mới thấy kết quả.
- Địa chỉ `localhost` và địa chỉ `vercel.app` là hai kho dữ liệu riêng.
- Muốn chuyển máy hoặc chuyển từ `localhost` sang bản trên mạng: đăng nhập bác sĩ → **Dữ liệu** → **Tải tệp sao lưu**, rồi sang nơi mới chọn tệp đó ở **Khôi phục**.
- Sau khi đưa lên mạng, cần hiệu chuẩn lại bằng thước hoặc khôi phục từ tệp sao lưu.

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang bắt đăng nhập Vercel | Bạn đang mở địa chỉ riêng của một lần deploy. Dùng địa chỉ trong **Domains** |
| “Cửa sổ này không cho phép giữ chuột” | Mở bằng cửa sổ Chrome hoặc Edge thường, không mở trong khung nhúng |
| Không thấy dữ liệu cũ | Đang dùng trình duyệt, máy hoặc địa chỉ khác. Khôi phục từ tệp sao lưu |
| “Bộ nhớ trình duyệt đã đầy” | Sao lưu, rồi xóa bớt hồ sơ cũ |
| “Không tải được mô hình nhận diện tư thế” | Kiểm tra bước 1 ở mục Kiểm tra webcam. Tải lại trang |
| “Trình duyệt chưa cho phép dùng camera” | Cho phép camera ở biểu tượng trên thanh địa chỉ, hoặc chọn xác nhận tư thế thủ công |
