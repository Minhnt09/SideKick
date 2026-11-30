# Kế hoạch 2a

Dùng token nền lịch, mực chính/phụ, đỏ Chủ nhật theo cỡ chữ và sáu bộ màu việc. Chữ Be Vietnam Pro, số ngày 56 px trên điện thoại và 72 px từ tablet. Chỉ form có nền riêng, lịch chia bằng đường kẻ và khoảng trắng.

```
>=1024
[Lịch AI] [Lịch] [Note] [Tuần trước] [Tuần đang xem] [Tuần sau] [Hôm nay] [Cài đặt]
[Ngày lớn, thứ, tháng năm] [Chưa xếp lịch] [Chi tiêu]
[7 tiêu đề ngày]
[giờ | 7 cột, cuộn 00:00–24:00]
[Thêm việc] [form đang mở và danh sách ngày]

<1024
[Lịch AI] [Lịch] [Note] [Cài đặt]
[Chọn tuần] [Hôm nay]
[Ngày lớn, thứ, tháng năm]
[7 nút chọn ngày]
[giờ | 1 cột ngày]
[form đang mở và danh sách]
```

Tự soát trước code. Giữ nền trung tính, màu nằm ở khối việc. Không lặp thẻ, bóng mờ, nhãn HOA hay hiệu ứng xuất hiện. Nút thường có viền, Hoàn tác giữ nền đặc.

2a là phần đầu của giai đoạn 2 trong 03 §14. Tiến độ, trùng giờ và các màn hình phụ thuộc các phần tiếp theo của giai đoạn 2. Mã layout trùng giờ từ nhánh wip được giữ nguyên trong tests/pending, ngoài cấu hình chạy.
