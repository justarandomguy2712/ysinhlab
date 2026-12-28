# Hướng dẫn sử dụng ARMOTION

## ARMOTION là gì?

ARMOTION là một trang web giúp người đang tập phục hồi tay luyện tập mỗi ngày, đồng thời giúp bác sĩ theo dõi người bệnh tiến bộ đến đâu.

Người tập cầm một tay cầm làm từ chuột máy tính rồi di chuyển theo hướng dẫn trên màn hình. Trang web ghi lại tay đi được bao xa, nhanh hay chậm, có chính xác không và quay được bao nhiêu độ. Nếu có webcam, trang web còn kiểm tra người tập có ngồi thẳng không. Sau mỗi buổi, bác sĩ xem lại kết quả qua biểu đồ và báo cáo.

ARMOTION chỉ giúp theo dõi việc tập luyện. Nó không chẩn đoán bệnh và không thay được lời khuyên của bác sĩ.

**Nên đọc phần nào?**

| Bạn là ai | Nên đọc |
|---|---|
| Người chuẩn bị máy lần đầu | Phần 1 và phần 2 |
| Người tập và người hướng dẫn | Phần 3, phần 4 và phần 5 |
| Bác sĩ | Phần 6 và phần 7 |
| Gặp lỗi | Phần 9 |

## 1. Cần chuẩn bị những gì?

- Một máy tính có Chrome hoặc Edge. Điện thoại thì không dùng được.
- Tay cầm ARMOTION cắm vào cổng USB. Nếu chỉ muốn xem thử thì dùng phím mũi tên trên bàn phím cũng được.
- Webcam. Có thì tốt, không có thì người hướng dẫn tự nhìn và xác nhận tư thế.
- Một cây thước và vài miếng băng dính để đánh dấu vạch.
- Mạng Internet để mở trang web: https://labysinh.vercel.app

Muốn xem thử mà không cần tài khoản, ở trang Đăng nhập bấm **Bệnh nhân Demo A** hoặc **Bác sĩ Demo**.

## 2. Chuẩn bị tay cầm lần đầu

Phần này chỉ làm một lần cho mỗi tay cầm. Làm lại khi thay chuột khác, khi chỉnh độ nhạy DPI của chuột, hoặc khi đổi mức phóng to của trình duyệt. Tất cả nằm ở mục **Thiết bị** trên thanh menu.

### Bước A: Kiểm tra tay cầm

Bấm **Kiểm tra thiết bị** rồi làm theo chữ trên màn hình:

1. Đẩy tay cầm sang phải.
2. Đẩy sang trái.
3. Đẩy lên trên, tức là ra xa người.
4. Kéo xuống dưới, về phía người.

Nếu tay cầm đi tự do trên bàn, hãy làm đủ bốn hướng và **không nhấn N**. Xem tín hiệu **Dọc Y** khi đẩy lên và kéo xuống. Khi thấy báo đi được hai chiều, nhấn **Space** để lưu. Nếu Y đứng yên suốt cả hai bước, kiểm tra cảm biến và thử lại trên mặt bàn khác.

Nếu tay cầm chỉ trượt được trái – phải, đến bước 3 thì nhấn phím **N**. Trang web sẽ ghi nhận đây là tay cầm một chiều.

| Loại tay cầm | Dùng được bài nào |
|---|---|
| Một chiều, chỉ trái – phải | Các bài trái – phải và trò chơi Thu hoạch trái cây |
| Hai chiều, đi được mọi hướng | Tất cả các bài, kể cả đường tròn và ziczac |

### Bước B. Bắt buộc hiệu chuẩn thước để quy đổi sang cm

Khi bắt đầu buổi mới, hãy xem trang **Thiết bị**. Nếu web báo đang dùng kết quả đã lưu, bạn có thể tiếp tục ngay với cùng thiết bị và DPI. Nếu chưa có thước hợp lệ, nút tiếp tục sẽ bị vô hiệu hóa cho đến khi đo đủ các trục.

Tay cầm một chiều chỉ cần đo X để tập ngang. Muốn hoàn thành cả ba trò và xuất PDF, bạn cần tay cầm đi được hai chiều và hiệu chuẩn cả X lẫn Y. Chế độ mô phỏng bằng bàn phím chỉ dùng để tập thử.

Chuột không biết tay đã đi bao nhiêu cm. Nó chỉ báo về những bước rất nhỏ gọi là **count**. Bước này giúp trang web biết bao nhiêu count thì bằng 1 cm.

**Trục X, theo chiều ngang:**

1. Dán hai vạch A và B trên mặt trượt, cách nhau đúng một khoảng đo bằng thước, ví dụ 10 cm.
2. Nhập khoảng cách đó vào ô **Khoảng cách hai vạch**, bấm **Hiệu chuẩn trục X**.
3. Bấm **Bắt đầu**, đặt tay cầm tại A rồi nhấn **Space** để lấy mốc. Đến B, dừng và nhấn **Space** để chốt lượt đầu. Quay về A rồi nhấn **Space** để chốt lượt tiếp theo.
4. Đi đủ 6 lượt theo thứ tự **A → B → A → B → A → B → A**. Nếu độ biến thiên không quá 5%, hệ thống tự lưu kết quả. Nếu chưa đạt, căn lại hai vạch rồi làm lại.

**Trục Y, theo chiều dọc:** chỉ cần khi tay cầm đi được hai chiều. Dán một vạch gần người, một vạch xa người, rồi bấm **Hiệu chuẩn trục Y** và làm giống như trên. Phải làm trục X trước, vì làm lại trục X sẽ xóa kết quả trục Y cũ.

Bước này bắt buộc khi dùng tay cầm thật lần đầu. Kết quả dùng chung cho mọi bệnh nhân trên cùng trang web và hồ sơ trình duyệt. Lần sau bạn chỉ cần hiệu chỉnh phạm vi riêng của người tập nếu thiết bị vẫn giữ nguyên. Khi thay chuột hoặc đổi DPI, hãy đo lại bằng thước.

### Bước C: Kiểm tra độ chính xác

Con số 5% ở bước B chỉ cho biết các lượt đo có đều nhau không. Muốn biết trang web đo có khớp với thước thật không:

