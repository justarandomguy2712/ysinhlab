# Đưa ARMOTION lên Vercel

Website chỉ gồm các tệp tĩnh. Không cần cơ sở dữ liệu, không cần biến môi trường. Dự án có khoảng 21 MB tệp MediaPipe và mô hình nhận diện tư thế trong `public/vendor`, nên lần đưa lên đầu tiên sẽ lâu hơn một chút.

## Cập nhật trang web hiện tại

Dự án đang nằm trong thư mục:

```
C:\Users\manhh\OneDrive\Documents\ARMOTION
```

Thư mục này đã được nối sẵn với dự án `scratch-2026-12-16-50b662` trên Vercel, có địa chỉ https://labysinh.vercel.app. Mỗi lần sửa xong và muốn cập nhật trang web, chỉ cần mở PowerShell rồi chạy hai lệnh:

```powershell
cd "C:\Users\manhh\OneDrive\Documents\ARMOTION"
```

```powershell
npx --yes vercel@latest deploy --prod --yes
```

Khi thấy dòng **Aliased** kèm địa chỉ `labysinh.vercel.app` là đã xong. Mở trang và nhấn Ctrl + F5 để xem bản mới.

Thư mục ẩn `.vercel` bên trong dự án giữ thông tin kết nối với Vercel. Nếu chép dự án sang máy khác hoặc thư mục khác, hãy chép cả thư mục này. Nếu lỡ mất, chạy lệnh sau rồi chọn lại dự án `scratch-2026-12-16-50b662`:

```powershell
npx --yes vercel@latest link
```

## Đưa lên Vercel lần đầu

Phần này chỉ cần khi làm lại từ đầu với một tài khoản Vercel mới.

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

Sau lần đầu, mỗi lần cập nhật làm theo mục **Cập nhật trang web hiện tại** ở trên. Dữ liệu trong trình duyệt của người dùng không bị mất.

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
