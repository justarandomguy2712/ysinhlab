# Đưa ARMOTION lên mạng

Tài liệu này hướng dẫn cách đưa bản sửa mới lên trang web https://labysinh.vercel.app.

Có hai nơi cần nhớ:

| Nơi | Dùng để làm gì | Ví như |
|---|---|---|
| **GitHub** | Cất mã nguồn, ghi lại lịch sử từng lần sửa | Tủ cất bản thảo |
| **Vercel** | Đưa trang web ra mạng cho mọi người mở | Nhà in |

Lưu lên GitHub **không** tự cập nhật trang web. Muốn mọi người thấy bản mới thì phải đưa lên Vercel nữa.

## Thông tin dự án

| Mục | Giá trị |
|---|---|
| Thư mục trên máy | `C:\Users\manhh\OneDrive\Documents\ARMOTION` |
| Kho GitHub | https://github.com/justarandomguy2712/ysinhlab |
| Tên dự án trên Vercel | `scratch-2026-12-16-50b662` |
| Địa chỉ trang web | https://labysinh.vercel.app |

Trang web chỉ gồm các tệp tĩnh trong thư mục `public`. Không cần cơ sở dữ liệu, không cần biến môi trường.

## 1. Cập nhật trang web sau mỗi lần sửa

Mở PowerShell rồi làm lần lượt các bước dưới đây. Mỗi khung là một lệnh, chạy xong lệnh này mới chạy lệnh sau.

**Bước 1. Vào thư mục dự án**

```powershell
cd "C:\Users\manhh\OneDrive\Documents\ARMOTION"
```

**Bước 2. Chạy kiểm thử tự động**

```powershell
npm test
```

Cuối kết quả phải có dòng `fail 0`. Nếu có lỗi thì dừng lại, sửa xong mới đưa lên.

Khi sửa màn hình bài tập, trò chơi, webcam hoặc menu thì chạy thêm phần kiểm thử trong trình duyệt, mất khoảng một phút:

```powershell
npm run test:e2e
```

Dòng cuối phải ghi `0 FAIL`. Máy mới cần cài công cụ kiểm thử một lần trước khi chạy:

```powershell
npm install --prefix test/e2e
```

**Bước 3. Lưu lên GitHub**

```powershell
git add -A
```

```powershell
git commit -m "Ghi ngắn gọn đã sửa gì"
```

```powershell
git push
```

**Bước 4. Đưa lên Vercel**

```powershell
npx --yes vercel@latest deploy --prod --yes
```

Lệnh chạy khoảng nửa phút. Thấy dòng **Aliased** kèm `https://labysinh.vercel.app` là xong.

**Bước 5. Xem bản mới**

Mở https://labysinh.vercel.app rồi nhấn **Ctrl + F5** để trình duyệt tải lại bản mới, không dùng bản cũ còn lưu tạm.

Nếu chỉ sửa tài liệu như README, QUY-TRINH hay DEPLOY thì chỉ cần bước 3. Các tệp này không nằm trên trang web nên không cần bước 4.

## 2. Kiểm tra sau khi đưa lên

| Kiểm tra | Cách làm | Kết quả đúng |
|---|---|---|
| Trang web mở được | Mở https://labysinh.vercel.app | Hiện trang giới thiệu ARMOTION |
| Mô hình nhận diện có trên mạng | Mở https://labysinh.vercel.app/vendor/mediapipe/pose_landmarker_lite.task | Trình duyệt tải về một tệp khoảng 5,5 MB. Báo lỗi 404 là thiếu thư mục `public/vendor` |
| Webcam | Đăng nhập **Bệnh nhân Demo A**, vào **Tư thế**, bấm **Bật camera** | Sau vài giây, các điểm nhận diện hiện trên hình |
| Tay cầm | Vào **Thiết bị**, bấm **Kiểm tra thiết bị** | Màn hình nhận được chuyển động khi đẩy tay cầm |

Webcam chỉ chạy được trên địa chỉ **https** hoặc **localhost**. Vercel đã có sẵn https nên không cần cài thêm. Nếu trình duyệt hỏi quyền dùng camera, chọn **Cho phép**.

## 3. Khi chép dự án sang máy khác

Thư mục ẩn `.vercel` bên trong dự án giữ kết nối với Vercel. Khi chép dự án sang máy khác hoặc thư mục khác, hãy chép nguyên cả thư mục, kể cả thư mục ẩn này.

