# Giao diện v0.2.2

Bố cục: `‹ [Tuần] › [Hôm nay] [Tự động] [Sáng] [Tối]`. Ở chiều rộng hẹp, nhóm chọn màu xuống dòng nguyên nhóm. Chữ Be Vietnam Pro và các token hiện có; không thêm màu, bóng, chuyển động hoặc thẻ. Trạng thái chọn dùng aria-pressed, nền ngày chọn và gạch chân. Tối thiểu 44px; focus dùng vòng có sẵn.

Kiểm tra ảnh 390/1440 × sáng/tối; axe toàn bộ các màn/form/thông báo với màu ép buộc và thiết bị màu đối nghịch. CAPTURE_REVIEW=1 mới ghi ảnh vào thư mục duyệt.

Đã xem cả bốn ảnh: 390px nhóm chọn màu xuống dòng ngay dưới Hôm nay, 1440px cùng hàng; không cắt chữ, không tràn ngang. Trạng thái Sáng/Tối có gạch chân và viền dày, đọc được khi không phân biệt màu. Bố cục giữ số ngày bloc và đường phân vùng; nút theo kiểu điều khiển hiện có, không thêm thẻ/bóng/gradient/chuyển động. Không cần sửa thêm sau khi xem ảnh.

Kiểm tra đầy đủ: lint đạt; 111 core, 5 Angular, 112 E2E đạt (gồm axe các màn/form/thông báo ép màu đối nghịch thiết bị và PWA). Build 476,52 kB, truyền 128,80 kB. Ảnh chụp CAPTURE_REVIEW=1: 390-light.png, 390-dark.png, 1440-light.png, 1440-dark.png. Ca chụp riêng 3/3 đạt.
