import { noteText } from '../../core/lib/note-content';
import { Component, input } from '@angular/core';
import { formatTime } from '../../core/lib/time';
import type { RecordValue } from '../../core/db/schemas';

@Component({
  selector: 'app-record-summary',
  template: `
    @for (row of rows(); track row.id) {
      <article class="record-summary">
        <strong>{{
          'cap' in row ? 'Ngân sách ' + row.id : 'title' in row ? row.title : row.text
        }}</strong>
        @if ('amount' in row) {
          <p>
            {{ money(row.amount) }} đ · {{ row.date }} ·
            {{ 'source' in row ? sources[row.source] : categories[row.category] }}
          </p>
        }
        @if ('cap' in row) {
          <p>{{ money(row.cap) }} đ</p>
        }
        @if ('status' in row) {
          <p>
            {{ row.date || 'Chưa xếp lịch' }} ·
            {{ row.status === 'done' ? 'Đã xong' : 'Chưa xong' }}
          </p>
          @if (row.start !== undefined && row.end !== undefined) {
            <p>Giờ: {{ time(row.start) }}–{{ time(row.end) }}</p>
          }
          @if(row.progress!==undefined){<p>Tiến độ: {{row.status==='done'?100:row.progress}}%</p>}
          <p>Màu: {{ colors[row.color] }}</p>
          @if (row.description) {
            <p class="record-content">{{ row.description }}</p>
          }
        }
        @if ('body' in row) {
          <p class="record-content">{{ noteText(row.body) }}</p>
        }
        @if (differences(row).length) {
          <p class="record-differences">
            <strong>Khác nhau: {{ differences(row).join(', ') }}</strong>
          </p>
        }
        <small>Cập nhật {{ updated(row.updatedAt) }}</small>
      </article>
    } @empty {
      <p>Không có bản ghi.</p>
    }
  `,
})
export class RecordSummary {
  readonly noteText = noteText;
  readonly sources = {
    salary: 'Lương',
    bonus: 'Thưởng',
    business: 'Kinh doanh',
    gift: 'Quà tặng',
    other: 'Thu khác',
  };
  readonly categories = {
    food: 'Ăn uống',
    transport: 'Đi lại',
    shopping: 'Mua sắm',
    bills: 'Hóa đơn',
    fun: 'Giải trí',
    health: 'Sức khỏe',
    other: 'Khác',
  };
  readonly time = formatTime;
  readonly colors = {
    blue: 'Xanh biển',
    green: 'Bạc hà',
    orange: 'Vàng mật ong',
    purple: 'Cam đào',
    cyan: 'Xanh ngọc',
    slate: 'Xám bạc',
    lavender: 'Tím lavender',
    rose: 'Hồng san hô',
  };
  readonly differences = (row: RecordValue) => {
    const other = this.compare()?.find((value) => value.id === row.id);
    if (!other) return [];
    const labels: Record<string, string> = {
      title: 'Tên',
      text: 'Nội dung',
      body: 'Nội dung ghi chú',
      date: 'Ngày',
      start: 'Giờ bắt đầu',
      end: 'Giờ kết thúc',
      status: 'Trạng thái',
      color: 'Màu',
      description: 'Mô tả',
      priority:'Ưu tiên',stage:'Trạng thái công việc',progress:'Tiến độ',due:'Hạn',focusDay:'Ngày làm',
      amount: 'Số tiền',
      category: 'Nhóm chi',
      source: 'Nguồn thu',
      cap: 'Hạn mức',
    };
    const current = row as unknown as Record<string, unknown>;
    const previous = other as unknown as Record<string, unknown>;
    return Object.keys(labels)
      .filter((key) => current[key] !== previous[key])
      .map((key) => labels[key]);
  };
  readonly compare = input<RecordValue[]>();
  readonly masked = input(false);
  readonly money = (value: number) => this.masked() ? '••••' : new Intl.NumberFormat('vi-VN').format(value);
  readonly updated = (value: string) =>
    new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  readonly rows = input.required<RecordValue[]>();
}
