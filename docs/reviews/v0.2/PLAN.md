# v0.2 · Kế hoạch trước code

Giữ token 05, Be Vietnam Pro, chrome trung tính; không đổi lịch/sidebar. Bổ sung thanh thông báo cập nhật trung tính và trạng thái lưu trữ trong Cài đặt/Sao lưu. Focus thấy rõ, nút ≥44px, không animation mới.

```
[Có bản mới] [Tải lại]
[Nếu có nháp: Lưu hoặc bỏ thay đổi trước khi tải lại]
[Cài đặt / Sao lưu]
[Dữ liệu riêng thiết bị, không đồng bộ khi cài app]
[Lưu trữ: đã / chưa được giữ bền]
[Xuất JSON] [Chọn bản sao]
```

Icon SVG hình lịch bloc, số 7 đỏ biểu thị Chủ nhật, một đường ngăn, không gradient/mẫu mặc định; raster 192/512/maskable và Apple 180. Mọi màu sinh từ tokens.css, manifest sáng/tối riêng vì chuẩn manifest không có media query cho màu. Không thêm phông ngoài.

Kiểm thử production phục vụ thư mục build thật, kiểm headers/rewrite/CSP; service worker thật, offline/deep route/cache phông, dữ liệu IndexedDB sau update, thông báo không làm mất nháp. Vỏ cache prefetch mọi chunk/phông; không dataGroups, không mã truy cập DB trong worker. Test update dùng bản index thứ hai với hash ngsw đúng trên máy chủ thử, không mock SwUpdate.

Axe Cài đặt/thông báo sáng/tối và Lighthouse nếu chạy được. CAPTURE_REVIEW=1 chụp ảnh README; default kết quả ở test-results. Năm lệnh + budget ≤500 trước merge --no-ff/tag, không deploy/push thật.
