import { ClockService } from '../services/clock.service';
import { Component, computed, model, signal, input, inject } from '@angular/core';
import { formatDate, parseDate, shiftDate } from '../../core/lib/date';
import { today } from '../../core/lib/time';
@Component({
  selector: 'app-date-field',
  standalone: true,
  template: ` <div class="date-field">
      <label
        >{{ label()
        }}<input
          [attr.aria-label]="label()"
          [value]="display()"
          placeholder="dd/MM/yyyy"
          (input)="enter($event)"
          [attr.aria-invalid]="error() ? 'true' : null"
      /></label>
      <button
        type="button"
        (click)="opened.set(!opened())"
        [attr.aria-expanded]="opened()"
        [attr.aria-label]="'Chọn ngày, mở bộ chọn lịch'"
      >
        Chọn ngày
      </button>
    </div>
    @if (error()) {
      <p role="alert">Lỗi: {{ error() }}</p>
    }
    @if (opened()) {
      <div class="date-picker" role="group" [attr.aria-label]="'Bộ chọn ' + label()">
        <div class="actions">
          <button type="button" (click)="move(-1)">Tháng trước</button><strong>{{ month() }}</strong
          ><button type="button" (click)="move(1)">Tháng sau</button>
        </div>
        <div class="picker-grid">
          @for (date of days(); track date) {
            <button
              type="button"
              [attr.aria-label]="format(date)"
              [attr.aria-pressed]="date === value()"
              (click)="choose(date)"
            >{{ date.slice(8) }}</button>
          }
        </div>
      </div>
    }`,
})
export class DateField {
  readonly value = model('');
  readonly label = input('Ngày');
  readonly text = signal<string | undefined>(undefined);
  readonly error = signal('');
  private readonly editedModel = signal<string | undefined>(undefined);
  readonly display = computed(() =>
    this.editedModel() === this.value()
      ? (this.text() ?? formatDate(this.value()))
      : formatDate(this.value()),
  );
  readonly opened = signal(false);
  readonly month = signal(today(inject(ClockService).now).slice(0, 7));
  readonly format = formatDate;
  readonly days = computed(() => {
    const first = this.month() + '-01';
    const count = new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0).getDate();
    return Array.from({ length: count }, (_, index) => shiftDate(first, index));
  });
  enter(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    try {
      const parsed = parseDate(value);
      this.editedModel.set(parsed);
      this.value.set(parsed);
      this.error.set('');
    } catch (error: unknown) {
      this.editedModel.set('');
      this.value.set('');
      this.error.set(error instanceof Error ? error.message : 'Ngày không hợp lệ.');
    }
  }
  choose(date: string): void {
    this.value.set(date);
    this.text.set(undefined);
    this.error.set('');
    this.opened.set(false);
  }
  move(delta: number): void {
    const date = new Date(this.month() + '-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + delta);
    this.month.set(date.toISOString().slice(0, 7));
  }
}
