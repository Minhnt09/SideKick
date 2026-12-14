# Backup máy chủ và restore

## Lịch hiện hành từ 14/12/2026

Máy vận hành chạy systemd user timer `sidekick-backup.timer` lúc 02:23 giờ Việt Nam, chạy bù khi máy hoạt động lại. Kiểm tra với `systemctl --user list-timers sidekick-backup.timer`, xem kết quả bằng `journalctl --user -u sidekick-backup.service`. Chạy ngay bằng `systemctl --user start sidekick-backup.service`. Khi lỗi, dịch vụ thử lại sau 20 phút, tối đa 4 lần chạy trong 3 giờ.

Bản sao PostgreSQL gồm auth, public, private và extensions. Giữ 7 bản ngày, 4 bản tuần trong thư mục riêng tư của người vận hành và thêm bản mã hóa AES-256-GCM trong bucket riêng tư sidekick-archive-v1 trên Supabase. Tải lại, xác thực và đối chiếu trước khi dọn các bản cũ. Bucket dùng cùng dự án với database nên không độc lập khi tài khoản gặp sự cố.

Thư mục vận hành là `~/.local/share/sidekick-backups/`. Chìa giải mã là `~/.config/sidekick/backup.key`, cần giữ thêm ở kho bí mật độc lập. Không gửi khóa vào chat, Git, CI hoặc bucket. Khi khôi phục trên máy đã đăng nhập CLI, dùng hàm get(name) của bin/cloud.py ở chế độ chỉ tải xuống, sau đó kiểm tra bằng restore-drill.py như bên dưới. Không chạy đồng bộ ngược lên production. Timer phụ thuộc máy này, phiên Supabase CLI và dung lượng Storage.

## Phương án R2 bổ sung

Chưa có repository secrets. Workflow R2 chỉ chạy thủ công đến khi được cấu hình. Cấu hình gốc ngày 02/12/2026: GitHub Actions, lưu ngoài Supabase vào **Cloudflare R2**, giữ **7 bản ngày + 4 bản tuần**, báo lỗi bằng email GitHub Actions. Workflow: [backup.yml](../.github/workflows/backup.yml); chương trình: [daily.py](../scripts/backup/daily.py).

## Bật workflow

1. Tạo bucket R2 **private**, không bật public URL; tạo S3 API token chỉ có quyền đọc/ghi/xóa object trong bucket này. Dùng bucket riêng cho backup. Không cấu hình lifecycle xóa sớm hơn chính sách bên dưới; có thể bật dọn multipart upload chưa hoàn tất.
2. Trong repository GitHub → Settings → Secrets and variables → Actions, thêm các **repository secrets**:

   | Secret | Giá trị |
   | --- | --- |
   | `SUPABASE_DB_URL` | Connection string PostgreSQL của project cần backup; dùng session pooler cổng 5432 cho runner IPv4. URL-encode mật khẩu. Không dùng transaction pooler 6543. |
   | `R2_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` (hoặc endpoint theo jurisdiction của bucket) |
   | `R2_BUCKET` | Tên bucket private |
   | `R2_ACCESS_KEY_ID` | Access key của token R2 |
   | `R2_SECRET_ACCESS_KEY` | Secret key của token R2 |

3. Đưa workflow lên default branch. Vào Actions → **Optional R2 database backup** → **Run workflow**. Job thiếu secrets sẽ thất bại rõ ràng; không tự bỏ qua. Không đưa connection string, dump hay token vào Git, issue, log hoặc artifact CI.
4. Kiểm tra R2 có `sidekick-production/daily/YYYY-MM-DD.dump` và `sidekick-production/weekly/YYYY-Www.dump`. Job tải lại từng object mới để so SHA-256 trước khi dọn các bản cũ.
5. GitHub cá nhân → Settings → Notifications → Actions: bật **Email**, **Send notifications for failed workflows only**; xác nhận email hợp lệ. Với lịch chạy, thông báo gắn với người tạo/thay đổi lịch. Thử một lần bằng cách đặt `R2_BUCKET` thành một bucket không tồn tại, chạy thủ công, xác nhận email thất bại rồi khôi phục secret và chạy lại thành công. Không giả định email được bật sẵn.

Lịch `23 19 * * *` là **02:23 giờ Việt Nam hôm sau**; tên file dùng ngày UTC. Lịch GitHub có thể trễ; repository public không hoạt động lâu có thể bị tắt lịch. Email báo job thất bại không phát hiện được việc job không chạy. Kiểm tra mục Actions và tuổi bản backup ít nhất mỗi tuần; muốn phát hiện bỏ lịch tự động cần thêm bộ giám sát độc lập. Mục tiêu mất dữ liệu khoảng một ngày chỉ khi job chạy đều; RTO cần đo qua diễn tập, chưa có cam kết.

