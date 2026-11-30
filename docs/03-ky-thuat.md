# SideKick — Tài liệu kỹ thuật

Khớp với [01-y-tuong.md](01-y-tuong.md) và [02-design.md](02-design.md). Nguyên tắc: làm đủ để chạy tốt, không over-engineering; bản đầu **không cần backend**.

## 1. Phạm vi đã chốt

| Vấn đề | Quyết định |
|---|---|
| Phạm vi bản đầu | Có ô nhập nhanh tiếng Việt chạy theo **quy tắc**, chỉ hiểu các mẫu câu ở mục 8. LLM thuộc bản sau |
| Note | Trang riêng cho ghi chú văn bản, tạo/sửa/tìm/xóa và Hoàn tác khi tạo, sửa hoặc xóa |
| Bố cục theo chiều rộng | Dưới 1024 CSS px dùng bố cục gọn với lịch một ngày, thanh chọn ngày và các tab Lịch, Chưa xếp lịch, Chi tiêu, Note. Từ 1024 CSS px trở lên dùng bố cục rộng với lịch tuần. Chế độ 3 ngày và lịch tháng để sau |
| Giờ hợp lệ | Một quy tắc 00:00–24:00 cho form, kéo thả và nhập nhanh; lưới cuộn mặc định tới 06:00; với việc qua nửa đêm, form gợi ý người dùng tạo hai Task riêng thủ công (đến 24:00 và từ 00:00 hôm sau) |
| Khi nào lưu | Lệnh theo mẫu rõ thì lưu ngay + Hoàn tác; lệnh mơ hồ thì hỏi lại; khi có LLM thì xem trước rồi mới áp dụng |

## 2. Công nghệ

| Lớp | Lựa chọn | Ghi chú |
|---|---|---|
| Framework | Angular + TypeScript | Angular CLI, standalone components |
| Giao diện | Tailwind CSS | |
| Kéo thả | Chưa chọn thư viện | So sánh Angular CDK Drag-Drop và Pointer Events tự viết ở giai đoạn 3. Mọi thao tác kéo có form thay thế |
| Lưới lịch | Tự dựng | |
| Dữ liệu | **Dexie (IndexedDB) là nguồn dữ liệu chính** | |
| Trạng thái giao diện | Angular signals | Giữ tuần đang xem, `selectedDate`, form đang mở và thông báo |
| Ngày giờ | date-fns | |
| Kiểm tra dữ liệu | Zod | Dùng cho nhập nhanh và file sao lưu |
| Test | Vitest, Playwright | Vitest chạy logic TypeScript độc lập với Angular. Playwright chạy E2E trên trình duyệt |
| Deploy | Vercel | |
| Bản sau | Thư viện biểu đồ chọn sau, `/api/parse` (LLM), Supabase (đồng bộ) | Chưa làm ở bản đầu |

## 3. Kiến trúc bản đầu

```
UI Angular (Lịch, Chưa xếp lịch, Chi tiêu, Note, Nhập nhanh, Sao lưu)
        │ gọi
        ▼
   Service Angular
        │ chuyển tiếp
        ▼
   Bộ thao tác dùng chung (operations)
        │ transaction + ghi lịch sử Hoàn tác
        ▼
   Dexie (IndexedDB)
```

- Logic của `db`, `operations`, `backup`, `parser` và `lib` nằm trong `src/core`, ngoài lớp Angular, và không import `@angular/*`. Kiểm thử trực tiếp các module TypeScript này bằng Vitest. Service Angular trong `src/app` chỉ bọc các module đó để kết nối với giao diện. Form, kéo thả và Nhập nhanh cùng gọi bộ thao tác dùng chung để áp dụng cùng quy tắc ghi và Hoàn tác.
- Angular signals giữ trạng thái giao diện. Dexie là nguồn dữ liệu nghiệp vụ. Service Angular đưa kết quả `liveQuery` qua `from()` của RxJS rồi qua `toSignal()` của `@angular/core/rxjs-interop` để giao diện cập nhật khi dữ liệu đổi, kể cả từ tab khác trong cùng trình duyệt. Trạng thái giao diện và Hoàn tác riêng theo từng tab.

## 4. Mô hình dữ liệu

```ts
type Task = {                    // một bản ghi dùng cho cả lịch và Chưa xếp lịch
  id: string;
  title: string;
  date?: string;                 // 'YYYY-MM-DD'; không có = chưa xếp lịch
  start?: number;                // phút từ 00:00 (0–1439)
  end?: number;                  // start < end ≤ 1440
  status: 'todo' | 'done';
  color: 'blue' | 'green' | 'orange' | 'purple' | 'cyan' | 'slate';
  description?: string;
  createdBy: 'manual' | 'quick';
  createdAt: string;            // ISO 8601 UTC
  updatedAt: string;            // ISO 8601 UTC
  rev: number;                   // số nguyên dương, dùng để kiểm tra Hoàn tác
};

type Expense = {
  id: string;
  date: string;
  text: string;
  amount: number;                // số nguyên VND
  category: 'food' | 'transport' | 'shopping' | 'bills' | 'fun' | 'health' | 'other';
  createdBy: 'manual' | 'quick';
  createdAt: string;            // ISO 8601 UTC
  updatedAt: string;            // ISO 8601 UTC
  rev: number;                   // số nguyên dương, dùng để kiểm tra Hoàn tác
};

type Note = {
  id: string;
  title: string;
  body: string;                 // văn bản thuần nhiều dòng
  createdAt: string;            // ISO 8601 UTC
  updatedAt: string;            // ISO 8601 UTC
  rev: number;                   // số nguyên dương, dùng để kiểm tra Hoàn tác
};
```

