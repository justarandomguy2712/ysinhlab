# Đưa ARMOTION lên Vercel

Website chỉ gồm các tệp tĩnh. Không cần cơ sở dữ liệu, không cần biến môi trường.

## Các bước

1. Tạo tài khoản tại https://vercel.com/signup.
2. Mở PowerShell tại thư mục dự án (nơi có `vercel.json`) và đăng nhập:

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
