# ARMOTION đổi count sang cm như thế nào?

**Muốn biết tay cầm đi được bao nhiêu cm, hãy lấy số count chia cho số count ứng với 1 cm.**

Count là đơn vị mà trình duyệt ghi nhận khi bạn di chuyển chuột. Hai con chuột đi cùng một đoạn trên bàn có thể cho số count khác nhau. Vì vậy, ARMOTION dùng thước thật để tìm hệ số quy đổi của từng thiết bị.

## 1. Tìm số count ứng với 1 cm

Giả sử bạn đánh dấu hai vạch A và B cách nhau **10 cm** trên bàn. Bạn di chuyển tay cầm từ A đến B, rồi từ B về A. Mỗi chiều tính là một lượt.

| Lượt | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|
| Số count của từng lượt | 401 | 398 | 402 | 399 | 400 | 400 |

Sáu lượt có tổng cộng 2.400 count. Trung bình mỗi lượt đi 10 cm, máy ghi nhận 2.400 ÷ 6 = 400 count.

**Hệ số K = số count trung bình mỗi lượt ÷ khoảng cách giữa hai vạch**

Trong ví dụ này, K = 400 ÷ 10 = **40 count/cm**. Đây là số minh họa. Khi đo thật, hãy dùng hệ số mà ARMOTION tính cho tay cầm của bạn.

## 2. Đổi sang cm và cm/s

| Muốn biết gì? | Công thức | Ví dụ với K = 40 count/cm |
|---|---|---|
| Đi thẳng một chiều được bao xa? | Số count theo chiều đi ÷ K | 800 ÷ 40 = **20 cm** |
| Tốc độ trung bình là bao nhiêu? | Tổng quãng đường ÷ thời gian | 20 cm ÷ 4 giây = **5 cm/s** |

Nếu bạn đi 10 cm rồi quay lại đúng chỗ cũ, vị trí cuối cách điểm đầu **0 cm**, nhưng tổng quãng đường là **20 cm**. Vì thế, số count trên màn hình kiểm tra có thể về gần 0 dù tay đã di chuyển.

## 3. Khi tay di chuyển cả ngang lẫn dọc

Với Ziczac, WAITER SIMULATOR và Đường tròn, ARMOTION đổi từng trục sang cm trước. **Kx** là số count trên mỗi cm theo chiều ngang, **Ky** là số count trên mỗi cm theo chiều dọc.

Ví dụ, trong một lần nhận tín hiệu, tay cầm đi chéo với Kx = 40 và Ky = 60.

| Thành phần | Cách tính | Kết quả |
|---|---|---:|
| Ngang | 120 count ÷ 40 count/cm | 3 cm |
| Dọc | 240 count ÷ 60 count/cm | 4 cm |
| Đoạn chéo | √(3² + 4²) | **5 cm** |

Nếu bạn đi ngang 3 cm **rồi mới** đi dọc 4 cm, quãng đường là **7 cm**. Hai cách đi có cùng điểm đầu và điểm cuối. Để tính đúng cả đường cong và đường gấp khúc, ARMOTION cộng độ dài từng đoạn nhỏ khi nhận tín hiệu chuột.

## 4. Cách đo và kiểm tra trên ARMOTION

1. Vào **Thiết bị**, chọn **Kiểm tra thiết bị** và làm theo hướng dẫn với tay cầm thật.
2. Trong **Thước đo cm**, nhập khoảng cách thật giữa hai vạch. Dùng cùng một điểm trên tay cầm để căn với từng vạch.
3. Chọn **Hiệu chuẩn trục X** rồi bấm **Bắt đầu**. Đặt tay cầm đúng vạch A và nhấn **Space** một lần để lấy mốc.
4. Di chuyển đến đúng vạch B, dừng lại rồi nhấn **Space**. ARMOTION tự đếm và chốt lượt thứ nhất. Bạn chỉ xác nhận vị trí, không nhập số count.
5. Đi từ B về A và nhấn **Space** tại A. Tiếp tục như vậy cho đủ 6 lượt. Nếu không tạm dừng, bạn nhấn tổng cộng 7 lần theo thứ tự **A → B → A → B → A → B → A**. Nếu tạm dừng giữa lượt, hãy đặt lại tay cầm ở vạch xuất phát của lượt đó và nhấn **Space** theo hướng dẫn.
6. Khi 6 lượt đạt yêu cầu, web **tự lưu**. Với tay cầm hai chiều, chọn **Hiệu chuẩn trục Y** và lặp lại với A gần người, B xa người.
7. Chọn **Đo thử và kiểm tra độ chính xác**. Thử một khoảng cách khác, chẳng hạn 15 cm. Nếu web báo 14,7 cm thì kết quả lệch 0,3 cm, tương đương 2%.

ARMOTION cho lưu khi độ biến thiên giữa các lượt đo, gọi là CV, không quá 5%. Sáu lượt có thể rất đều nhưng vẫn cùng lệch nếu bạn nhập sai khoảng cách giữa hai vạch. Bước đo thử giúp phát hiện điều này.

Hệ số đã lưu dùng chung cho các bệnh nhân trên cùng trang web và hồ sơ trình duyệt. Khi thay chuột hoặc đổi độ nhạy DPI, hãy đo lại. Nếu hiệu chuẩn lại X, bạn cần đo lại cả Y cho bài hai chiều. Khi thiếu hệ số hợp lệ, ARMOTION yêu cầu đo bằng thước trước khi tập. Khoảng cách và tốc độ của bệnh nhân hiển thị bằng cm và cm/s.

## 5. Nếu đã biết DPI của chuột thì sao?

DPI cho biết số count danh định trên một inch. Một inch bằng 2,54 cm. Nếu trình duyệt nhận đúng số count thô tương ứng với DPI đó, bạn có thể ước tính theo công thức sau.

**Khoảng cách theo cm = số count × 2,54 ÷ DPI**

Ví dụ, với chuột 800 DPI, đi thẳng 800 count tương ứng khoảng 2,54 cm. ARMOTION dùng kết quả đo bằng thước để quy đổi vì tín hiệu thực tế có thể khác thông số ghi trên chuột.