1. Bấm **Đo thử và kiểm tra độ chính xác**.
2. Nhập một khoảng cách khác đã đo bằng thước, ví dụ 7 cm, và chọn hướng ngang, dọc hoặc xiên.
3. Đặt tay cầm ở vạch đầu, nhấn **Space**. Đưa tới vạch cuối, nhấn **Space** lần nữa.

Trang web cho biết hai con số:

- **Sai số tuyệt đối:** số trang web đo được chênh với thước bao nhiêu cm.
- **Sai số tương đối:** phần chênh đó bằng bao nhiêu phần trăm khoảng cách thật.

Ví dụ thước là 7 cm, trang web đo được 7,14 cm. Sai số tuyệt đối là 0,14 cm, sai số tương đối là 2%.

Trong lúc đo, màn hình còn hiện khoảng cách ngang, khoảng cách dọc, tổng quãng đường, tốc độ hiện tại, tốc độ trung bình, tốc độ lớn nhất và thời gian.

### Lưu ý khi đo

- Dòng trạng thái trong lúc kiểm tra nên ghi **chuyển động thô, không gia tốc**. Nếu ghi **có gia tốc con trỏ của hệ điều hành** thì số đo không đúng với cm, trang web sẽ không cho lưu. Hãy dùng Chrome hoặc Edge bản mới.
- Trong lúc đo, đừng chạm vào chuột khác hay bàn di chuột của máy tính xách tay.

## 3. Một buổi tập diễn ra thế nào?

```mermaid
flowchart LR
    A[1. Thiết bị] --> B[2. Tư thế]
    B --> C[3. Tâm chuột]
    C --> D[4. Phạm vi trái – phải]
    D --> E[5. Chọn bài tập]
    E --> F[6. Trò chơi]
    F --> G[7. Kết quả]
    G --> H[8. Bác sĩ xem]
```

Mỗi buổi mất khoảng 10 đến 20 phút. Phía trên mỗi trang có thanh hiện 8 bước này. Bước nào xong có dấu tích xanh lá, bước đang làm được tô xanh dương.

**Bước 1: Thiết bị.** Chọn **Tay cầm ARMOTION qua USB**, hoặc **Mô phỏng bằng bàn phím** nếu chỉ đang thử. Nếu đã kiểm tra tay cầm ở phần 2 thì bấm tiếp tục.

**Bước 2: Tư thế.** Ngồi đối diện webcam sao cho thấy rõ mặt và hai vai, phòng đủ sáng.

1. Bấm **Bật camera** và cho phép trình duyệt dùng camera.
2. Người tập ngồi thoải mái, người hướng dẫn bấm **Ghi tư thế tham chiếu**. Đây là tư thế chuẩn của riêng người đó.
3. Người tập giữ yên đến khi hiện dấu tích xanh, rồi bấm **Xác nhận và tiếp tục**. Thời gian cần giữ là 3 giây nếu bác sĩ chưa đổi mức mặc định.

Không có webcam hoặc người tập không muốn bật thì người hướng dẫn chọn **xác nhận thủ công**. Webcam chỉ xử lý hình ngay trên máy, không quay phim, không chụp ảnh, không gửi hình đi đâu.

**Bước 3: Tâm chuột.** Chọn tay tập hôm nay, đưa tay cầm về giữa và giữ yên 3 giây. Điểm này được tính là số 0.

**Bước 4: Phạm vi trái – phải.** Đẩy tay cầm sang trái đến mức còn thoải mái, nhấn **Space**. Sang phải cũng vậy, rồi đưa về giữa. Đừng cố quá sức, các bài sau chỉ đặt mục tiêu trong khoảng này.

**Bước 5: Chọn bài tập.** Có ba dạng chuyển động, xem chi tiết ở phần 4. Làm dạng nào trước cũng được, không bắt buộc làm hết.

**Bước 6. Hoàn thành ba trò chơi** trong cùng một buổi, theo thứ tự bạn muốn.

- Thu hoạch trái cây
- Chinh phục vòng tròn
- WAITER SIMULATOR

Mỗi trò đều có sẵn hai mức **Dễ** và **Trung bình**. Chọn một mức phù hợp cho từng trò. Bạn không cần chơi cả hai mức. Các bài đánh giá, lượt dừng giữa chừng và việc chơi lại cùng một trò không thay thế trò còn thiếu.

Bạn có thể nghỉ bất cứ lúc nào. Màn hình cho biết đã xong bao nhiêu trò và còn thiếu trò nào. Nếu đổi tay hoặc chuyển thiết bị khiến web mở buổi mới, các lượt cũ vẫn nằm trong lịch sử buổi trước.

**Bước 7. Kết thúc buổi tập** khi màn hình hiện đủ 3/3 trò. Ghi cảm nhận nếu muốn rồi bấm **Lưu và xem kết quả**. Lúc đó bạn và bác sĩ đều có thể xuất PDF. Khi chưa đủ ba trò, bạn vẫn xem được dữ liệu đã lưu và tải CSV.

**Bước 8: Bác sĩ xem.** Người tập không cần làm gì thêm.

## 4. Ba dạng bài tập

Trước khi bắt đầu mỗi bài hay trò chơi, màn hình luôn yêu cầu: **đưa tay cầm về giữa, nhấn Space, giữ yên 3 giây**. Trang web kiểm tra tay cầm có bị rung không, đặt con trỏ về chính giữa, hiện dấu tích xanh, đếm ngược 3 giây rồi mới bắt đầu.

### Chọn thời gian và đo góc tay khi chơi

Mục **Trò chơi** hiển thị cả Thu hoạch trái cây, Chinh phục vòng tròn và WAITER SIMULATOR. Nếu chưa xác nhận trục Y, chọn **Kiểm tra X và Y**. Khi đã nhận đủ bốn hướng, bấm **Hiệu chỉnh đường tròn** và **Hiệu chỉnh ziczac** lần lượt. Đặt tâm, đo phạm vi thoải mái, đi thử và xác nhận từng dạng để hiện nút **Chơi**.

Bấm **Chơi** để mở bảng chuẩn bị. Kiểm tra tay tập, mức độ và thời lượng. Nếu đổi tay, hãy hiệu chỉnh lại cho tay mới. Với bài hai chiều, có thể giảm kích thước đường đi trong phạm vi đã xác nhận.