Việc chưa xếp lịch và việc trên lịch là **cùng một bản ghi**: xếp lịch chỉ là gán `date`, `start`, `end`; không sao chép giữa hai bảng, tên và trạng thái được giữ nguyên.

Bảng Dexie: `tasks` (index `date`, `status`), `expenses` (index `date`), `notes` (index `updatedAt`), `settings`.

- Task có đủ cả `date/start/end` hoặc thiếu cả ba. Dùng khoảng ngày theo tuần thứ Hai–Chủ nhật để truy vấn lịch. Các việc chưa xếp lịch có thể lọc từ tập việc vì ngày thiếu không nằm trong index.
- Zod kiểm tra sau khi trim: tên Task và nội dung khoản chi dài 1–120 ký tự, mô tả Task tối đa 2.000 ký tự, `amount` là số nguyên VND từ 1 đến 999.999.999. `date` phải là ngày tồn tại trong lịch theo đúng `YYYY-MM-DD`; từ chối ngày như 2026-02-30. Áp dụng cho form, Nhập nhanh và nhập bản sao.
- Task mặc định màu `blue`. Zod chỉ nhận sáu khóa màu trong kiểu Task. Mỗi khóa ánh xạ sang bộ nền, chữ và viền ở cả hai chế độ theo [bảng màu khối việc](05-design-direction.md#6-bảng-màu-khối-việc).
- Schema Zod dùng chung cho thao tác và nhập file. Tiêu đề Note sau khi trim dài từ 1 đến 120 ký tự, nội dung tối đa 50.000 ký tự và có thể rỗng. Render dưới dạng văn bản thuần, giữ xuống dòng. Tìm chuỗi con trong tiêu đề hoặc nội dung bằng cách chuẩn hóa cả từ khóa lẫn dữ liệu sang chữ thường, bỏ dấu và chuyển đ → d. Lọc trong bộ nhớ. Sắp xếp theo `updatedAt` giảm dần, dùng `id` để ổn định khi đồng thời điểm.

## 5. Thao tác và Hoàn tác

| Thao tác | Việc làm |
|---|---|
| `createTask`, `updateTask`, `moveTask`, `resizeTask`, `deleteTask`, `toggleDone`, `scheduleTask`, `unscheduleTask` | Việc và Chưa xếp lịch |
| `createExpense`, `updateExpense`, `moveExpense`, `deleteExpense` | Chi tiêu (`updateExpense` sửa nội dung, ngày, số tiền, nhóm) |
| `createNote`, `updateNote`, `deleteNote` | Ghi chú |
| `applyBatch(list)` | Nhiều thay đổi từ một lệnh |

- `unscheduleTask(id)` loại bỏ cả `date/start/end` trong cùng một transaction, giữ nguyên ID, tên, trạng thái và các trường nội dung. Dùng cơ chế Hoàn tác chung để khôi phục lịch cũ. Danh sách Chưa xếp lịch chỉ lấy Task không có ngày và đưa trạng thái `done` vào nhóm **Đã xong** mặc định thu gọn. Bỏ tích đưa việc về nhóm đang làm.
- Mỗi lần thay đổi chạy trong **một transaction** Dexie. Câu "ăn cơm 40k, uống nước 50k" lưu cả hai khoản cùng lúc.
- Mỗi thao tác tay hoặc lệnh Nhập nhanh ghi thành công vào Task, Expense hoặc Note sinh một **mục Hoàn tác** có `id` và hiện nút Hoàn tác trong thông báo. Nút gắn với `id` của thay đổi vừa báo. Một lệnh nhiều khoản đảo cả nhóm bằng một lần bấm. Với thao tác tạo hoặc sửa, so sánh `rev` hiện tại với `rev` sau thao tác. Với thao tác xóa, chỉ khôi phục nếu ID hiện không tồn tại, rồi lưu với `rev` bằng bản trước khi xóa cộng 1. Dùng ID mới cho mỗi lần tạo. Nếu một mục của cả nhóm xung đột, vô hiệu nút và giải thích. Kiểm tra và hoàn tác trong cùng transaction. Khi tạo, đặt `rev = 1` và ghi `createdAt`. Mỗi lần cập nhật, kể cả Hoàn tác cập nhật, tăng `rev` thêm 1 từ giá trị hiện tại trong transaction. Giữ `createdAt` khi sửa. `updatedAt` chỉ dùng để hiển thị và sắp xếp.
- Trong `settings`, giữ phiên bản dữ liệu cục bộ `dataRev` và phiên bản của lần khôi phục gần nhất `lastRestoreRev`, ban đầu cùng bằng 0. Mỗi transaction ghi vào ba bảng nghiệp vụ, kể cả Hoàn tác, tăng `dataRev` một lần trong cùng transaction. Mục Hoàn tác giữ `dataRev` sau thao tác. Trước khi kiểm tra `rev` của bản ghi hoặc ID đã xóa, kiểm tra trong transaction rằng phiên bản của mục Hoàn tác từ `lastRestoreRev` trở đi. Mục cũ hơn bị vô hiệu ở mọi tab, kể cả khi bản nhập có cùng ID và `rev` hoặc ID của mục đã xóa vẫn vắng mặt.
- Giữ khoảng 20 mục gần nhất trong bộ nhớ của tab hiện tại. Tải lại trang hoặc khôi phục thành công sẽ xóa lịch sử Hoàn tác.
- Khi lưu lỗi: hiện lỗi, **giữ nguyên nội dung form**, cho thử lại.

## 6. Quy tắc ngày giờ (dùng chung mọi đường nhập)

| Mục | Quy tắc |
|---|---|
| Múi giờ | Giờ địa phương của thiết bị. Ngày và phút trên lịch giữ nguyên khi đổi múi giờ, còn “hôm nay” thay đổi theo thiết bị. |
| Ngày tương đối và ngày dạng số | “Hôm nay”, “mai”, “hôm qua” và “mốt” tính theo ngày địa phương của thiết bị. Ngày dạng ngày/tháng hoặc ngày/tháng/năm phải tồn tại trong lịch. Nếu thiếu năm, dùng năm hiện tại |
| "Thứ N" và "CN" | Mặc định **ngày tương ứng sắp tới, tính cả hôm nay**. Nếu hôm nay đúng ngày đó, vẫn lưu hôm nay kể cả khi giờ đã qua. Thông báo hiện ngày cụ thể và có Hoàn tác. Nếu câu dùng “tuần này”, “tuần sau” hoặc “tuần trước” để chỉ một tuần, yêu cầu nhập ngày cụ thể và giữ nguyên câu để sửa |
| Giờ hợp lệ | `0 ≤ start < end ≤ 1440` ở form, kéo thả và nhập nhanh |
| Trường giờ trong form | Dùng điều khiển tự làm hoặc ô văn bản `HH:mm` có kiểm tra. Nhập và hiển thị theo hệ 24 giờ, không có AM/PM dù thiết bị dùng hệ 12 giờ. Không dùng `<input type="time">` gốc vì nó phụ thuộc định dạng thiết bị và không nhận `24:00` |
| Kiểm tra và lưu giờ từ form | Dùng hàm TypeScript trong `src/core/lib` để chuyển `HH:mm` thành số phút nguyên. Giờ bắt đầu từ `00:00` đến `23:59`. Giờ kết thúc nhận thêm đúng `24:00`, lưu là `1440` trên cùng ngày. Kiểm tra `start < end` trước khi ghi. Với dữ liệu sai, báo lỗi và giữ nguyên nội dung form |
| Qua nửa đêm | App không tự tách. Form chỉ gợi ý người dùng tạo hai Task riêng: một Task đến 24:00 và một Task từ 00:00 ngày hôm sau. Nhập nhanh gặp yêu cầu qua ngày thì báo và chưa lưu |
| Sáng | Giữ nguyên giờ |
| Trưa | 10–12h giữ nguyên, 1–3h cộng 12 |
| Chiều/tối | Giờ từ 1 đến 11 cộng 12, giờ 12–23 giữ nguyên, riêng “12h tối” hỏi lại |
| Đêm | 9–11h cộng 12, 1–5h giữ nguyên |
| Từ chỉ buổi ngoài các khoảng trên | Hỏi lại nếu gặp “trưa” hoặc “đêm” ngoài các khoảng đã định nghĩa |
| Giờ kết thúc thiếu buổi | Với giờ kết thúc có thể suy theo buổi, dùng buổi được nêu ở giờ bắt đầu nếu cách đọc hợp lệ và kết thúc sau giờ bắt đầu. Ví dụ “3h chiều họp đến 5h” là 15:00–17:00, còn “sáng 7h … đến 10h” kết thúc lúc 10:00. Giữ cách đọc trực tiếp của giờ rõ theo hệ 24 giờ. Nếu vẫn mơ hồ hoặc giờ kết thúc suy ra không sau giờ bắt đầu, hỏi lại |
| Không có giờ kết thúc | Form và Nhập nhanh dùng `end = min(start + 60, 1440)`. Sau khi lưu, thông báo hiện giờ thực kèm Hoàn tác. |
| Cách đọc giờ đặc biệt | “24h” = 24:00, chỉ hợp lệ ở giờ kết thúc. “12h trưa” = 12:00. “12h đêm” và “12h tối” hỏi lại ngày và giờ trước khi lưu. |
| Ngữ cảnh "ngày đang xem" trong câu lệnh | Bản đầu **không dùng**; khi thêm LLM, hợp đồng `/api/parse` thêm trường `viewing` để truyền nhất quán |

## 7. Giao diện và kéo thả

| Mục | Quy định |
|---|---|
| Bố cục | Dưới 1024 CSS px dùng lịch một ngày. Từ 1024 CSS px trở lên dùng lịch tuần với 7 cột ngày |
| Chuyển bố cục khi đang dùng | Khi chiều rộng đi qua mốc 1024 CSS px theo một trong hai hướng, giữ nguyên tuần đang xem, `selectedDate` và form đang mở cùng các giá trị chưa lưu. Chỉ đổi cách hiển thị, không chạy lại quy tắc chọn ngày lúc mở lịch hoặc chuyển tuần |
| Lưới | 00:00–24:00, 48px/giờ, cuộn mặc định tới 06:00 |
| Kéo | Làm tròn 15 phút; giữ nguyên thời lượng khi dời và kẹp giờ bắt đầu trong `[0, 1440 - duration]`; khi resize, giờ kết thúc phải sau `start` và tối đa 1440; thả xong mới ghi vào Dexie. Trong lịch tuần, kéo để đổi giờ hoặc ngày. Trong lịch một ngày, kéo để đổi giờ và dùng form để đổi ngày |
| Cảm ứng | Giữ thao tác vuốt để cuộn lưới, kể cả trong lịch tuần trên iPad xoay ngang. Khi chọn giải pháp kéo thả ở giai đoạn 3, so sánh nhấn giữ khoảng 150 ms rồi kéo với dùng tay cầm kéo riêng. Có form thay thế |
| Tích xong | Ô tích chỉ có trên khối ≥ 44px; khối ngắn hơn mở chi tiết để tích |
| Tạo việc | Nhấp ô trống mở form, chỉ tạo khi Lưu |
| Khối ngắn | Chiều cao render tối thiểu 20px, dùng thời gian thực để xếp việc và ghi dữ liệu. Khối sát cuối ngày vẫn mở được từ danh sách |
| Danh sách việc của ngày | Dưới lưới lịch một ngày, mở từ tiêu đề ngày trong lịch tuần. Hàng tối thiểu 44px, mở chi tiết khi bấm |
| Trùng giờ | Cụm trùng gồm các việc trong một ngày nối nhau qua các khoảng chồng lấn thực, không tính hai khoảng chỉ chạm đầu mút. Xét theo giờ bắt đầu tăng dần, giờ kết thúc giảm dần và ID để ổn định khi bằng nhau. Gán vào cột còn trống, tái sử dụng cột ngay khi việc trước đã kết thúc. Hiện tối đa 3 cột việc trong lịch tuần và 2 trong lịch một ngày. Việc không còn cột được tính vào nhãn **+N việc** ở góc cụm. Nhãn không chiếm cột và bấm để mở danh sách ngày |
| `selectedDate` | Khi mở hoặc đổi tuần, chọn hôm nay nếu thuộc tuần đó, nếu không chọn thứ Hai. Trong lịch tuần, bấm tiêu đề cột để chọn. Trong lịch một ngày, đây là ngày đang hiện. Giữ khi chuyển giữa Lịch và Note |
| Bố cục gọn | Thanh tab cố định. Nút Nhập nhanh mở thanh nhập phía trên bàn phím. Ẩn cả nút lẫn thanh khi ở Note |
| Tiến độ | Đếm `done / tổng` các việc có lịch trong **tuần đang xem**. Chỉ hiện “Đã xong mọi việc trong tuần này” khi tổng > 0 và số đã xong bằng tổng |
| Chi tiêu | Bố cục rộng hiện đủ 7 ô ngày của tuần đang xem, kể cả ô rỗng nhận kéo thả. Bảng tổng theo nhóm nằm dưới các ô ngày ở bố cục rộng và dưới danh sách ngày ở bố cục gọn |
| Thêm khoản chi bằng tay | Nút **+ Thêm khoản chi** cạnh tổng ngày. Form tạo điền sẵn `selectedDate` và nhóm **Khác**, cho đổi nhóm trước khi lưu |
| Tổng chi | Tổng "Ngày đang chọn" lấy đúng `selectedDate`. Tổng "Tháng MM/YYYY" lấy theo tháng chứa ngày này, kể cả khi tuần đi qua hai tháng |

Chốt cách kéo thả ở giai đoạn 3. So sánh Angular CDK Drag-Drop với Pointer Events tự viết bằng cùng một thử nghiệm nhỏ. Kiểm tra kéo việc theo bước 15 phút, kéo mép dưới để đổi thời lượng, kéo khoản chi sang ngày khác và cuộn trên màn hình cảm ứng. Với CDK, đánh giá phần có thể dùng trực tiếp và phần phải bổ sung cho lưới giờ. Với Pointer Events, đánh giá công xử lý chuột, cảm ứng, cuộn và hủy thao tác. Giữ form làm đường thay thế cho cả hai phương án.

## 8. Nhập nhanh theo quy tắc

### 8.1 Mẫu câu được hỗ trợ ở bản đầu

| Ý định | Mẫu | Ví dụ |
|---|---|---|
| Việc có giờ | `[lời dẫn] <buổi? + giờ hoặc giờ + buổi?> [ngày] <tên> [đến <giờ có thể kèm buổi>]` | "Tạo 1 lịch cho tôi vào sáng 7h thứ 7 đi học đến 10h" |
| Việc chưa có giờ | `thêm việc <tên>` khi câu không có giờ | "Thêm việc gửi báo giá" |
| Chi tiêu | Lời dẫn và ngày tùy chọn. Mỗi khoản theo dạng `<nội dung> <số>[đơn vị]` hoặc `<số><đơn vị> <nội dung>` | "Hôm nay ăn cơm 40k, uống nước 50k" |
| Tích xong | `đánh dấu xong <tên>` | "Đánh dấu xong họp nhóm" |

Bỏ từ đệm trong lời dẫn như “1”, “cho tôi”, “vào”, “tôi tiêu” hoặc “tiêu”, giữ nguyên nội dung công việc và số lượng trong khoản chi. Đơn vị tiền nhận `k`, `nghìn`, `tr`, `đ`. Nếu số tiền đứng trước nội dung, đơn vị là bắt buộc. Với “thêm việc”, ưu tiên mẫu có giờ nếu câu chứa giờ. Chấp nhận tên đứng trước giờ sau lời dẫn, ví dụ “Thêm việc họp nhóm 3h chiều”. Thiếu ngày trong câu tạo việc có giờ hoặc ghi chi tiêu thì dùng hôm nay theo giờ thiết bị. Việc chưa xếp lịch thiếu cả ngày, giờ bắt đầu và giờ kết thúc. Nếu giờ mơ hồ, hỏi lại.

### 8.2 Phân loại và các trường hợp phải hỏi lại

| Tình huống | Xử lý |
|---|---|
| Câu có **cả** giờ **lẫn** tiền ("7h ăn sáng hết 40k") | Hiện hai nút **Thêm việc** và **Ghi chi tiêu**. Trước khi chọn, chưa ghi dữ liệu. Khi phân tích theo ý định đã chọn, bỏ phần ghi giá tiền đối với việc hoặc phần chỉ giờ đối với khoản chi. Giữ tên hoặc nội dung và ngày nếu có. Chỉ lưu khi đủ dữ liệu |
| Có giờ, không có tiền | Chỉ tạo việc khi khớp mẫu ở mục 8.1 |
| Có tiền, không có giờ | Chỉ ghi chi khi từng khoản khớp mẫu ở mục 8.1; gán nhóm theo mục 8.3, thiếu ngày thì dùng hôm nay |
| Số có dấu thập phân ("25,5k", "25.5k") | Nhận nhóm nghìn đúng dạng như `1.500.000` trước khi xét dấu thập phân. Dấu `,` hoặc `.` giữa hai chữ số kèm đơn vị có thể là dấu thập phân (25.500đ). Quy đổi theo đơn vị rồi kiểm tra số nguyên VND. Nếu còn phần lẻ dưới 1 đồng, yêu cầu sửa số tiền và chưa lưu |
| Tiền không có đơn vị | Số nguyên ở vị trí số tiền cuối khoản, từ 1.000 trở lên, hiểu là VND. Dưới 1.000 thì hỏi lại. Số trong nội dung như “2 bút” là số lượng. “Mua 2 bút 20k” lưu khoản 20.000đ. |
| Tách nhiều khoản | Nhận diện số tiền hoàn chỉnh trước. Giữ dấu phẩy trong “25,5k”. Với dấu phẩy phân cách, kiểm tra mọi khoản, kể cả phần chưa có số tiền. Với “và”, tách khi có dấu hiệu bắt đầu hoặc kết thúc một khoản, tránh tách tên ghép. Với “Ăn cơm 40k, uống nước”, báo thiếu số tiền khoản thứ hai và giữ cả câu để sửa, chưa lưu khoản nào |
| "Đánh dấu xong" | So khớp toàn bộ tên sau khi trim, chuyển chữ thường, bỏ dấu và chuyển đ → d. Nếu nhiều việc khớp, hiện danh sách kèm ngày giờ hoặc nhãn **Chưa xếp lịch** để chọn |
| "Thứ N" khi thiếu ngữ cảnh | Dùng quy tắc mục 6 và hiển thị ngày cụ thể |
| Không khớp mẫu nào | Báo chưa hiểu, kèm câu gợi ý |

Lệnh theo mẫu rõ được lưu ngay và có Hoàn tác. Khi thiếu dữ liệu hoặc cần làm rõ ngày giờ, giữ nguyên cả câu trong ô nhập, chỉ rõ phần cần sửa và phân tích lại khi người dùng gửi lại. Kiểm tra các trường bắt buộc trước khi ghi. Các ca trong [04-test-cases.md](04-test-cases.md), gồm cả các bước chọn ý định và gửi lại câu đã sửa, là điều kiện nghiệm thu bộ phân tích.

### 8.3 Gợi ý nhóm chi tiêu

Chuẩn hóa chữ thường và bỏ dấu trước khi khớp theo từ hoặc cụm từ đầy đủ. Ưu tiên cụm dài hơn. Nếu khớp nhiều nhóm ngang nhau hoặc không có từ khóa, dùng **Khác**. Người dùng có thể sửa nhóm sau.

| Nhóm | Từ khóa |
|---|---|
| Ăn uống | ăn, cơm, uống, cà phê, trà sữa |
| Đi lại | xăng, Grab, xe, gửi xe |
| Mua sắm | quần áo, giày, siêu thị |
| Hóa đơn | tiền điện, tiền nước, internet |
| Giải trí | xem phim, karaoke, vé phim |
| Sức khỏe | thuốc, khám bệnh |

Bảng tổng theo nhóm cộng các khoản theo nhóm đang lưu trong tháng của `selectedDate`. Tính lại khi thêm, sửa nhóm, chuyển ngày, xóa hoặc hoàn tác.

## 9. Sao lưu và khôi phục (thuộc bản đầu)

- **Xuất:** file JSON có phiên bản: `{ version: 1, exportedAt, tasks: [...], expenses: [...], notes: [...] }`.
- **Nhập:**
  1. Đọc file, **kiểm tra toàn bộ** bằng Zod trước khi ghi bất cứ thứ gì.
  2. Chỉ nhận v1 theo schema MVP đã chốt với đủ `tasks`, `expenses` và `notes`. Kiểm tra giới hạn ghi chú, ngày giờ, kiểu dữ liệu, mốc thời gian, `rev` và ID trùng trong cùng bảng. Hiện bốn số riêng: việc có lịch, việc chưa xếp lịch, khoản chi và ghi chú.
  3. Bản đầu chỉ **thay thế toàn bộ**: yêu cầu xác nhận rõ trước khi ghi đè.
  4. Sau khi xác nhận, đọc ba bảng và `dataRev` trong cùng một transaction đọc. Tạo file từ dữ liệu vừa đọc và tự động khởi tạo tải xuống. Nếu không tạo được file hoặc không khởi tạo được tải xuống, dừng khôi phục.
  5. Mở **một transaction ghi** trên ba bảng và `settings`. So sánh `dataRev` hiện tại với giá trị đã đọc ở bước 4. Nếu khác, hủy khôi phục trước khi thay thế và báo người dùng thử lại. Nếu khớp, thay toàn bộ ba bảng, tăng `dataRev` và đặt `lastRestoreRev` bằng `dataRev` mới trong cùng transaction. Nếu ghi lỗi, dữ liệu hiện có và các giá trị phiên bản giữ nguyên. Các phiên bản trong `settings` là dữ liệu cục bộ và nằm ngoài file JSON.
- Trình duyệt cho phép app khởi tạo tải xuống nhưng không xác nhận file đã được người dùng lưu. Trong mục Sao lưu có dòng giải thích: dữ liệu lưu theo trình duyệt và thiết bị này, nên cần sao lưu định kỳ. Sau lần lưu đầu, gọi `navigator.storage.persist()` nếu có. Nếu trình duyệt từ chối hoặc API lỗi, vẫn cho sử dụng và giữ hướng dẫn sao lưu.

## 10. Bản sau: LLM và đồng bộ

| Hạng mục | Mô tả |
|---|---|
| Kiến trúc | Dữ liệu người dùng vẫn lưu cục bộ. Chỉ **nội dung câu lệnh** (kèm ngày hôm nay, múi giờ, `viewing`) được gửi tới `/api/parse`; app không gửi thêm các bản ghi lịch, chi tiêu hoặc Note. App nêu rõ điều này |
| Hợp đồng | Vào `{ text, today, tz, viewing? }`, ra `{ actions, clarify }` |
| An toàn | Zod validate; giới hạn độ dài câu và số lệnh mỗi ngày; API key chỉ ở phía server |
| Khi áp dụng | Luôn **xem trước** kết quả suy diễn rồi mới áp dụng |
| Đồng bộ | Nếu dùng nhiều thiết bị thường xuyên, ưu tiên đồng bộ (Supabase) **trước** LLM. Nếu dùng một thiết bị, có thể triển khai LLM trước và dời đồng bộ |

## 11. Cấu trúc thư mục (bản đầu)

```
lich-ai/
├─ angular.json
├─ docs/             # đặc tả 01–05
├─ src/
│  ├─ main.ts
│  ├─ styles.css
│  ├─ app/           # giao diện Angular, service bọc logic và signals
│  │  ├─ app.ts
│  │  ├─ services/
│  │  └─ features/  # calendar, tasks, expenses, notes, quick, settings
│  └─ core/          # TypeScript, không import @angular/*
│     ├─ db/         # Dexie schema, truy vấn
│     ├─ operations/ # bộ thao tác dùng chung và Hoàn tác
│     ├─ backup/     # xuất/nhập JSON và Zod schema
│     ├─ parser/     # ruleParser và mẫu câu
│     └─ lib/        # ngày giờ, tiền
├─ tests/
│  ├─ core/          # Vitest
│  └─ e2e/           # Playwright
└─ README.md
```

## 12. Kiểm thử

| Loại | Nội dung |
|---|---|
| Đơn vị | `ruleParser` (bộ câu mẫu), mốc 24h/12h trưa/12h đêm/12h tối, thiếu giờ kết thúc sát 24h, tiền có/không có đơn vị và số lượng, tiến độ tuần trống hoặc có việc chưa xếp lịch, tìm Note tiếng Việt, gợi ý nhóm theo từ khóa và tổng tháng theo nhóm |
| Dữ liệu | Transaction nhiều khoản, Hoàn tác đúng thay đổi bằng `rev`, bản sao v1 đủ ba bảng, giới hạn Note và bốn số xác nhận. Nhập file sai hoặc lỗi tạo bản sao giữ dữ liệu hiện có. Nếu tab khác ghi sau khi chụp bản sao, khôi phục phải hủy và giữ thay đổi đó. Khôi phục thành công vô hiệu Hoàn tác cũ ở tab khác, kể cả khi cùng ID và `rev` hoặc khi Hoàn tác xóa có ID vẫn vắng mặt |
| E2E | Bốn tình huống ở mục 14, chọn ngày ở tuần giao hai tháng, việc 1 phút và mở chi tiết từ danh sách ngày, ưu tiên và tái sử dụng cột khi trùng giờ, giới hạn 2 cột con trong lịch một ngày, ẩn Nhập nhanh ở Note. Nút thêm khoản chi cạnh tổng ngày và điền sẵn ngày, nhóm Khác. Thông báo có Hoàn tác sau các thao tác tay, gồm tạo/sửa Note, sửa khoản chi và tích xong |
| E2E · Chưa xếp lịch | Tạo việc, mở chi tiết để đổi tên, xếp lịch rồi bỏ xếp lịch, xác nhận tên và trạng thái còn nguyên. Tích xong, mở nhóm Đã xong đang thu gọn để tìm việc, bỏ tích, sau đó xóa qua chi tiết. |
| Thủ công | Điện thoại thật: kéo thả cảm ứng, bàn phím không che thông báo. Trên iPad xoay ngang ở lịch tuần, thử vuốt để cuộn lưới và thử cử chỉ kéo để xác nhận hai thao tác không kích hoạt nhầm |

Các ca Playwright dưới đây kiểm tra form giờ và bố cục lịch.

| Ca | Thao tác | Kết quả mong đợi |
|---|---|---|
| Form nhận giờ kết thúc `24:00` | Tạo việc bằng form với giờ bắt đầu `23:30` và giờ kết thúc `24:00`. Lưu, tải lại rồi mở form sửa | Một việc lưu trên đúng ngày đã chọn, kết thúc ở phút `1440`. Chi tiết và form sửa hiển thị `24:00`. Nếu đổi giờ bắt đầu thành `24:00`, form báo lỗi và giữ dữ liệu đã lưu |
| Form dùng hệ 24 giờ | Chạy bằng Playwright ở `vi-VN` và `en-US`. Mở form thêm và sửa, nhập `14:30` rồi kiểm tra giá trị hiển thị | Các ô giờ giữ định dạng `HH:mm`, không hiện AM/PM và không có `<input type="time">` trong form |
| Bố cục tại 768 px | Mở lịch ở chiều rộng vùng hiển thị 768 CSS px rồi chọn ngày khác trong thanh ngày | Lưới chỉ có một cột ngày, cập nhật đúng sang ngày vừa chọn. Thanh ngày trong tuần và các tab của bố cục gọn vẫn hiện |
| Bố cục tại 1024 px | Mở lịch ở chiều rộng vùng hiển thị đúng 1024 CSS px | Lưới có 7 cột ngày và bố cục rộng hiện vùng bên phải. Không dùng lưới một ngày hoặc thanh tab cố định của bố cục gọn |
| Giữ trạng thái khi chuyển bố cục | Ở 768 CSS px, mở tuần khác tuần hiện tại, chọn thứ Tư và điền vài trường trong form việc mà chưa lưu. Đổi chiều rộng sang 1024 CSS px rồi trở lại 768 CSS px | Sau mỗi lần đổi, bố cục chuyển đúng. Tuần đang xem, ngày thứ Tư và form đang mở giữ nguyên. Các giá trị chưa lưu vẫn còn và việc chỉ được ghi khi bấm Lưu |

Câu hồi quy bắt buộc trong bộ test:

| Câu nhập | Kết quả |
|---|---|
| Tạo 1 lịch cho tôi vào sáng 7h thứ 7 đi học đến 10h | Một việc “đi học” thứ Bảy sắp tới, tính cả hôm nay, 07:00–10:00 |
| tiêu 40k ăn cơm, 50k uống nước | Hai khoản trong nhóm Ăn uống: 40.000đ và 50.000đ |
| ăn cơm 40k, uống nước | Hỏi số tiền khoản thứ hai, chưa lưu khoản nào |
| mua 2 bút 20k | Một khoản 20.000đ, giữ “2 bút” trong nội dung |

Bổ sung ca “Thêm việc họp nhóm 3h chiều” → tạo việc hôm nay lúc 15:00 và ca “12h tối” → hỏi lại, chưa ghi dữ liệu.

Kiểm thử giao diện bảng tổng theo nhóm khi đổi nhóm khoản chi, đổi tháng hoặc hoàn tác. Với hai ví dụ đầu, kiểm tra cả biến thể “7h sáng” và “ăn cơm 40k”.

## 13. Triển khai

Vercel, nối GitHub, tự deploy khi push. Bản đầu không có biến môi trường bí mật. `/api/parse` và khóa API chỉ xuất hiện ở bản có LLM.

## 14. Lộ trình

Thứ tự: làm nhập tay, lưu dữ liệu và lõi Hoàn tác trước. Tiếp theo làm giao diện, rồi kéo thả và nút Hoàn tác. Sau cùng thêm Nhập nhanh.

| Giai đoạn | Việc cần làm |
|---|---|
| 1. Dữ liệu và nhập tay | Khởi tạo Angular CLI với standalone components, signals và Tailwind. Làm Dexie, bộ thao tác, lõi Hoàn tác và sao lưu/khôi phục trong `src/core`, kiểm thử bằng Vitest. Nối form Angular cho thêm/sửa việc, Chưa xếp lịch, sổ chi tiêu, Note và sao lưu/khôi phục qua service |
| 2. Giao diện | Lịch một ngày dưới 1024 CSS px và lịch tuần từ 1024 CSS px trở lên. Tích xong, tiến độ, trùng giờ, tương phản, bảng tổng chi theo nhóm, danh sách và trình soạn thảo Note ở cả hai bố cục |
| 3. Kéo thả và Hoàn tác | So sánh Angular CDK Drag-Drop và Pointer Events tự viết theo mục 7. Khi chọn giải pháp, chốt nhấn giữ rồi kéo hoặc dùng tay cầm riêng để kéo cảm ứng trong lịch tuần trên iPad xoay ngang mà vẫn cuộn lưới bình thường. Kéo việc theo bước 15 phút, đổi thời lượng bằng mép dưới, kéo khoản chi và nút Hoàn tác trên giao diện gắn với thông báo |
| 4. Nhập nhanh | `ruleParser`, hỏi lại khi mơ hồ, gợi ý câu, bộ test |
| 5. Mở rộng | Lịch tháng, 3 ngày, việc lặp, biểu đồ, kéo từ Chưa xếp lịch vào lịch |
| 6. Sau đó | Đồng bộ (nếu cần dùng thật nhiều thiết bị), LLM với xem trước, PWA, nhắc việc |

PWA bản đầu dùng Angular service worker chỉ ở production: cài màn hình chính, cache vỏ app/phông để mở offline; không can thiệp IndexedDB, có thông báo cập nhật và giữ bản nháp trước khi tải lại (PWA ở giai đoạn 6 được đưa lên bản đầu).

**Bản đầu coi là xong** (giai đoạn 1–4) khi qua bốn tình huống dùng thật:
1. Tạo việc chưa có giờ, sửa tên, xếp rồi bỏ xếp lịch, đánh dấu xong và tìm lại trong nhóm Đã xong.
2. Sửa một khoản chi ghi nhầm ngày.
3. Tạo Note, tải lại trang, tìm theo nội dung, sửa rồi xóa và hoàn tác.
4. Khôi phục đủ việc có lịch, việc chưa xếp lịch, chi tiêu và Note từ bản sao lưu trên môi trường thử nghiệm trống.

## 15. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Nhập nhanh lưu sai | Chỉ hiểu mẫu rõ; hỏi lại khi mơ hồ; Hoàn tác; bộ test câu dễ nhầm |
| Mất dữ liệu cục bộ | IndexedDB có thể mất khi người dùng xóa dữ liệu trang hoặc trình duyệt thu hồi dung lượng. Yêu cầu lưu trữ bền vững nếu hỗ trợ và cho sao lưu JSON. Hoàn tác chỉ có hiệu lực trong tab hiện tại |
| Kéo thả hỏng trên cảm ứng | Thử thao tác kéo và cuộn trên điện thoại khi chọn cách làm ở giai đoạn 3. Luôn có form thay thế |
| Việc không nhìn thấy trên lưới | Lưới phủ 00:00–24:00 và một quy tắc giờ cho mọi đường nhập |
| Làm quá nhiều | Mỗi giai đoạn chỉ làm đúng danh sách của nó; phần chưa có luồng dùng dời sang bản sau |
