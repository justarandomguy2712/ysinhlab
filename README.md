# ARMOTION – Đánh giá và phục hồi vận động tay

> Muốn biết cách dùng trang web? Xem [Hướng dẫn sử dụng](QUY-TRINH.md).

ARMOTION, viết tắt của Arm Movement Assessment & Rehabilitation, là hệ thống hỗ trợ đánh giá và phục hồi chức năng vận động tay. Trang web đọc chuyển động trái – phải của một tay cầm trượt làm từ chuột USB, nhờ chế độ giữ chuột Pointer Lock của trình duyệt. Webcam nhận diện tư thế đầu và vai bằng MediaPipe Pose, chạy ngay trong trình duyệt.

- **Bệnh nhân** đi qua 8 bước: kiểm tra chuột, kiểm tra tư thế, hiệu chỉnh tâm, hiệu chỉnh phạm vi trái – phải, đánh giá, trò chơi, xem kết quả, rồi bác sĩ xem báo cáo.
- **Bác sĩ** xem thẻ chỉ số, phân tích tư thế, so sánh các buổi, đặt kế hoạch tập và ngưỡng tư thế, xuất CSV hoặc PDF.

> Đây là **dự án học tập thuộc lĩnh vực Kỹ thuật Y sinh**, không phải sản phẩm y tế chính thức. Hệ thống **không tự động chẩn đoán**. Các ngưỡng vận động và tư thế là ngưỡng kỹ thuật để thử nghiệm, chưa được kiểm chứng lâm sàng.

## Thư mục dự án

Trên máy chính, dự án nằm trong thư mục:

```
C:\Users\manhh\OneDrive\Documents\ARMOTION
```

Thư mục này thuộc Documents nên được OneDrive tự sao lưu. Mã nguồn còn được lưu trên GitHub tại https://github.com/justarandomguy2712/ysinhlab. Trang web đang chạy tại https://labysinh.vercel.app.

Một số tệp chỉ có trong thư mục trên máy, không có trên GitHub. Đó là `du-lieu-cu.json`, thư mục `data` chứa dữ liệu cũ và thư mục ẩn `.vercel` giữ kết nối với Vercel. Khi chép dự án sang chỗ khác, hãy chép nguyên cả thư mục để không mất các tệp này.

## Chạy trên máy