- Chọn 30 giây, 1, 2, 3, 5, 10 hoặc 15 phút. Chọn **Tùy chỉnh** để nhập số giây khác. Hết giờ, trò chơi tự hiện kết quả. Với vòng tròn và lau bàn, lượt chưa xong vẫn được ghi riêng là lượt dở.
- Chọn **Tự do đến khi kết thúc** nếu chưa muốn đặt thời gian. Khi muốn dừng, bấm **Tạm dừng** rồi **Kết thúc và lưu**. Nút lưu hiện khi đã có ít nhất một sự kiện trong bài, từ 1 giây chơi và hơn 10 mẫu.
- Với vòng tròn và lau bàn, có thể chọn **Theo số lượt**. Nếu chơi theo giờ hoặc tự do, xong một lượt sẽ sang lượt mới. Điểm và quãng đường tiếp tục cộng. Mức độ giữ nguyên.
- Nếu chưa đủ hệ số, vào **Thiết bị** để hiệu chuẩn trục X và thêm trục Y với tay cầm hai chiều.

**Đo góc trong trò chơi là tùy chọn.** Không cần mở bài đo góc riêng.

1. Ở bước tư thế, chọn camera chính diện để kiểm tra đầu và vai. Nếu chỉ có một camera, làm xong bước này rồi mới chuyển camera lên trên bàn.
2. Trong bảng chuẩn bị trò chơi, chọn **Đo góc tay từ trên xuống trong trò chơi**. Chọn đúng camera nhìn xuống. Khi đo tay, trang web tạm ngừng theo dõi đầu và vai.
3. Cố định camera phía trên, hướng gần vuông góc với mặt bàn. Nhìn khung xem trước để bảo đảm thấy cả hai vai, khuỷu, cổ tay, bàn tay và vùng di chuyển. Bật đủ đèn và dọn vật che tay. Webcam trên laptop đặt chính diện chưa cho góc nhìn này.
4. Đặt tay lên tay cầm ở giữa và giữ yên 3 giây. Nếu chỉ thấy vai bên tập, chỉ chọn mốc một vai khi người hướng dẫn xác nhận bắp tay đang hướng về trước. Chờ dấu tích xanh. Nếu chưa đạt, căn lại và bấm **Mở lại camera và đặt lại mốc**.
5. Chọn **Đồng ý lưu chỉ số tay cho bác sĩ** nếu muốn xem lại số đo. Nếu bỏ trống, góc chỉ hiện trong lúc chơi và ở bảng kết quả ngay sau đó. Trang web không lưu ảnh hoặc video.
6. Bấm **Bắt đầu** và đặt tâm chuột như thường lệ. Nhấn **C** để thu nhỏ, ẩn hoặc hiện hình. Khi ẩn hình, trang web vẫn đo góc. Nếu mất tín hiệu, số đo hiện **--**. Kiểm tra ánh sáng, dây cắm và vị trí camera. Có thể bỏ chọn đo góc trước khi chơi để chỉ dùng tay cầm.

### Dạng 1: Trái – phải

Dùng được với mọi tay cầm. Hiệu chỉnh đã làm sẵn ở bước 3 và bước 4.

Số lần lặp, số lượt và số vòng tròn trong bảng là các mức mặc định. Bác sĩ có thể thay đổi từng mức trong kế hoạch tập của mỗi người. Khi tập, hãy làm theo số lượng hiện trên màn hình.

| Bài | Cách làm | Để biết điều gì |
|---|---|---|
| Phạm vi vận động | Đưa tay sang trái, sang phải hết mức rồi về giữa, mỗi bên 3 lần | Tay đi được xa bao nhiêu |
| Tốc độ vận động | Chờ điểm B sáng xanh rồi đưa tay thật nhanh từ A sang B, làm 6 lượt | Tay di chuyển nhanh đến đâu |
| Kiểm soát vận động | Đưa con trỏ vào vòng tròn rồi giữ yên, có 10 vòng tròn | Tay có chính xác và vững không |
| Trò chơi Thu hoạch trái cây | Đưa giỏ đến hứng trái cây | Tập cho vui, vẫn ghi lại số đo |

### Dạng 2: Đường tròn

Cần tay cầm đi được hai chiều. Làm theo thứ tự từ trên xuống:

| Việc | Cách làm |
|---|---|
| **Hiệu chỉnh đường tròn** | Giữ yên ở tâm, đưa tay sang trái, phải, lên, xuống trong mức thoải mái. Sau đó vẽ một vòng theo chiều kim đồng hồ và một vòng ngược chiều. Trang web đề xuất bán kính, người hướng dẫn xem lại rồi bấm **Xác nhận và lưu** |
| **Chuyển động theo đường tròn** | Đưa con trỏ tới điểm **Bắt đầu** ở đỉnh vòng, rồi đi theo vòng xanh đúng chiều mũi tên cho đủ số vòng. Đoạn đã đi được tô đậm |
| **Đo góc quét bằng chuột** | Nhập góc mục tiêu, ví dụ 90°. Đặt tay cầm tại tâm quay đã đánh dấu trên bàn, nhấn Space. Đưa tới vị trí bắt đầu, nhấn Space. Quay tay quanh tâm hết mức thoải mái, nhấn Space |
| **Trò chơi Chinh phục vòng tròn** | Chọn mức độ và dạng chơi. Đưa con trỏ tới đỉnh vòng tròn, giữ một chút rồi đi theo hướng dẫn |

Có 8 cách chơi vòng tròn. Có thể quay thuận chiều kim đồng hồ, quay ngược, luân phiên hai chiều, đi nửa vòng rồi trở lại, đi theo cung góc, thay đổi bán kính, thu sao hoặc giữ tốc độ ổn định.

- Với cung góc, chọn 30°, 45°, 60°, 90°, 120° hoặc 180°. Đi theo cung xanh tới điểm vàng. Đây là góc của đường đi trên bàn.
- Khi đổi bán kính, từng lượt dùng lần lượt 100%, 75% và 50% bán kính đã chọn. Con số trong lòng vòng tròn cho biết bán kính của lượt hiện tại. Phóng to hình không làm thay đổi khoảng cách thật.
- Khi giữ tốc độ ổn định, người hướng dẫn nhập tốc độ thấp nhất và cao nhất phù hợp với người tập. Màn hình nhắc đi chậm hơn, nhanh hơn hoặc báo tốc độ phù hợp.

