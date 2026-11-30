# Phase-4c · Kế hoạch trước code

Giữ token 05, Be Vietnam Pro 14/20, tiêu đề 24/32, chữ phụ 12/16. Dùng đường ngăn vùng; không tạo bộ thẻ/bóng/gradient mới. Bảng tổng có 7 hàng kể cả 0, không dùng màu phân nhóm chi tiêu mới.

```
Rộng: [7 ô Chi tiêu của tuần]
      [Bảng nhóm tháng ngày chọn | Số tiền]
      [Tổng ngày / tháng] [+ Thêm khoản chi] [form / danh sách]
Hẹp:  [Tổng ngày / tháng] [+ Thêm khoản chi]
      [Danh sách ngày] [Bảng 7 nhóm của tháng]

Note rộng: [Tìm / + Ghi chú / danh sách] | [Trình soạn]
Note hẹp:  [Danh sách] -> [Trình soạn toàn màn hình]
Rời nháp:  [Lưu] [Bỏ thay đổi] [Tiếp tục sửa]
```

02 §11 trước sửa: điều hướng/giữ ngày tuần đã có; CRUD, tìm không dấu, Hoàn tác, ẩn Nhập nhanh đã có. Chưa đúng hai vùng/toàn màn hình; thiếu preview/time; tìm trống dùng câu chung; xóa chưa trong menu; đổi ghi chú chưa chặn nháp. Hoàn thiện toàn bộ, giữ Lưu thay đổi theo 05 và tên hành động hiện tại.

Test cùng triển khai: tổng thuần core + Dexie sửa/đổi ngày/xóa/undo, tuần hai tháng/0 khoản; e2e vị trí bảng/tháng khi đổi tuần, focus+scroll+không NG0956, Note mọi luồng gồm lỗi giữ nháp/rời form. Audit mọi @for dùng khóa nguyên thủy hoặc id ổn định. Giữ 56 ca parser.

Chụp 390/1440 × sáng/tối (thêm 768 theo quy trình 05), Note danh sách/editor/nháp và Chi tiêu có số liệu; axe không tắt rule. Tự soát chữ Việt, focus, reduced motion, token. Năm lệnh đạt trước commit/tag; không sửa đặc tả, merge hoặc push.
