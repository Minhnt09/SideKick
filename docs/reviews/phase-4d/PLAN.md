# Phase-4d · Trước code

Lệch hiện tại: vị trí hai phần là màn riêng và nút trên thanh phụ, không có cột phải cạnh lịch; không có hai tab trong cột hoặc đầu cột Ngày chọn/Tháng; Chưa xếp lịch thiếu ô thêm nhanh/ô tích dạng ô; chuyển sang các phần đó làm mất lưới khỏi màn. Chi tiêu đã có 7 ô/kéo/tổng nhóm nhưng đang chiếm toàn chiều rộng.

Giữ token 05, Be Vietnam Pro, số ngày bloc. Chrome/form trung tính, đường kẻ ngăn cột; không thêm màu/bóng/gradient. Chữ nội dung 14/20, nhãn 16/24, phụ 12/16, vùng chạm ≥44.

```
[Lịch AI] [Lịch][Note]     [Tuần / Hôm nay / Cài đặt]
[Ngày bloc / ngày chọn]
[Lịch tuần + tiến độ] | [Chi tiêu][Chưa xếp lịch]
                     | [Ngày chọn / Tháng MM/YYYY]
                     | [Tổng ngày + Thêm khoản chi]
                     | [7 ô ngày, kéo đổi ngày]
                     | [Bảng 7 nhóm]
                     | hoặc [Thêm nhanh][ô tích / Xếp lịch]
                     |       [Đã xong thu gọn]
[Thông báo / Hoàn tác]
[Nhập nhanh]
```

Sidebar rộng cần khoảng 440–480 px để đủ 7 đích ngày; lịch giữ phần còn lại, không thu nhỏ vùng thao tác dưới 44 px. Mỗi đích Chi tiêu có thể hiển thị như ô trong lưới 7 cột với nội dung xuống dòng, tay cầm đủ lớn. Kiểm tra thật ở 1024; chỉnh nếu khó đọc.

Giữ service ngày/tuần/tab/nháp. Một form dùng chung, loại bản ghi tách khỏi tab đang xem để lịch và sidebar không lưu nhầm bảng. Calendar luôn có trên màn rộng, hẹp vẫn chỉ màn/tab hiện tại. Form đã mở giữ nguyên qua breakpoint, tab lưu trong service và URL hiện có. Không thêm thư viện.

Test trước/cùng: thêm nhanh/undo/nhóm Đã xong, sidebar/tab/ngày/tháng/7 đích, drag khoản chi, nháp mọi trường qua 1024, tab giữ nguyên; chạy lại toàn bộ ca cũ (chỉ chỉnh locator khi có thêm lịch/sidebar đồng thời). Axe toàn trang và ảnh 1024/1440 sáng/tối; thêm 390/768 theo 05. Năm lệnh đạt, budget ≤500 kB mới commit/tag.