### Dạng 3: Ziczac

Cũng cần tay cầm đi được hai chiều.

| Việc | Cách làm |
|---|---|
| **Hiệu chỉnh ziczac** | Giữ yên ở tâm, đưa tay bốn hướng như trên, rồi thử đi một đường ziczac ngắn. Trang web đề xuất chiều rộng, chiều cao và số đỉnh, người hướng dẫn xem lại rồi bấm **Xác nhận và lưu** |
| **Chuyển động theo đường ziczac** | Đi lần lượt qua các điểm đánh số, từ **Bắt đầu** tới **Đích** |
| **Trò chơi WAITER SIMULATOR** | Chọn mức độ và dạng lau, rồi đưa khăn tới điểm bắt đầu |

Có 9 kiểu lau. Ba kiểu ziczac đi từ trái sang phải, từ phải sang trái hoặc từ trên xuống. Có thể lau theo hàng ngang, cột dọc, đường chéo, vùng mục tiêu, toàn mặt bàn hoặc lau liên tục.

- **Theo vùng mục tiêu** yêu cầu chà sạch từng vùng theo thứ tự.
- **Toàn mặt bàn** cho phép tự chọn đường đi sau khi đặt khăn ở điểm bắt đầu.
- **Lau liên tục** thay đổi vị trí vết bẩn giữa các bàn. Chọn thời gian hoặc chơi tự do.

**Cách lau theo đường ziczac.** Tay cầm đi đâu, chiếc khăn xanh đi đó. Không cần giữ nút chuột.

1. Lúc đầu khăn đang nhấc lên. Đưa khăn tới điểm **Bắt đầu**, giữ một chút để khăn đặt xuống bàn.
2. Lau theo đường nét đứt tới điểm số 1, đổi hướng, rồi lần lượt tới các điểm sau. Điểm cần tới có màu vàng, điểm đã qua có dấu tích xanh. Không bỏ qua được điểm nào.
3. Khăn đi qua đâu thì chỗ đó sạch dần. Khăn đứng yên thì không sạch thêm, lau lại chỗ đã sạch cũng không được cộng thêm.
4. Tới điểm **Kết thúc** mà bàn đã đủ sạch thì xong. Nếu chưa đủ, những vết còn lại được khoanh tròn để lau nốt.

| Mức | Khăn và đường đi | Cần sạch ít nhất |
|---|---|---|
| Dễ | Khăn lớn, đường rộng, 3 lần đổi hướng, ít vết bẩn | 70% |
| Trung bình | Khăn vừa, đường hẹp hơn, 5 lần đổi hướng, nhiều vết bẩn hơn | 80% |

Bác sĩ có thể đề nghị mức chơi. Bạn luôn chọn được một trong hai mức và bài vẫn nằm trong phạm vi đã hiệu chỉnh.

### Thêm: Góc khuỷu tay bằng webcam

Nằm cuối trang chọn bài. Chọn tay trái hoặc tay phải, ngồi cho camera thấy trọn cánh tay từ vai đến cổ tay. Nhấn **Space** để bắt đầu ghi, duỗi rồi gập khuỷu tay vài lần, nhấn **Space** để kết thúc.

## 5. Mẹo khi tập

| Muốn làm gì | Bấm gì |
|---|---|
| Xác nhận một bước | Phím **Space** |
| Tạm dừng | Bấm chuột ở bất cứ đâu, hoặc phím **Esc**. Trong lúc đang tập, phím **Space** cũng là tạm dừng, trừ bài đo góc quét vì ở đó Space dùng để xác nhận từng bước |
| Tiếp tục sau khi tạm dừng | Bấm **Tiếp tục**, đưa tay về giữa và giữ yên. Phần đã làm vẫn còn nguyên |
| Làm lại từ đầu | Tạm dừng rồi bấm **Chơi lại** hoặc **Làm lại từ đầu** |
| Hiệu chỉnh lại giữa chừng | Tạm dừng rồi bấm **Hiệu chỉnh lại** |
| Dừng hẳn | Tạm dừng rồi bấm **Kết thúc và lưu**, hoặc **Kết thúc, không lưu** |
| Thu nhỏ hoặc ẩn khung camera | Phím **C** |

### Đang tập dở mà muốn sang chức năng khác

1. Bấm chuột một cái để tạm dừng. Con trỏ hiện lại và thanh menu hiện ra ở trên cùng.
2. Bấm mục muốn tới, ví dụ **Lịch sử**. Nút Quay lại của trình duyệt và nút **Đăng xuất** cũng dùng được như vậy.
3. Trang web hỏi lại. Chọn **Tiếp tục bài tập** để ở lại, hoặc **Kết thúc và chuyển trang** để đi.

Nếu chọn đi, phần đã làm được lưu với nhãn **Chưa hoàn thành** và không tính là đã làm xong bài. Mới bắt đầu, chưa có gì đáng kể thì trang web không lưu.

Chuyển sang thẻ khác, thu nhỏ cửa sổ hoặc thoát toàn màn hình thì bài cũng tự tạm dừng. Thời gian nghỉ không tính vào kết quả.

### Vài lưu ý nữa

- Giữa các bài có thể nghỉ bao lâu cũng được.
- Thấy đau, chóng mặt hay quá mỏi thì dừng ngay.
- Màn hình bài tập chỉ hiện vài con số đơn giản. Đầy đủ các con số nằm trong báo cáo.

## 6. Các con số trong kết quả nghĩa là gì?

### Đơn vị đo

| Đơn vị | Khi nào dùng |
|---|---|
| **cm** và **cm/s** | Khi đã đo bằng thước ở phần 2. cm/s là số cm đi được trong một giây |
| **độ, viết là °** | Các con số về góc |

Kết quả có nhãn **Mô phỏng** là tập bằng bàn phím, chỉ để thử chứ không phải số đo thật.

Khoảng cách và tốc độ trên báo cáo, bản in PDF và tệp CSV dùng cm và cm/s. Những bài cũ thiếu hiệu chuẩn vẫn giữ điểm, thời gian và các kết quả không phụ thuộc thước. Các số đo không xác định được sẽ để trống. Dữ liệu gốc vẫn còn trong bản sao lưu.

