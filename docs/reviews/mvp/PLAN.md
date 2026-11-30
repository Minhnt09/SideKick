# Kế hoạch củng cố MVP · phase-4b

Không thêm tính năng, merge hoặc push. Đối chiếu riêng 01 §6/§7 và phần giao diện còn thiếu của 03 §14.

Giữ token 05, Be Vietnam Pro, bố cục, chrome trung tính và thông báo lỗi viền 2 px. Chỉ bổ sung mô tả giới hạn và sửa accessibility khi có bằng chứng từ axe.

```
[Route / nội dung hiện có]
[Thông báo + Hoàn tác]
[Nhập nhanh _________] [Thực hiện]
[Tối đa 500 ký tự · n/500]
```

Test trước/cùng sửa: 500/501/5.000 ký tự, paste quá giới hạn giữ bản nháp, đo thời gian và regex audit; clock được truyền từ lớp Angular, core không có new Date; qua nửa đêm/cuối tháng/năm; không dấu/HOA/space/tiền nhóm nghìn/HTML/emoji. Không giảm kỳ vọng 56 ca cũ.

Axe không loại rule để qua: audit các route, form và thông báo ở 390/1440 × sáng/tối. Lịch ngày ở 390, tuần ở 1440 theo spec, không ép loại lịch trái breakpoint. Lưu đủ kết quả cả mức nhẹ; sửa critical/serious, ghi phần còn lại vào CHECKLIST. Duyệt hình sau sửa.
