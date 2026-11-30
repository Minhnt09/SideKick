# Kế hoạch giai đoạn 4

03 §14 giai đoạn 4 là Nhập nhanh. Trước parser: ba route Note, Chi tiêu, Sao lưu dùng loadComponent; giữ service signal chung cho ngày/tuần, nháp, thao tác và Hoàn tác. Kiểm tra Zod Mini với đúng ràng buộc cũ để bù chi phí router; không đổi schema dữ liệu hoặc budget. Không có date-fns trong app.

Giữ token 05, Be Vietnam Pro, nút viền trung tính, Hoàn tác nền đặc. Nhập nhanh dùng đường kẻ và nền form, không thêm thẻ lặp, bóng, gradient hoặc hiệu ứng xuất hiện.

```
[Thanh chính / ngày đang chọn]
[Lịch hoặc route đang mở]
[✓ Xác nhận + Hoàn tác] / [⚠ Lỗi: phần cần sửa]
[Hỏi ý định: Thêm việc | Ghi chi tiêu]
[Chọn việc trùng tên: tên + ngày giờ hoặc Chưa xếp lịch]
[Nhập nhanh __________________] [Thực hiện]
[Gợi ý câu] [Gợi ý câu]
```

Từ 1024 px: thanh nhập có sẵn dưới nội dung. Dưới 1024 px: nút Nhập nhanh mở thanh phía trên bàn phím (theo VisualViewport); tab điều hướng giữ phía dưới. Ẩn cả nút/thanh khi vào Note. Câu hỏi hoặc lỗi không xóa câu; chỉ xóa khi transaction lưu thành công. Thành công có một Hoàn tác cho cả nhóm.

Test 56 ca riêng trước parser; kiểm tra giao dịch không đổi khi chưa rõ, hai nhánh ý định, gửi lại câu sửa và Hoàn tác cả nhóm. Bổ sung test cuộn sát hai mép và đường bàn phím. Ảnh 390/768/1024/1440 × sáng/tối cho hỏi lại, lỗi/gợi ý và thành công/Hoàn tác, tự soát theo 05 §5.