### Bài Phạm vi vận động

Cho biết tay đưa được xa đến đâu.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Tổng phạm vi vận động | Xa nhất bên trái cộng xa nhất bên phải. Màn hình còn ghi là ROM | Càng lớn càng tốt |
| Xa nhất sang trái, sang phải | Lần đưa tay xa nhất về mỗi bên, tính từ điểm giữa | Càng lớn càng tốt |
| Chênh lệch phải − trái | Số dương là bên phải đi xa hơn, số âm là bên trái đi xa hơn | Càng gần 0 thì hai bên càng đều |
| Số lần lặp | Số lần đã làm đủ cả hai bên | Đủ số lần bác sĩ đặt ra |
| Độ lệch chuẩn hai bên | Các lần đưa tay về cùng một bên có đều nhau không | Số nhỏ là lần nào cũng xa gần như nhau |

### Bài Tốc độ vận động

Cho biết tay phản ứng và di chuyển nhanh đến đâu.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Tốc độ trung bình | Quãng đường chia thời gian di chuyển, lấy trung bình các lượt | Càng lớn càng tốt |
| Tốc độ lớn nhất | Khoảnh khắc tay đi nhanh nhất | Càng lớn càng tốt |
| Quãng đường mỗi lượt | Đoạn tay thực sự đi từ A đến B. Đi quá đà rồi quay lại thì số này dài hơn khoảng cách A–B | Càng gần khoảng cách A–B càng gọn |
| Thời gian hoàn thành | Từ lúc tay bắt đầu nhúc nhích đến lúc tới B | Càng ngắn càng tốt |
| Thời gian phản hồi | Từ lúc B sáng lên đến lúc tay bắt đầu nhúc nhích. Dưới 0,1 giây bị bỏ qua vì đó là đoán trước | Càng ngắn càng tốt |
| Độ mượt | Luôn là số âm. Tay đi một mạch thì gần 0, đi giật cục thì âm hơn. Ví dụ −1,6 mượt hơn −3,0. Màn hình còn ghi là SPARC | Càng gần 0 càng tốt |
| Số lượt hoàn thành | Số lượt tới được B trong 10 giây | Càng nhiều càng tốt |

### Bài Kiểm soát vận động

Cho biết tay đưa vào đúng chỗ và giữ yên được tốt đến đâu.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Độ chính xác | Phần trăm vòng tròn hoàn thành. Một vòng được tính khi tay vào trong và giữ yên 0,6 giây trước khi hết 6 giây | Càng cao càng tốt |
| Mục tiêu hoàn thành, bỏ lỡ | Số vòng làm được và số vòng hết giờ | Hoàn thành nhiều, bỏ lỡ ít |
| Thời gian phản hồi | Từ lúc vòng tròn hiện ra đến lúc tay bắt đầu di chuyển | Càng ngắn càng tốt |
| Dao động khi giữ đích | Tay còn rung bao nhiêu trong 0,4 giây cuối lúc giữ yên | Càng nhỏ tay càng vững |
| Độ mượt | Giống bài Tốc độ | Càng gần 0 càng tốt |

### Trò chơi Thu hoạch trái cây

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Điểm số | Mỗi trái hứng được 10 điểm, hứng đúng giữa giỏ 15 điểm | Càng cao càng tốt |
| Mục tiêu hoàn thành, bỏ lỡ | Số trái hứng được và số trái rơi ra ngoài | Hứng nhiều, rơi ít |
| Độ chính xác | Phần trăm số trái hứng được | Càng cao càng tốt |
| Thời gian phản hồi | Từ lúc trái cây xuất hiện đến lúc tay bắt đầu di chuyển về phía nó | Càng ngắn càng tốt |
| Tổng quãng đường, thời gian tay chuyển động | Tay đã đi bao xa và bao lâu | Chỉ để theo dõi |
| Tốc độ trung bình, lớn nhất | Tốc độ trung bình bằng quãng đường chia thời gian chơi, tính cả lúc đứng yên trong bài. Tốc độ lớn nhất lấy từ các khoảng đo ngắn | Càng lớn càng tốt |

### Bài Chuyển động theo đường tròn

Cho biết tay vẽ vòng tròn có tròn, đều và đúng chiều không. Chỉ tính từ lúc con trỏ chạm điểm Bắt đầu.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Số vòng hoàn thành | Mỗi 360° quét đủ theo chiều yêu cầu được tính là một vòng. Đi ngược chiều làm giảm góc tích lũy | Đủ số vòng yêu cầu |
| Tỷ lệ bám đúng quỹ đạo | Phần trăm thời gian con trỏ nằm trong dải xanh | Càng cao càng tốt |
| Sai lệch quỹ đạo | Trung bình tay lệch ra ngoài hoặc vào trong vòng xanh bao nhiêu | Càng nhỏ càng tốt |
| Bán kính mục tiêu | Bán kính vòng xanh đã chọn lúc hiệu chỉnh | Chỉ để tham chiếu |
| Bán kính thực hiện trung bình | Trung bình con trỏ cách tâm bao xa | Càng gần bán kính mục tiêu càng tốt |
| Chu vi đường tròn mẫu | Bằng 2 × 3,1416 × bán kính. Bán kính 5 cm thì chu vi khoảng 31,4 cm | Chỉ để tham chiếu |
| Tổng quãng đường | Quãng đường thật tay đã đi | Gần bằng chu vi nhân số vòng là đi gọn |
| Tốc độ trung bình, lớn nhất | Tay đi nhanh đến đâu | So với các buổi trước |
| Góc quét | Tổng số độ đã quay quanh tâm theo chiều yêu cầu. Khi tập tiếp, việc đưa tay trở lại vòng sau lúc nghỉ không làm tăng góc | Đủ số vòng yêu cầu |
| Tốc độ góc | Số độ quay được trong một giây | So với các buổi trước |

Đưa tay qua lại trên một đoạn cung ngắn, hoặc cắt ngang qua tâm, không được tính là quay thêm vòng.

Trò chơi **Chinh phục vòng tròn** có thêm điểm số: mỗi ngôi sao 10 điểm, nếu đoạn đường tới ngôi sao đó bám sát vòng xanh thì 15 điểm. **Độ chính xác** là phần trăm ngôi sao nhặt được trong lúc bám sát vòng.