Nếu lỡ mất thư mục `.vercel`, chạy lệnh sau trong thư mục dự án rồi chọn lại dự án `scratch-2026-12-16-50b662`:

```powershell
npx --yes vercel@latest link
```

Máy mới cũng cần đăng nhập Vercel một lần:

```powershell
npx --yes vercel@latest login
```

## 4. Đưa lên lần đầu với tài khoản Vercel mới

Phần này chỉ cần khi làm lại từ đầu, không dùng dự án Vercel hiện có.

1. Tạo tài khoản tại https://vercel.com/signup.
2. Mở PowerShell trong thư mục dự án, tức là thư mục có tệp `vercel.json`.
3. Đăng nhập:

   ```powershell
   npx --yes vercel@latest login
   ```

4. Đưa lên mạng:

   ```powershell
   npx --yes vercel@latest deploy --prod
   ```

   Khi được hỏi, đặt tên dự án là `armotion`, thư mục mã để `./`. Nếu được hỏi có đổi cài đặt hay kết nối Git không, chọn **No**.

5. Vào trang dự án trên vercel.com, mục **Domains**, để xem địa chỉ trang web.

Lần đầu sẽ lâu hơn một chút vì phải tải lên khoảng 21 MB thư viện và mô hình nhận diện. Các lần sau làm theo phần 1.

## 5. Dữ liệu sau khi cập nhật

Dữ liệu bệnh nhân không nằm trên Vercel mà nằm trong trình duyệt của từng máy. Vì vậy:

- Cập nhật trang web **không làm mất** dữ liệu đã lưu trong trình duyệt.
- Bệnh nhân và bác sĩ phải dùng cùng một máy, cùng một trình duyệt thì bác sĩ mới thấy kết quả.
- Bản chạy ở `localhost` và bản trên `labysinh.vercel.app` là hai kho dữ liệu riêng, không thấy nhau.
- **Khôi phục sẽ thay thế toàn bộ dữ liệu ARMOTION tại địa chỉ web đích trong trình duyệt đang dùng.** Nếu nơi nhận đã có dữ liệu cần giữ, hãy sao lưu riêng trước khi khôi phục.
- Để chuyển dữ liệu sang máy khác hoặc từ `localhost` sang bản trên mạng, đăng nhập bằng tài khoản bác sĩ ở nơi gửi, vào **Dữ liệu** và bấm **Tải tệp sao lưu**. Ở nơi nhận, vào **Dữ liệu** → **Khôi phục hoặc chuyển máy**, chọn tệp từ nơi gửi, kiểm tra tên tệp rồi bấm **Thay thế**. Sau đó đăng nhập lại.
- Kết quả đo bằng thước cũng lưu theo trình duyệt. Sang máy mới thì khôi phục từ tệp sao lưu hoặc đo lại bằng thước.

## 6. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| PowerShell báo không chạy được `npx` vì bị chặn script | Thay `npx` bằng `npx.cmd` trong lệnh |
| Vercel báo chưa đăng nhập | Chạy `npx --yes vercel@latest login` rồi làm lại bước 4 |
| `git push` bị từ chối | Chạy `git pull` trước, rồi `git push` lại |
| Trang bắt đăng nhập Vercel | Bạn đang mở địa chỉ riêng của một lần đưa lên. Dùng https://labysinh.vercel.app |
| Đã đưa lên mà vẫn thấy bản cũ | Nhấn Ctrl + F5 để tải lại hẳn |
| “Cửa sổ này không cho phép giữ chuột” | Mở trang bằng cửa sổ Chrome hoặc Edge bình thường, không mở trong khung nhúng |
| Không thấy dữ liệu cũ | Kiểm tra lại máy, trình duyệt và địa chỉ web. Nếu cần khôi phục, xem phần 5 để tránh mất dữ liệu hiện có |
| “Bộ nhớ trình duyệt đã đầy” | Tải tệp sao lưu, rồi xóa bớt hồ sơ cũ |
| “Không tải được mô hình nhận diện tư thế” | Làm dòng thứ hai của bảng ở phần 2, rồi tải lại trang |
| “Trình duyệt chưa cho phép dùng camera” | Bấm biểu tượng camera trên thanh địa chỉ để cho phép, hoặc chọn xác nhận tư thế thủ công |
