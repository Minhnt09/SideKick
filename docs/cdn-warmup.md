# Làm nóng CDN production

Workflow **Warm production CDN** nhận trạng thái thành công của Vercel cho commit hiện tại trên `main`. Khi cần chạy lại, chọn Actions → Warm production CDN → Run workflow → main. Preview không làm nóng production. Nếu Vercel không gửi commit status, chẳng hạn khi đổi alias thủ công, dùng cách chạy lại này.

Hàm `/api/warm-cdn` đặt tại Hong Kong. Hàm chỉ chấp nhận POST với GitHub OIDC của workflow này, đúng repository, nhánh và SHA production. Không cần lưu khóa dùng chung. Không chuyển tiếp token sang các yêu cầu tĩnh. Khi chuyển repository, tên miền hoặc đổi tên workflow, cập nhật cả điều kiện xác thực và kiểm thử.

Hàm đọc danh sách tệp từ `ngsw.json`, giới hạn sáu yêu cầu cùng lúc và đối chiếu nội dung với hash của Angular. Lượt thứ nhất đếm tài nguyên ứng dụng, trang gốc và worker. Lượt xác minh tính thêm `ngsw.json`. Xem `first`, `verified`, `regions` và `elapsedMs` trong log. Nếu còn tệp chưa HIT, workflow thử lại tối đa hai lần. Khi thêm loại tài nguyên, cập nhật danh sách đường dẫn cho phép trong `scripts/cdn-cache.mjs`. Không thêm API hoặc cấu hình tài khoản.

Cache có phạm vi theo vùng, có thể bị loại bỏ và không bảo đảm bao phủ mọi mạng. Việc này chạy sau phát hành, không chặn lượt truy cập sớm hơn workflow. Trạng thái ngoại tuyến vẫn do thiết bị tự xác nhận. Khi điều tra, ghi lại vùng của `x-vercel-id`, `x-vercel-cache` và số đo từ Chẩn đoán PWA.