### Bài Đo góc quét bằng chuột

Cho biết tay cầm quay được bao nhiêu độ quanh một điểm gọi là **tâm quay**. Tâm quay do người hướng dẫn đánh dấu trên bàn, thường là chỗ đặt khuỷu tay. Hướng từ tâm quay tới vị trí bắt đầu được tính là 0°.

| Con số | Nói lên điều gì |
|---|---|
| Góc quay lớn nhất, nhỏ nhất | Góc xa nhất về mỗi phía so với hướng 0° |
| Tổng góc quét | Từ góc nhỏ nhất đến góc lớn nhất |
| Sai lệch so với góc mục tiêu | Số dương là vượt mục tiêu, số âm là chưa tới |
| Bán kính quay | Khoảng cách từ tâm quay tới vị trí bắt đầu |
| Tốc độ góc | Số độ quay được trong một giây |

Đây là góc mà tay cầm quay được, không phải góc của khớp tay.

### Bài Chuyển động theo đường ziczac

Cho biết tay đi chéo và đổi hướng có chính xác không.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Số điểm đi qua đúng thứ tự | Số điểm đã chạm theo đúng thứ tự | Đủ tất cả các điểm |
| Tỷ lệ bám đúng quỹ đạo | Phần trăm thời gian con trỏ nằm trong dải xanh | Càng cao càng tốt |
| Sai lệch quỹ đạo | Trung bình con trỏ cách đoạn đường đang đi bao xa | Càng nhỏ càng tốt |
| Tổng quãng đường mẫu | Chiều dài đường ziczac, bằng tổng các đoạn thẳng | Chỉ để tham chiếu |
| Tổng quãng đường thực tế | Quãng đường thật tay đã đi | Gần bằng quãng đường mẫu là đi gọn |
| Tốc độ trung bình, lớn nhất | Tay đi nhanh đến đâu | So với các buổi trước |
| Số lần thay đổi hướng | Số lần tay thật sự đổi từ đi lên sang đi xuống hoặc ngược lại | Gần bằng số đỉnh là đi gọn |
| Góc thay đổi hướng | Tay bẻ hướng bao nhiêu độ ở mỗi đỉnh | Càng gần góc của đường mẫu càng tốt |

### Trò chơi WAITER SIMULATOR

Có đủ các con số của bài ziczac ở trên, thêm mấy con số riêng:

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Điểm số | Mỗi điểm đi qua được 10 điểm, đoạn đường bám sát thì 15 điểm. Mỗi vết bẩn lau sạch thêm 10 điểm | Càng cao càng tốt |
| Mức độ làm sạch mặt bàn | Phần diện tích bẩn đã lau sạch so với lúc đầu | Càng gần 100% càng tốt |
| Tỷ lệ bám đúng quỹ đạo | Phần trăm thời gian khăn đi đúng trong đường cho phép | Càng cao càng tốt |
| Diện tích vết bẩn ban đầu, đã làm sạch | Đếm theo ô vuông nhỏ của trò chơi, không phải cm² | Chỉ để tham chiếu |
| Số lần tạm dừng | Người tập đã nghỉ giữa chừng mấy lần | Chỉ để theo dõi |

Bàn sạch và đi đúng đường là hai chuyện khác nhau. Lau lung tung thật lâu thì bàn vẫn sạch, nhưng tỷ lệ bám đúng quỹ đạo sẽ thấp. Muốn biết tay điều khiển có tốt không thì xem tỷ lệ bám đúng quỹ đạo và sai lệch quỹ đạo.

Các buổi tập cũ có thể còn trò chơi **Hành trình ziczac**. Trò này đã được thay bằng WAITER SIMULATOR, kết quả cũ vẫn xem được bình thường.

### Góc tay và số đo khi chơi

Góc bắp tay ban đầu cho biết bắp tay hướng đi đâu so với hướng trước cơ thể. Khi chơi, tư thế đã giữ yên làm mốc 0°. Mở ra ngoài mang dấu dương, khép vào mang dấu âm ở cả hai tay. Biên độ bằng góc lớn nhất trừ góc nhỏ nhất. Tốc độ góc cho biết góc bắp tay thay đổi bao nhiêu độ mỗi giây.

Góc khuỷu gần 180° khi duỗi thẳng, gần 90° khi gập vuông. Khoảng cách vai đến cổ tay được so với chiều dài bắp tay trên ảnh lúc đặt mốc. Ví dụ 1,5 × nghĩa là dài gấp rưỡi. Các góc này chỉ là ước lượng trên ảnh phẳng. Nếu nhấc tay khỏi mặt bàn hoặc camera đổi vị trí, kết quả có thể sai.

Trong WAITER SIMULATOR, đặt khăn ở điểm bắt đầu rồi đi tới điểm số 1 mới được tính mốc đầu tiên. Khi chơi nhiều bàn, thanh trên mặt bàn cho biết độ sạch của bàn này. Bảng số liệu cộng các mốc và tính độ sạch chung cho các bàn đã đặt khăn.

Khi xem hoặc in kết quả, bạn có thể đối chiếu từng lượt với CSV. Bài đổi bán kính ghi riêng bán kính từng lượt. Thu hoạch trái cây chỉ ghi trúng hoặc trượt khi trái rơi tới giỏ. Thời gian và quãng đường của từng trái tính từ lúc trái xuất hiện tới lúc rơi xuống. Tổng cả trò còn gồm lúc chờ trái và lúc trái đang rơi thì hết giờ.

Quãng đường trong trò chơi gồm cả đoạn tới điểm bắt đầu và giữa các lượt. Thời gian chơi loại trừ lúc tạm dừng và lấy lại tâm. Mỗi lượt có kết quả riêng. Độ sạch chung tính trên tổng số ô bẩn của các bàn đã chơi. Khi lau tự do, không có đường mẫu để tính độ bám đường.

### Góc khuỷu tay bằng webcam

| Con số | Nói lên điều gì |
|---|---|
| Góc khuỷu lớn nhất | Lúc tay duỗi ra nhiều nhất. Tay thẳng là khoảng 180° |
| Góc khuỷu nhỏ nhất | Lúc tay gập vào nhiều nhất |
| Biên độ | Góc lớn nhất trừ góc nhỏ nhất. Càng lớn thì khuỷu tay cử động càng rộng |
| Thời gian nhận diện đủ ba điểm | Phần trăm thời gian camera thấy rõ vai, khuỷu tay và cổ tay |

