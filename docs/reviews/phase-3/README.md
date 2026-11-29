# Duyệt giai đoạn 3

[Kế hoạch trước code](PLAN.md). [Thử CDK và Pointer Events](experiment/README.md), [số đo](experiment/results.json), [quyết định](../../DECISIONS.md#giai-đoạn-3--kéo-thả).

## Ảnh lịch đang kéo

Ảnh viewport, giữ chuột đang nhấn. Preview 07:30–09:30 nổi trên bản gốc 07:00–09:00 mờ; cột đích có nền vùng thả và viền nét đứt. Test kiểm tra preview vẫn còn sau khi chụp.

| Chiều rộng | Sáng | Tối |
|---|---|---|
| 390 px | [Ảnh](390-light.png) | [Ảnh](390-dark.png) |
| 768 px | [Ảnh](768-light.png) | [Ảnh](768-dark.png) |
| 1024 px | [Ảnh](1024-light.png) | [Ảnh](1024-dark.png) |
| 1440 px | [Ảnh](1440-light.png) | [Ảnh](1440-dark.png) |

## Ảnh Chi tiêu

390/768 dùng form đổi ngày. 1024/1440 chụp khoản chi đang được kéo, cột 24/11 là đích thả, dữ liệu vẫn ở 23/11 cho đến khi thả; Escape sau chụp giữ dữ liệu gốc.

| Chiều rộng | Sáng | Tối |
|---|---|---|
| 390 px | [Ảnh](expenses-390-light.png) | [Ảnh](expenses-390-dark.png) |
| 768 px | [Ảnh](expenses-768-light.png) | [Ảnh](expenses-768-dark.png) |
| 1024 px | [Ảnh](expenses-1024-light.png) | [Ảnh](expenses-1024-dark.png) |
| 1440 px | [Ảnh](expenses-1440-light.png) | [Ảnh](expenses-1440-dark.png) |

## Tự nhận xét theo 05 §5

- 390 px: lịch ngày, preview không tràn ngang; tên và giờ mới rõ. Viền nét đứt phân biệt đích thả với đường chia giờ. Phần danh sách và câu phản hồi nằm dưới màn hình, phải cuộn; giờ mới vẫn đọc ngay trong preview. Chi tiêu giữ danh sách nhập tay gọn.
- 768 px: vẫn là lịch một ngày; đủ chỗ cho tên, hai giờ và phản hồi “Thả để lưu”. Bộ chữ Be Vietnam Pro và dấu tiếng Việt đọc rõ ở cả sáng/tối.
- Đúng 1024 px: bảy ngày; tên khối gốc có thể rút gọn, preview vẫn có giờ đích. Tay cầm 44 px trên khối đủ chỗ; trong cụm hẹp hoặc khối rất ngắn, cảm ứng dùng form. Đây là giới hạn đã ghi vào DECISIONS, tránh vùng chạm chồng nhau. Lưới Chi tiêu có đủ bảy đích dù rỗng, lời trống có thể xuống hai dòng.
- 1440 px: bảy cột thoáng hơn. Preview ở trên khối gốc, không cần bóng mờ hoặc hiệu ứng xuất hiện. Chi tiêu phân vùng bằng đường kẻ, không dùng bảy thẻ trang trí.
- Sáng/tối: dùng nguyên token trong 05; màu khối và viền giữ tương phản, đích thả dùng cặp đã đo trong test contrast. Khối gốc mờ là dấu hiệu trạng thái đang kéo; chữ quan trọng nằm ở preview và phản hồi. Không thêm mã màu vào component.
- Không thêm nhãn HOA, gradient, chuyển động xuất hiện, hover động hoặc nút nền đặc mới. Chrome/nút vẫn trung tính, Hoàn tác có nền đảo ngược. Mật độ nút của danh sách cũ còn khá cao nhưng không thêm thẻ hoặc bóng.
- Phát hiện và sửa: capture không được làm mất nhấp thường, Enter phải mở form; Escape không được để mouseup mở chi tiết; đổi capture touch không được hủy nhầm; focus form không cuộn trang. Chụp fullPage có thể hủy kéo do resize, nên dùng viewport và kiểm tra trạng thái sau chụp, giữ nguyên cơ chế hủy trong app.
- Reduced motion: không có animation/transition trong lúc kéo; preview/đích thả và focus vẫn hiện. Giữ toàn bộ kiểm tra focus bàn phím, form và bản nháp của 2a/2b.
- Cảm ứng: Chrome CDP thật ở 390 và 1180 px kiểm tra vuốt thân để cuộn, tay cầm dời/resize không cuộn, và Hoàn tác. Chưa kiểm tra iPad/iPhone vật lý hoặc Safari cảm ứng thật; không xem giả lập là chứng nhận thiết bị thật.

## Kiểm tra

- `tests/core/layout.test.ts`: giữ các ca A-B-C, cùng giờ bắt đầu, một phút, giới hạn cột.
- `tests/core/drag.test.ts`: pixel ↔ phút, 12 px = 15 phút, làm tròn, giữ thời lượng và kẹp 00:00–24:00, dữ liệu không hợp lệ.
- `tests/core/data.test.ts`: bổ sung rev chụp lúc bắt đầu kéo, xung đột rollback toàn nhóm, không tăng dataRev hoặc lịch sử Hoàn tác.
- `tests/e2e/drag.spec.ts`: chuột đổi giờ/ngày, chỉ thả mới ghi (tab thứ hai cùng context), resize, hủy ngoài/Escape, biên ngày, form bằng bàn phím và kéo khoản chi/Hoàn tác.
- `tests/e2e/drag-touch.spec.ts`: hai kích thước touch bằng CDP, kiểm tra cuộn và hai tay cầm.
- `tests/e2e/drag-review.spec.ts`: 16 ảnh, tám ảnh lịch đang kéo và tám ảnh Chi tiêu; kiểm tra preview/đích thả trước/sau chụp, không tràn ngang và reduced motion.

## Chạy lại

Node theo `.nvmrc`, từ lich-ai:

```sh
npm run lint
npm run test:core
npm test -- --watch=false
npm run build
npm run test:e2e
```

Bản thử CDK chỉ nằm trong docs, đã gỡ package thử bằng npm prune. Không sửa đặc tả 01–05, không thêm Nhập nhanh/thống kê. Các phần giao diện Note/chi tiêu còn lại của giai đoạn 2 vẫn là phần việc riêng, không đánh dấu hoàn tất tại đây.

## Kết quả cuối

| Kiểm tra | Kết quả |
|---|---|
| Lint | Đạt |
| test:core | 35 đạt |
| Test Angular | 3 đạt |
| Build | 464,20 kB, ước lượng truyền 123,76 kB |
| E2E | 51 đạt: 40 Chromium, 11 WebKit |

Cả chuỗi kết thúc mã 0. Trước giai đoạn 3 là 451,02 kB, tăng 13,18 kB và còn 35,80 kB trước ngưỡng cảnh báo 500 kB. Không tăng budget. Gắn tag phase-3 và dừng.