Cần cài [Node.js](https://nodejs.org) từ phiên bản 18 trở lên. Không cần chạy `npm install` vì dự án không dùng thư viện cài thêm.

1. Nhấp đúp vào `start.bat`, hoặc chạy `npm start` trong thư mục dự án.
2. Mở http://localhost:5178 bằng **Chrome hoặc Edge** trên máy tính.

Nếu không có tay cầm thật, chọn **Mô phỏng bằng bàn phím** ở trang Thiết bị và dùng phím mũi tên trái, phải thay cho tay cầm. Kết quả khi đó luôn được gắn nhãn **Mô phỏng**.

Chạy kiểm thử tự động bằng lệnh `npm test`.

## Vào thử

Trang Đăng nhập có ba nút, bấm là vào luôn, không cần mật khẩu:

- **Bác sĩ Demo**
- **Bệnh nhân Demo A**: đã có sẵn 8 buổi tập mô phỏng, kèm dữ liệu tư thế mô phỏng.
- **Bệnh nhân Demo B**: chưa có buổi tập nào.

Các hồ sơ demo đều là hư cấu.

## Kiểm tra tư thế bằng webcam

1. **Camera:** trang web xin phép trước khi bật. Người dùng chọn có lưu chỉ số tư thế hay không. Hình ảnh chỉ được xử lý trên máy, không quay phim, không chụp ảnh và không gửi đi đâu.
2. **Tư thế tham chiếu:** bệnh nhân ngồi thoải mái. Khi tư thế đã ổn định, người hướng dẫn bấm **Ghi tư thế tham chiếu**. Mỗi bệnh nhân có tham chiếu riêng, không dùng chung một tỷ lệ cơ thể cho mọi người.
3. **Kiểm tra:** bảng 7 tiêu chí được cập nhật liên tục.
   - Các tiêu chí gồm camera, khuôn mặt, hai vai, vị trí đầu, độ nghiêng đầu, độ cân bằng vai và giữ ổn định.
   - Khi mọi tiêu chí đạt liên tục trong khoảng thời gian quy định, mặc định là 3 giây, dấu tích xanh hiện ra và nút **Xác nhận và tiếp tục** được bật.

Các chỉ số được dùng:

| Chỉ số | Cách tính |
|---|---|
| Độ cân bằng vai | Góc của đường nối hai vai so với phương ngang, tính bằng hàm `atan2` từ chênh lệch tọa độ dọc và tọa độ ngang giữa vai phải và vai trái. Góc được đưa về giá trị nhỏ nhất rồi so với tư thế tham chiếu |
| Độ nghiêng đầu | Tính giống như trên nhưng cho đường nối hai mắt. Nếu không thấy mắt thì dùng đường nối hai tai |
| Vị trí đầu | Khoảng lệch ngang giữa điểm giữa hai mắt và điểm giữa hai vai, chia cho bề ngang hai vai, tính theo phần trăm |
| Ổn định | Các tiêu chí phải đạt liên tục trong một khoảng thời gian, bác sĩ có thể chỉnh khoảng này |

Mọi số đo đều là tỷ lệ trên ảnh 2D. Trang web không đổi điểm ảnh webcam ra cm và không coi góc trên ảnh là góc khớp cổ thật. Khi mất nhận diện, hệ thống không bao giờ báo đạt.

**Khi không có camera hoặc bệnh nhân không đồng ý:** người hướng dẫn xác nhận tư thế thủ công và ghi rõ lý do. Báo cáo cũng ghi rõ tư thế được xác nhận bằng cách nào.

**Trong lúc tập:**
- **Cột camera:** nếu bác sĩ bật theo dõi, webcam hiện ở cột bên phải, không che mục tiêu. Phím **C** dùng để thu nhỏ hoặc ẩn cột này.
- **Lệch tư thế:** lệch trong thời gian ngắn thì bài tập vẫn chạy tiếp. Nếu lệch liên tục quá thời gian cài đặt, trang web nhắc nhẹ và có thể tạm dừng bài nếu bác sĩ bật chức năng này.
- **Tỷ lệ đạt:** chỉ tính trên khoảng thời gian camera có dữ liệu hợp lệ. Thời gian mất nhận diện được hiện riêng.
- **Máy yếu:** bác sĩ hoặc bệnh nhân có thể tắt theo dõi trong lúc tập, khi đó chỉ kiểm tra tư thế một lần trước khi tập.

## Hiệu chỉnh chuột

- **Trước mỗi buổi:** đưa tay cầm về giữa và giữ yên 3 giây để đo độ ổn định và vùng chết. Con trỏ ảo được đặt về giữa và lấy làm mốc 0. Sau đó ghi giới hạn bên trái, bên phải rồi trở về giữa để kiểm tra sai lệch.
- **Mốc 0 khi đang tập:** không bao giờ tự đặt lại. Nếu mất Pointer Lock, tạm dừng hoặc trình duyệt bị khựng thì bài tập dừng lại và phải lấy lại mốc.
- **Đơn vị cm và cm/s:** chỉ hiển thị sau khi đã hiệu chuẩn bằng thước, gồm 6 lượt đo với sai số lặp lại không quá 5%. Nếu chưa hiệu chuẩn, kết quả được tính bằng count.
- **Dữ liệu chuyển động:** lưu cả vị trí thô lẫn vị trí sau khi bỏ vùng chết. Các chỉ số được tính từ tín hiệu đã qua bộ lọc thông thấp.

## Lưu ý về dữ liệu

Dữ liệu được lưu trong LocalStorage của trình duyệt, không có máy chủ.

- **Cùng một máy, cùng một trình duyệt:** bác sĩ chỉ thấy kết quả trên đúng trình duyệt mà bệnh nhân đã tập. Muốn chuyển máy thì dùng tệp sao lưu ở **Bác sĩ → Dữ liệu**.
- **Có thể mất dữ liệu:** xóa dữ liệu duyệt web là mất hết, vì vậy nên sao lưu sau mỗi ngày đo.
- **Không bảo mật:** người dùng chung máy có thể đọc được dữ liệu. Nên dùng mã thay cho tên thật của bệnh nhân. Không đưa tệp sao lưu có dữ liệu bệnh nhân lên GitHub, tệp `.gitignore` đã loại sẵn các tệp này.
- **Dung lượng:** khoảng 5 MB, đủ cho hơn 100 buổi tập.

## Chức năng của từng thư mục và tệp

### Thư mục gốc

| Tệp | Chức năng |
|---|---|
| `README.md` | Tài liệu kỹ thuật này |
| `QUY-TRINH.md` | Hướng dẫn sử dụng viết bằng lời thường, kèm giải thích các con số trong kết quả |
| `DEPLOY.md` | Hướng dẫn đưa trang web lên Vercel |
| `package.json` | Thông tin dự án và hai lệnh `npm start` để chạy, `npm test` để kiểm thử |
| `server.js` | Máy chủ nhỏ để mở trang web trên máy tại địa chỉ localhost:5178. Dùng chung các header bảo mật với Vercel để lỗi trên Vercel cũng thấy được khi chạy trên máy |
| `start.bat` | Nhấp đúp để chạy trên Windows: kiểm tra đã cài Node.js chưa, mở trình duyệt rồi khởi động `server.js` |
| `vercel.json` | Cấu hình Vercel: lấy thư mục `public` làm trang web và đặt các header bảo mật, trong đó có quyền dùng camera |
| `.gitignore` | Danh sách tệp không đưa lên GitHub, như dữ liệu bệnh nhân, tệp sao lưu và tệp cấu hình riêng |
| `.vercelignore` | Danh sách tệp không đưa lên Vercel, như tài liệu, kiểm thử và các tệp chỉ dùng trên máy |

### Thư mục `public` – toàn bộ trang web

| Tệp | Chức năng |
|---|---|
| `index.html` | Trang duy nhất của website. Nạp giao diện và mã JavaScript, mọi trang con đều được vẽ vào đây |
| `css/app.css` | Toàn bộ giao diện: màu xanh, menu ngang trên cùng, thẻ chỉ số, màn hình tập, khung camera, thanh 8 bước và kiểu in báo cáo |
| `vendor/mediapipe/vision_bundle.mjs` | Thư viện MediaPipe Tasks Vision bản 1.4.0, dùng để nhận diện cơ thể từ webcam |
| `vendor/mediapipe/wasm/` | Phần lõi của MediaPipe được biên dịch sẵn để chạy nhanh trong trình duyệt |
| `vendor/mediapipe/pose_landmarker_lite.task` | Mô hình nhận diện tư thế bản nhẹ, nặng khoảng 5,5 MB |
| `vendor/mediapipe/LICENSE` | Giấy phép Apache 2.0 của MediaPipe |

### Thư mục `public/js` – phần xử lý

| Tệp | Chức năng |
|---|---|
| `app.js` | Điểm khởi đầu của trang web: điều hướng giữa các trang, vẽ khung trang và menu, trang giới thiệu và trang đăng nhập |
| `state.js` | Ghi nhớ người đang đăng nhập, buổi tập đang mở và lần kiểm tra tư thế của buổi đó, kể cả khi tải lại trang |
| `store.js` | Kho dữ liệu: lưu tài khoản, hồ sơ bệnh nhân, buổi tập, nhận xét vào LocalStorage. Xuất CSV, tạo và khôi phục tệp sao lưu |
| `seed.js` | Tạo tài khoản demo và 8 buổi tập mô phỏng cho Bệnh nhân Demo A |
| `ui.js` | Các thành phần giao diện dùng chung: tạo HTML an toàn, thông báo nhỏ, hộp thoại, thanh 8 bước, thanh trượt minh họa và màn hình tập toàn trang |
| `motion.js` | Đọc tay cầm: nhận chuyển động của chuột qua Pointer Lock và cộng dồn thành vị trí. Có thêm tay cầm mô phỏng bằng bàn phím |
| `device.js` | Trang Thiết bị: kiểm tra tín hiệu tay cầm, hiệu chuẩn bằng thước để đổi ra cm, hiệu chỉnh tâm và phạm vi trái – phải trước mỗi buổi |
| `posture.js` | Bật webcam, tải MediaPipe khi cần, vẽ các điểm nhận diện lên hình và hiển thị màn hình kiểm tra tư thế |
| `posture-math.js` | Phần tính toán tư thế: góc vai, góc đầu, độ lệch đầu, độ ổn định, nhật ký tư thế trong lúc tập và ngưỡng mặc định |
| `activities.js` | Ba bài đánh giá Phạm vi, Tốc độ, Kiểm soát và trò chơi Thu hoạch trái cây: luật chơi và cách vẽ từng bài |
| `runner.js` | Khung chạy chung cho mọi bài: đếm giờ, đọc tay cầm, tạm dừng, theo dõi tư thế trong lúc tập, rồi tính và lưu kết quả |
| `signal.js` | Xử lý tín hiệu chuyển động: lọc nhiễu, bỏ vùng chết, tính vận tốc, độ mượt SPARC và phân tích từng lần với tới |
| `metrics.js` | Tính các chỉ số của từng bài từ tín hiệu, đặt tên và đơn vị hiển thị cho từng chỉ số |
| `charts.js` | Vẽ biểu đồ đường, biểu đồ chuyển động và biểu đồ tư thế bằng SVG |
| `patient.js` | Các trang của bệnh nhân: trang chủ, đồng ý thu thập dữ liệu, tư thế, đánh giá, trò chơi, kết thúc buổi, lịch sử và thông tin cá nhân |
| `doctor.js` | Các trang của bác sĩ: tổng quan, danh sách và hồ sơ bệnh nhân, phân tích tư thế, so sánh buổi, kế hoạch tập, dữ liệu, tài khoản. Có cả báo cáo buổi tập dùng chung cho hai vai trò |

### Thư mục `test` – kiểm thử tự động

| Tệp | Kiểm tra điều gì |
|---|---|
| `core.test.mjs` | Phần xử lý tín hiệu và chỉ số vận động: vùng chết, độ ổn định, bộ lọc, độ mượt và cách tính phạm vi vận động |
| `posture.test.mjs` | Phần tính tư thế: góc vai, góc đầu, độ lệch, không báo đạt khi mất nhận diện, so với tham chiếu riêng và nhật ký tư thế |
| `store.test.mjs` | Kho dữ liệu: tài khoản, phân quyền, buổi tập, xuất CSV, sao lưu, xử lý khi bộ nhớ đầy và lưu dữ liệu tư thế |

## Về công nghệ

Dự án chỉ dùng HTML, CSS và JavaScript thuần, không dùng React, TypeScript, Tailwind hay Recharts. Nhờ vậy người dùng không phải cài môi trường lập trình và dự án không phải xây lại từ đầu. Biểu đồ được vẽ bằng SVG, trò chơi được vẽ bằng HTML5 Canvas, dữ liệu lưu bằng LocalStorage.

## Đưa lên mạng

Muốn cập nhật trang web sau khi sửa, mở PowerShell rồi chạy:

```powershell
cd "C:\Users\manhh\OneDrive\Documents\ARMOTION"
```

```powershell
npx --yes vercel@latest deploy --prod --yes
```

Hướng dẫn đầy đủ, gồm cả cách đưa lên lần đầu và cách kiểm tra webcam, có trong [DEPLOY.md](DEPLOY.md).