Lúc camera không thấy đủ ba điểm, trang web ghi là không có dữ liệu chứ không đoán. Đây là góc ước lượng trên hình phẳng, đặt camera nhìn ngang cánh tay thì sát hơn. Webcam không đo được động tác xoay cẳng tay.

### Ba loại góc khác nhau

Dễ nhầm nên ghi riêng ra đây:

| Loại góc | Đo bằng gì | Ý nghĩa |
|---|---|---|
| Góc quét | Tay cầm, quanh tâm quay | Tay cầm quay được bao nhiêu độ trên mặt bàn |
| Góc đổi hướng | Tay cầm, ở bài ziczac | Đường đi bẻ hướng bao nhiêu độ ở mỗi đỉnh |
| Góc khuỷu tay | Webcam | Khuỷu tay đang mở hay gập bao nhiêu độ |

### Các con số về tư thế

Chỉ có khi buổi tập dùng webcam. Mọi thứ được so với tư thế chuẩn ghi ở bước 2, nên mỗi người được so với chính mình.

| Con số | Nói lên điều gì | Thế nào là tốt |
|---|---|---|
| Thời gian tư thế đạt | Trong lúc camera nhìn rõ, người tập ngồi đúng được bao nhiêu phần trăm thời gian | Càng cao càng tốt |
| Thời gian có dữ liệu camera hợp lệ | Bao nhiêu phần trăm thời gian camera thấy rõ mặt và hai vai | Càng cao càng tốt. Nếu thấp, kiểm tra ánh sáng và chỗ ngồi |
| Số lần cần điều chỉnh | Số lần được nhắc vì ngồi lệch liên tục đến ngưỡng bác sĩ đặt, mặc định là 3 giây | Càng ít càng tốt |
| Mất nhận diện | Số giây camera không thấy rõ người tập | Càng ít càng tốt |
| Lệch góc đầu | Đầu nghiêng bao nhiêu độ so với tư thế chuẩn. Mặc định cho phép 5° | Càng nhỏ càng tốt |
| Lệch góc vai | Hai vai bên cao bên thấp bao nhiêu độ so với tư thế chuẩn. Mặc định cho phép 5° | Càng nhỏ càng tốt |
| Lệch ngang đầu | Đầu dịch sang trái hoặc phải bao nhiêu phần trăm bề ngang hai vai. Mặc định cho phép 10% | Càng nhỏ càng tốt |

Các mức cho phép là mức thử nghiệm, bác sĩ chỉnh được cho từng người. Đây không phải tiêu chuẩn y khoa.

### Nên xem các con số thế nào?

- Đừng chỉ nhìn một buổi. Hãy so nhiều buổi trên cùng một máy và cùng một tay cầm.
- Tổng phạm vi tăng dần, thời gian phản hồi ngắn dần, độ mượt nhích về gần 0, sai lệch quỹ đạo nhỏ dần là dấu hiệu tay đang tiến bộ.
- Với bài đường tròn và ziczac, chỉ so hai lần làm có cùng kích thước, cùng chiều và cùng mức độ. Báo cáo tự ghi rõ khi hai lần khác điều kiện.

## 7. Bác sĩ dùng những gì?

Bác sĩ đăng nhập bằng tài khoản của mình, hoặc bấm **Bác sĩ Demo** để xem thử.

| Mục | Dùng để làm gì |
|---|---|
| **Tổng quan** | Xem nhanh số bệnh nhân, số buổi tập và các buổi gần đây |
| **Bệnh nhân** | Tạo hồ sơ, xem tiến triển, phân tích tư thế, so sánh hai buổi, ghi nhận xét, đặt kế hoạch tập và mức trò chơi đề nghị |
| **Thiết bị** | Kiểm tra tay cầm, đo bằng thước, kiểm tra độ chính xác |
| **Dữ liệu** | Tải tệp sao lưu và khôi phục dữ liệu |
| **Tài khoản** | Đổi mật khẩu |

Báo cáo mỗi buổi tập có:

- Bảng **Kết quả từng lượt** và biểu đồ quãng đường, tốc độ theo thời gian. Khi đã đồng ý lưu và có đủ dữ liệu, bạn còn xem được góc bắp tay, góc khuỷu tay, tốc độ góc bắp tay và khoảng cách vai – cổ tay so với chiều dài bắp tay ban đầu.
- Bảng con số của từng bài. Bài kết thúc giữa chừng có nhãn **Chưa hoàn thành** và không được đưa vào biểu đồ tiến triển.
- Với bài đường tròn và ziczac: hình vẽ đường mẫu màu xanh lá và đường người tập đi màu xanh dương chồng lên nhau, hai trục cùng tỷ lệ để vòng tròn không bị méo.
- Kết quả hiệu chỉnh của buổi đó.
- Sau khi hoàn thành đủ ba trò và kết thúc buổi, bấm **Xuất PDF** để in. Có thể mở tệp **CSV** bằng Excel.

**Cách xem số đo theo giây**

Rê chuột hoặc chạm vào đường biểu diễn để xem thời điểm và số đo gần nhất. Ví dụ, nhãn **10,00 s · 17,30 cm/s** cho biết tốc độ tại giây thứ 10. Trên quỹ đạo hai chiều, bạn sẽ thấy cả vị trí X và Y tại thời điểm đã chọn.

Bấm vào biểu đồ hoặc dùng Tab để chọn, rồi nhấn **←** hoặc **→** để xem từng mẫu. **Home** tới mẫu đầu, **End** tới mẫu cuối và **Esc** ẩn nhãn. Khoảng trống do mất tín hiệu không được tính là 0. Bản PDF chỉ in biểu đồ và các mốc trục.

## 8. Dữ liệu được lưu ở đâu?

Đây là phần quan trọng nhất. Dữ liệu không nằm trên mạng mà nằm trong trình duyệt của chiếc máy đang dùng.