Giữ 7 **ngày backup thành công gần nhất**, 4 **tuần ISO thành công gần nhất**. Bản tuần là lần thành công đầu tiên của tuần; chạy lại cùng ngày thay bản ngày, không thay bản tuần. Các ngày lỗi không làm bản tốt cũ tự hết hạn. Chỉ xóa object đúng mẫu trong prefix của project, sau khi upload/kiểm tra thành công. Dùng prefix riêng nếu thêm môi trường khác.

## Phạm vi bản sao

Một `pg_dump --format=custom` tạo một snapshot nhất quán gồm `public`, `private`, `auth`, `extensions`: dữ liệu việc/chi tiêu/ghi chú, Auth, schema, RPC, RLS, quyền, revisions/tombstones và receipts. Client PostgreSQL 18; nếu server nâng major cao hơn phải nâng client. Script kiểm danh mục các bảng bắt buộc và đọc toàn bộ archive trước khi upload.

Không bao gồm file Supabase Storage, Edge Functions, cấu hình Auth/SMTP/OAuth/dashboard, secrets, mật khẩu database hay cluster roles. SideKick hiện dùng roles chuẩn Supabase; đích restore cần có các roles đó. Mã migration được giữ trong Git. Nếu bổ sung schema, custom role hay Storage, phải mở rộng backup trước khi dùng tính năng ấy. Dữ liệu chỉ có trên thiết bị và chưa đồng bộ không nằm trong dump máy chủ: vẫn cần JSON backup trong ứng dụng.

Dump chứa dữ liệu riêng tư và thông tin Auth nhạy cảm. R2 giữ bucket private, bảo vệ tài khoản quản trị và token; phân quyền tải backup như quyền truy cập database. Script không in nội dung dump hoặc stderr có thể chứa thông tin kết nối. GitHub runner xóa file tạm khi kết thúc; không upload dump thành Actions artifact.

## Thử restore ít nhất một lần

**Phải tải một bản từ R2 và thử restore ít nhất một lần trước khi coi backup là hoạt động.** Upload thành công và checksum đúng chưa chứng minh đăng nhập/đồng bộ phục hồi được.

Chuẩn bị máy tin cậy có Node/npm, Docker, Supabase CLI, PostgreSQL client 18, AWS CLI và repository. Bật Supabase local bằng `npx supabase start`. Đặt các biến AWS và `R2_ENDPOINT`/`R2_BUCKET` qua kho bí mật hoặc shell riêng; không lưu vào repo. Chọn object cụ thể từ R2:

```bash
umask 077
mkdir -p tmp/restore-drill
aws --endpoint-url "$R2_ENDPOINT" --region auto s3 cp \
  "s3://$R2_BUCKET/sidekick-production/daily/YYYY-MM-DD.dump" \
  tmp/restore-drill/backup.dump
python3 scripts/backup/restore-drill.py tmp/restore-drill/backup.dump
```

Script chỉ chấp nhận Supabase **localhost**, tạo database mới tên ngẫu nhiên, restore với `--exit-on-error`, kiểm số dòng và RLS, rồi xóa riêng database tạm trong `finally`. Không ghi lên project nguồn hoặc database local chính. Bỏ DEFAULT ACL của platform khi diễn tập; vẫn restore ACL trên bảng/RPC và policies. Chỉ chạy archive tin cậy của chính dự án. Báo cáo gồm checksum, số dòng và kết quả RLS, không chứa nội dung riêng tư. Xóa file dump local sau khi ghi nhận kết quả.

Sau bước này, cần một lần diễn tập trên **project Supabase riêng**: nguồn khác đích, phiên bản PostgreSQL/extensions tương thích; làm theo [hướng dẫn restore chính thức](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Archive custom có thể xuất schema/data bằng `pg_restore`; không chạy nguyên archive đè lên schema Auth đã tồn tại của project managed. Khôi phục roles/cấu hình và chọn đúng các mục schema/data theo hướng dẫn của nền tảng; không dùng `--clean` trên production. Kiểm đăng nhập hai tài khoản, dữ liệu/revision, receipts/retry, tombstones và cách ly RLS. Local drill không thay thế bước này.

Nếu sự cố thật: tạm dừng ghi, giữ bản sao trạng thái lỗi, restore vào đích mới và kiểm chứng trước khi đổi cấu hình app. Thiết bị còn outbox cần đối chiếu trước khi cho đồng bộ lại; không xóa IndexedDB hàng loạt. Ghi thời điểm snapshot, thời gian restore, commit/config nguồn và kết quả để đo RPO/RTO thực tế.

Tham khảo: [Supabase backup Free/off-site](https://supabase.com/docs/guides/platform/backups), [R2 với AWS CLI](https://developers.cloudflare.com/r2/examples/aws/aws-cli/), [GitHub Actions notifications](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs).
