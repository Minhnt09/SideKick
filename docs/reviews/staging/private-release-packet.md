# Gói chuẩn bị phát hành riêng qua email · 01/12/2026

**Trạng thái: chốt phần source/Preview; chưa đủ đầu vào để duyệt hoặc ghi Production.** Chủ dự án hoãn thử iPhone vì Preview còn yêu cầu đăng nhập Vercel và yêu cầu tiếp tục các phần độc lập. Không yêu cầu thử lại iPhone trong bước hiện tại. Kết quả thiết bị thật vẫn là chưa kiểm chứng; Playwright không thay cho nghiệm thu thiết bị thật.

## Phiên bản đã chọn

- Mốc Git cục bộ: `release/20261201-email-preview`, commit `6619e3690d26bf7ae6bae3033cb65edcfe567594`. Không đổi branch/index đang làm việc, không push.
- Digest source app: `c375ee93b932e62452859616102d4c00aae606a1ae06652ab790d8d26ce9a007`. [Manifest](guest-source-manifest.json).
- Gói dựng lại: `tmp/releases/guest-preview-c375ee93b932e624.tar.gz`, SHA-256 `4de0fa95a96b05dc05ac466415bcbaa3073e1adf6389b816968fabc971c780d3`. Đã đối chiếu đủ 94 tệp app và ba migration trong archive; mã triển khai hiện tại vẫn khớp Preview.
- Preview nghiệm thu: https://sidekick-7e4zl24k9-minh-nt.vercel.app, deployment `dpl_HuZmEPnvZTYvuqh3AmLoqSd3v4Kf`, Supabase staging `fcnosvzmzwtqlufpbelr`.
- [12/12 ca hosted](guest-preview-acceptance.json) và [các bộ kiểm thử local/API](guest-validation.json) được dùng lại vì source/cấu hình liên quan không đổi. Không deploy lại chỉ để cập nhật tài liệu.

## Đích phát hành và phần còn thiếu

| Trường | Giá trị hiện có / bước tiếp theo |
| --- | --- |
| Vercel | Project `sidekick`, ID `prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X`, team `minh-nt` |
| URL chính | Giữ https://sidekick-vn.vercel.app |
| Supabase production | **Chưa được chọn/xác nhận.** Danh sách được cấp quyền hiện có `sidekick-staging` và `fc-chep-chep`; không tự dùng project khác hoặc staging làm production |
| Tài khoản chủ | **Chờ email chủ.** Không tự đặt mật khẩu hoặc suy ra từ tài khoản CLI |
| SMTP / hộp thư thử | **Chờ cấu hình và quyền gửi đến hộp thư thử.** Secret đặt tại Supabase; chưa gửi email thật |
| Đăng ký / Google | `registration=private`, signup server đóng, Google tắt |
| Backup trước ghi | Chờ kiểm tra schema/data và khả năng backup của đúng production. Restore hosted riêng/cảnh báo thực nhận hoãn sang mốc sau |
| Quyền ghi Production | Chưa được duyệt. Gói duyệt cuối phải có target và kết quả đọc/dry-run thực tế |

## Migration đã khóa

| File | SHA-256 |
| --- | --- |
| `202611300001_accounts.sql` | `e587d82add4a68eec183fd8c60bbfc4c012bd872b738a50fe707911bf83ca7ba` |
| `202611300002_sync_controls.sql` | `7a977415c6b32ca51f058943c914c56c44252b7baba14f8d0db1d2dcaefa1809` |
| `202612010003_oauth_reauthentication.sql` | `dc66ed7cec49c68de50c6894a212b841ee68ca8748151e1cb5c8ed64f145e24a` |

Dry-run mới trên **staging** báo up-to-date, không còn migration chờ. Đây không phải dry-run Production. Khi có target Production, chỉ chạy đọc metadata/ledger/Auth/số lượng dữ liệu và dry-run trên đúng ref đã xác nhận; nếu schema hoặc dữ liệu hiện hữu khác dự kiến thì lập phương án bảo toàn trước khi xin quyền ghi.

## Thứ tự triển khai đã chuẩn bị