- Người tập và bác sĩ phải dùng chung một máy, chung một trình duyệt thì bác sĩ mới thấy kết quả.
- Xóa lịch sử duyệt web là mất hết dữ liệu. Cuối mỗi ngày, bác sĩ nên vào **Dữ liệu**, bấm **Tải tệp sao lưu** và cất tệp ở nơi an toàn.
- **Khôi phục sẽ thay thế toàn bộ dữ liệu ARMOTION đang có tại địa chỉ web này trong trình duyệt nhận.** Nếu cần giữ dữ liệu ở máy mới, hãy tải một bản sao lưu riêng trước khi khôi phục.
- Để chuyển máy, tải tệp sao lưu ở máy cũ. Trên máy mới, vào **Dữ liệu** → **Khôi phục hoặc chuyển máy**, chọn tệp từ máy cũ, kiểm tra tên tệp rồi bấm **Thay thế**. Sau đó đăng nhập lại.
- Ai dùng chung máy cũng xem được dữ liệu, nên đặt mã cho bệnh nhân, ví dụ BN001, thay vì ghi tên thật.
- Trang web không lưu video hay hình ảnh webcam, chỉ lưu các con số.

## 9. Gặp sự cố thì làm sao?

| Gặp chuyện gì | Cách xử lý |
|---|---|
| Không thấy kết quả cũ | Kiểm tra lại máy, trình duyệt và địa chỉ web. Nếu cần khôi phục, xem phần 8 để tránh mất dữ liệu hiện có |
| Bài đường tròn, ziczac bị khóa | Tay cầm đang được ghi là chỉ đi một chiều. Vào **Thiết bị**, bấm **Kiểm tra thiết bị** và làm đủ bước đẩy lên, kéo xuống |
| Không bấm được nút tiếp tục sau khi kiểm tra thiết bị | Xem trục nào còn thiếu ở mục **Thước đo cm**. Nếu đã đổi mức thu phóng, hãy đặt lại mức cũ hoặc hiệu chuẩn lại |
| Báo tay cầm chưa đứng yên | Đặt tay nhẹ lên tay cầm, không đè mạnh, giữ yên rồi nhấn Space lại. Nếu vẫn báo, kiểm tra đế có rung và mắt chuột có sạch không |
| Bài tập tự dừng giữa chừng | Bình thường khi lỡ bấm chuột hoặc bấm ra ngoài cửa sổ. Bấm **Tiếp tục** |
| Con trỏ chuột biến mất, bấm gì cũng không được | Trang web đang giữ chuột để đo. Bấm chuột một cái hoặc nhấn **Esc** là con trỏ và thanh menu hiện lại |
| Nút Bắt đầu hoặc Chơi bị mờ | Đọc dòng chữ đậm ngay trên nút. Thường là cần bấm **Hiệu chỉnh** ở mục phía trên trước |
| Mất tín hiệu camera khi đang tập | Bài vẫn chạy tiếp, chỉ không theo dõi tư thế nữa. Kiểm tra dây cắm rồi bật lại camera ở bài sau |
| Trình duyệt không cho dùng camera | Bấm biểu tượng camera trên thanh địa chỉ rồi chọn **Cho phép**, hoặc xác nhận tư thế thủ công |
| Camera không nhận ra mặt hoặc vai | Ngồi lùi ra sau cho thấy cả hai vai, bật thêm đèn, bỏ khẩu trang |
| Đo góc khuỷu báo thiếu điểm | Chỉnh camera thấy trọn cánh tay từ vai đến cổ tay, kéo tay áo lên khỏi khuỷu |
| Chưa lưu được kết quả | Giữ thẻ mở và chọn **Lưu lại** khi đã có chỗ trống. Nếu đã bấm Quay về, chọn **Ở lại** để giữ kết quả. Chọn **Chuyển trang, không lưu** sẽ bỏ phần chưa lưu |
| Đã ghi vào lịch sử nhưng thẻ chưa cập nhật tiến độ | Giữ thẻ mở và kiểm tra **Lịch sử** trước khi tập tiếp. Không cần lưu lại bài đã ghi |
| Báo bộ nhớ trình duyệt đã đầy | Tải tệp sao lưu về, rồi xóa bớt hồ sơ cũ |
| Tay cầm không phản hồi | Rút tay cầm ra, cắm lại vào cổng USB rồi làm lại bước 1 |

## 10. Trang web được cập nhật ra sao?

Phần này chỉ để hiểu cách mọi thứ vận hành. Việc sửa và cập nhật đã có người phụ trách lo.

```mermaid
flowchart LR
    A[Sửa trên máy tính] --> B[Lưu lên GitHub]
    B --> C[Đăng lên Vercel]
    C --> D[Mọi người mở labysinh.vercel.app]
```

Cứ hình dung như làm một cuốn sách. Máy tính của người phụ trách là bàn viết bản thảo. GitHub là tủ cất bản thảo, lần nào cất vào cũng ghi lại đã sửa gì, nên luôn lấy lại được bản cũ. Vercel là nhà in kiêm hiệu sách: bản mới gửi sang là xuất hiện ngay tại labysinh.vercel.app.

Bản thảo nằm trên máy người phụ trách, trong thư mục:

```
C:\Users\manhh\OneDrive\Documents\ARMOTION
```

Thư mục này được OneDrive tự sao lưu, máy hỏng vẫn lấy lại được từ OneDrive hoặc GitHub. Các bước đăng lên Vercel ghi trong tệp `DEPLOY.md`. Mỗi lần cập nhật trang web, dữ liệu đã lưu trong trình duyệt của người dùng vẫn còn nguyên.

## 11. Trong dự án có những gì?

Phần này để biết thôi, không cần sửa gì.

| Thư mục hoặc tệp | Chứa gì |
|---|---|
| `public/` | Toàn bộ trang web mà mọi người nhìn thấy |
| `public/js/` | Phần xử lý chính: các bài tập, trò chơi, đo tư thế, đo góc và biểu đồ |
| `public/css/` | Phần trình bày: màu sắc, cỡ chữ và cách sắp xếp trên trang |
| `public/vendor/mediapipe/` | Công cụ nhận diện người qua webcam |
| `test/` | Các bài tự kiểm tra để chắc chắn trang web tính đúng |
| `README.md` | Tài liệu kỹ thuật dành cho người viết mã |
| `DEPLOY.md` | Cách đăng trang web lên Vercel |
| `QUY-TRINH.md` | Chính là tài liệu bạn đang đọc |
