# Audit tracking

Bản ghi theo id; slot thứ trong tuần giữ id khi đổi tuần, lane theo ngày, nhóm theo category. Các giá trị giờ/tùy chọn/ngày/gợi ý nguyên thủy dùng chính giá trị, không track theo đối tượng mới. Không có *ngFor.

```text
src/app/pages/notes.html:12:      @for (note of notes(); track note.id) {
src/app/components/calendar.html:10:    @for (slot of state.slots(); track slot.id) {
src/app/components/calendar.html:36:        @for (hour of hours; track hour) {
src/app/components/calendar.html:42:      @for (lane of placed(); track lane.day) {
src/app/components/calendar.html:50:          @for (hour of hours; track hour) {
src/app/components/calendar.html:70:          @for (task of lane.tasks; track task.id) {
src/app/components/calendar.html:138:          @for (group of lane.groups; track group.id) {
src/app/components/expense-week.ts:10:      @for (slot of calendar.slots(); track slot.id) {
src/app/components/expense-week.ts:18:          @for (row of expenses(); track row.id) {
src/app/components/record-form.html:37:          @for (value of state.colors; track value; let i = $index) {
src/app/components/record-form.html:58:          @for (value of state.categories; track value; let i = $index) {
src/app/components/expense-summary.ts:22:        @for (row of state.expenseTotals().groups; track row.category; let i = $index) {
src/app/components/date-field.ts:37:          @for (date of days(); track date) {
src/app/components/record-list.html:11:    @for (row of state.rows(); track row.id) {
src/app/components/record-list.html:61:        @for (row of state.rows(); track row.id) {
src/app/components/quick-entry.html:18:          @for (example of answer.suggestions; track example) {
src/app/components/quick-entry.html:33:          @for (task of answer.candidates; track task.id) {
```

Test `tracking ổn định: tích bằng bàn phím giữ focus, node và scroll; đổi dữ liệu/tuần không NG0956` giữ nguyên node, focus và scrollTop sau ghi. Log toàn bộ không có NG0956 ngoài tên ca kiểm thử; không lọc/suppress console warning.
