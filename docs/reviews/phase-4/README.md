# Duyệt giai đoạn 4

[Kế hoạch trước code](PLAN.md). [Kích thước gói](BUNDLE.md). [Giả định và lựa chọn](../../DECISIONS.md#giai-đoạn-4--chuẩn-bị-và-nhập-nhanh).

## Ảnh Nhập nhanh

Ảnh viewport 390 × 844, 768 × 1024, 1024 × 900 và 1440 × 900. Mỗi cỡ có sáng/tối và ba trạng thái: hỏi ý định bằng nút, lỗi giữ câu có gợi ý, thành công với Hoàn tác. Fixture chờ transaction Hoàn tác xong và đúng 5 giây trước trạng thái tiếp theo để không chụp thông báo của lệnh trước.

| Cỡ / chế độ | Hỏi lại | Lỗi / gợi ý | Thành công / Hoàn tác |
|---|---|---|---|
| 390 px / Sáng | [Ảnh](390-light-question.png) | [Ảnh](390-light-error.png) | [Ảnh](390-light-success.png) |
| 390 px / Tối | [Ảnh](390-dark-question.png) | [Ảnh](390-dark-error.png) | [Ảnh](390-dark-success.png) |
| 768 px / Sáng | [Ảnh](768-light-question.png) | [Ảnh](768-light-error.png) | [Ảnh](768-light-success.png) |
| 768 px / Tối | [Ảnh](768-dark-question.png) | [Ảnh](768-dark-error.png) | [Ảnh](768-dark-success.png) |
| 1024 px / Sáng | [Ảnh](1024-light-question.png) | [Ảnh](1024-light-error.png) | [Ảnh](1024-light-success.png) |
| 1024 px / Tối | [Ảnh](1024-dark-question.png) | [Ảnh](1024-dark-error.png) | [Ảnh](1024-dark-success.png) |
| 1440 px / Sáng | [Ảnh](1440-light-question.png) | [Ảnh](1440-light-error.png) | [Ảnh](1440-light-success.png) |
| 1440 px / Tối | [Ảnh](1440-dark-question.png) | [Ảnh](1440-dark-error.png) | [Ảnh](1440-dark-success.png) |

## Tự soát theo 05 §5

- 390 px: thanh trên gọn với Cài đặt, lịch ngày và tab đáy cố định. Hai nút hỏi ý định đủ vùng chạm; khi có lỗi, ba gợi ý xuống hai hàng, ô câu vẫn thấy rõ. Thông báo thành công xuống dòng và Hoàn tác có hàng riêng, không che tab hoặc ô nhập.
- 768 px: vẫn lịch một ngày. Gợi ý vừa một hàng, ô nhập và nút thao tác tách rõ. Dấu tiếng Việt và số ngày lớn không bị cắt. Không ép sang lịch tuần chỉ vì còn nhiều khoảng trắng.
- Đúng 1024 px: lịch tuần, thanh nhập luôn có sẵn. Lỗi/gợi ý nằm trên input; hai lựa chọn ý định đứng cùng hàng. Tên hành động không dùng Gửi hoặc nhãn HOA.
- 1440 px: thanh nhập giới hạn theo bề rộng shell; câu dài còn chỗ đọc. Thông báo trung tính có ✓ và Hoàn tác nền đảo ngược. Các vùng dùng đường kẻ, không thêm thẻ lặp/bóng/gradient/hover động.
- Sáng/tối dùng nguyên token 05. Lỗi có cảnh báo, chữ đậm, viền Mực phụ 2 px, role=alert và không tự tắt; không dùng đỏ. Chủ nhật vẫn chỉ đỏ ở số ngày. Focus bàn phím hiện rõ ở input, nút và hàng chọn việc.
- Thanh hỏi/lỗi có thể chiếm nhiều diện tích trên điện thoại; lưới tự giảm cửa sổ nhìn và vẫn cuộn hết ngày, không thay đổi 48 px/giờ. Có thể đóng Nhập nhanh để dành lại chỗ cho lịch. Khi bàn phím mở, vị trí thanh dùng VisualViewport; chưa xác nhận trên bàn phím iOS/Android vật lý.
- Đã sửa qua kiểm tra: thanh không được che nút Lưu của form nổi hoặc khối gần 24:00; form/chi tiết ở lớp trên, vùng cuộn vừa phần màn hình còn trống. Focus và nháp form giữ qua 1024 px, có guard khi đổi route và history.back.
- Đã sửa fixture ảnh: chờ Hoàn tác thật hoàn tất trước khi tiến thời gian, tránh thông báo cũ trong ảnh hỏi/lỗi. 24 ảnh cuối kiểm tra không tràn ngang và giả lập reduced motion. Không có animation mới.
- Còn nét mặc định: các nút viền và ô nhập dùng cấu trúc công cụ đơn giản; trạng thái lỗi có mật độ điều khiển cao ở 390 px. Không thêm hiệu ứng hoặc thẻ trang trí để che vấn đề này; gợi ý ngắn, nhóm rõ và có nút Đóng.

## Kiểm tra nghiệp vụ

- `tests/core/parser-cases.test.ts`: 56 test độc lập có số ca và nguyên câu từ 04, cộng một test đối chiếu danh mục để không bỏ/thay câu. Mỗi ca xác nhận parse không ghi dữ liệu; ca rõ applyBatch rồi Hoàn tác, ca 36/49 sửa gửi lại, ca 48 cả hai ý định, 32 chọn ID và 53 so tên toàn bộ.
- `tests/core/parser-boundary.test.ts`: 5 test bổ sung số âm, nhiều giờ không có “đến”, từ khóa nhóm và đồng hạng, ngày CN/năm hiện tại, giới hạn câu/tên.
- `tests/e2e/quick.spec.ts`: lưu ngay/Hoàn tác, hỏi ý định, giữ/sửa câu, gợi ý chỉ điền, nhiều khoản nguyên nhóm, trùng tên, mobile/breakpoint/ẩn ở Note, lỗi transaction và retry. Chạy cả Chromium và WebKit.
- `tests/e2e/phase-4-preparation.spec.ts`: tự cuộn hai mép và cả hai giới hạn, chưa thả chưa ghi; route lazy, giữ ngày/nháp/lịch sử và guard history.back.
- `tests/e2e/quick-review.spec.ts`: 24 ảnh ba trạng thái ở tám cấu hình.
- Giữ toàn bộ test cũ. Locator form nhập tay xác định đúng `form.form-panel` vì nay có thêm form Nhập nhanh; không đổi các kỳ vọng cũ. Test Angular giữ các kiểm tra App và nháp, thêm provider Router cần thiết.

## Giới hạn

Parser chỉ nhận mẫu theo 03 §8, không có LLM hoặc yêu cầu mạng. Câu ngoài mẫu được giữ và gợi ý sửa. Các phần giao diện Note/chi tiêu còn lại của giai đoạn 2 chưa được đánh dấu hoàn tất chỉ vì có route riêng. Chưa thử trên thiết bị cảm ứng/bàn phím thật hoặc trình đọc màn hình; cảm ứng kéo cũ vẫn qua test CDP.

## Chạy lại

Từ lich-ai, dùng Node theo .nvmrc:

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```

Không sửa đặc tả 01–05 hoặc ngưỡng 500 kB. Kết quả cuối và tag được ghi trong PROGRESS.md.

## Kết quả cuối

| Lệnh | Kết quả |
|---|---|
| npm run lint | Đạt |
| npm run test:core | 97 đạt, gồm đủ 56 ca nghiệm thu riêng |
| npm test -- --watch=false | 3 đạt |
| npm run build | 451,20 kB, ước lượng truyền 123,33 kB |
| npm run test:e2e | 64 đạt: 48 Chromium, 16 WebKit |

Cả chuỗi lượt xác nhận kết thúc mã 0. Gói trước 464,20 kB → sau tối ưu 432,15 kB → hoàn thiện 451,20 kB, dưới ngưỡng 500 kB không đổi. Gắn tag phase-4 và dừng.