1. **Đọc production trước khi thay đổi.** Xác nhận tên/ref/project riêng; lưu ledger, schema, ràng buộc/RLS, số lượng dữ liệu, Auth/SMTP, signup và khả năng backup/PITR. Đối chiếu alias Vercel và baseline ngay trước triển khai.
2. **Chốt sao lưu.** Nếu có dữ liệu trên server, chuẩn bị backup và nơi giữ được cấp quyền trước ghi; không reset hoặc restore đè nguồn. Bản Production hiện tại lưu dữ liệu trên trình duyệt: giữ DB cũ, giữ deployment quay lại và yêu cầu có JSON v1 gốc được lưu an toàn trước chuyển dữ liệu thật. Không thu thập hoặc nhập dữ liệu cá nhân trong smoke test.
3. **Chuẩn bị artifact production riêng.** Dùng đúng mã nguồn đã khóa, tạo config `environment=production`, `registration=private`, publishable key của đúng project mới, Google tắt và CSP đúng origin production. Chốt digest artifact riêng; không promote nguyên package staging hoặc dùng khóa staging cho URL chính.
4. **Trình gói duyệt lần ghi đầu.** Liệt kê migration thực sự còn thiếu từ dry-run, thay đổi Auth/CSP/redirect/SMTP được chọn, cách tạo tài khoản chủ qua luồng email, user fixture cần tạo/dọn, deploy lên project/alias hiện có và phạm vi rollback. Chỉ thực hiện các ghi Production sau khi chủ dự án duyệt gói cụ thể này.
5. **Smoke test dữ liệu giả.** Đối chiếu URL/config/CSP/app shell/ref; khách thấy màn trống và menu; login qua email, tạo đủ bốn nhóm, đồng bộ và đọc lại từ context trống; kiểm tra A/B và logout; dọn đúng fixture. Giữ signup server đóng. Recovery phải có bằng chứng nhận email hosted khi SMTP/hộp thư đã được phép.
6. **Chuyển dữ liệu thật ở lần xác nhận riêng.** Sau smoke test đạt, xem trước JSON v1, đối chiếu bốn nhóm/ID/ngày/giờ/VND/Note, nhập đúng tài khoản chủ, chờ đồng bộ và xuất lại từ trình duyệt trống. Không xóa DB/bản JSON cũ trước khi chủ dự án xác nhận đối chiếu xong.

## Quay lại và điều kiện dừng

Baseline đang phục vụ URL chính: `dpl_9brqZgqTDkD4iRmtoTNQ8iSQEFX9`. [Đối chiếu mới nhất](guest-production-unchanged.json) xác nhận deployment/alias và bảo vệ project giữ nguyên.

Nếu smoke test có lỗi chặn đường dùng chính, dùng deployment baseline để rollback trong phạm vi gói đã duyệt. Cú pháp đã chuẩn bị ở tài liệu 08; kiểm lại CLI/deployment ngay trước chạy. Rollback frontend không đảo migration hoặc xóa database. Giữ backup và dữ liệu; nếu cần chỉ đọc, chỉ dùng controls của đúng project và đúng quyền đã được duyệt.

Chưa có target production thì không chạy migration, không tạo user chủ/fixture trên production, không bật SMTP hoặc gửi email thật, không deploy `--prod`, không đổi alias và không mở signup. Lượt này chỉ chốt phần chuẩn bị có thể kiểm chứng.

## Mốc và đầu vào kế tiếp

- **Dùng riêng:** source/Preview đã chốt. iPhone hoãn theo chủ dự án; nhận định rủi ro thiết bị thật vẫn phải được ghi khi duyệt phát hành. Chờ ref production, email chủ và SMTP/hộp thư thử để hoàn thiện gói duyệt cuối.
- **Mời thử:** hoãn sau mốc riêng; chưa có danh sách/người nhận được duyệt.
- **Công khai:** hoãn; Google, restore hosted riêng, lịch cảnh báo/đích thực nhận và duyệt signup thuộc mốc sau.

[Bằng chứng kiểm tra lượt chốt](private-closeout-audit.json). Đây là danh sách phụ thuộc đã biết, không phải một yêu cầu duyệt Production khi target còn thiếu.
