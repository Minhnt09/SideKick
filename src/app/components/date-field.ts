import { ClockService } from '../services/clock.service';
import { Component, ElementRef, computed, model, signal, input, inject } from '@angular/core';
import { dayOfWeek, daysInMonth, formatDate, parseDate, shiftDate } from '../../core/lib/date';
import { today } from '../../core/lib/time';
@Component({
  selector: 'app-date-field',
  standalone: true,
  host: {
    '(keydown.escape)': 'escape($event)',
    '(document:pointerdown)': 'outside($event)',
    '(document:focusin)': 'outside($event)',
  },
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
        #trigger
        (click)="togglePicker()"
        [attr.aria-expanded]="opened()"
        [attr.aria-label]="'Chọn ngày, mở bộ chọn lịch'"
      >
        <svg class="symbol" aria-hidden="true">
          <use href="/icons/mobile-navigation.svg#tab-0" />
        </svg>
        <span>Chọn ngày</span>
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
          @for (label of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']; track label) {
            <span>{{ label }}</span>
          }
          @for (date of days(); track date) {
            <button
              type="button"
              [style.grid-column-start]="$first ? firstColumn() : null"
              [attr.aria-label]="format(date)"
              [attr.aria-pressed]="date === value()"
              (click)="choose(date); trigger.focus()"
            >
              {{ date.slice(8) }}
            </button>
          }
        </div>
      </div>
    }`,
})
export class DateField {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  outside(event: Event) {
    if (this.opened() && !this.host.nativeElement.contains(event.target as Node)) {
      this.opened.set(false);
    }
  }
  escape(event: Event) {
    if (!this.opened()) return;
    event.preventDefault();
    event.stopPropagation();
    this.opened.set(false);
    this.host.nativeElement.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus();
  }
  readonly value = model('');
  readonly label = input('Ngày');
  readonly text = signal<string | undefined>(undefined);
  private readonly validation = signal('');
  readonly error = computed(() => (this.editedModel() === this.value() ? this.validation() : ''));
  private readonly editedModel = signal<string | undefined>(undefined);
  readonly display = computed(() =>
    this.editedModel() === this.value()
      ? (this.text() ?? formatDate(this.value()))
      : formatDate(this.value()),
  );
  readonly opened = signal(false);
  readonly month = signal(today(inject(ClockService).now).slice(0, 7));
  readonly format = formatDate;
  togglePicker() {
    if (!this.opened() && this.value()) this.month.set(this.value().slice(0, 7));
    this.opened.update((open) => !open);
  }
  readonly firstColumn = computed(() => 1 + ((dayOfWeek(this.month() + '-01') + 6) % 7));
  readonly days = computed(() => {
    const first = this.month() + '-01';
    const count = daysInMonth(Number(first.slice(0, 4)), Number(first.slice(5, 7)));
    return Array.from({ length: count }, (_, index) => shiftDate(first, index));
  });
  enter(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    try {
      const parsed = parseDate(value);
      this.editedModel.set(parsed);
      this.value.set(parsed);
      this.validation.set('');
    } catch (error: unknown) {
      this.editedModel.set('');
      this.value.set('');
      this.validation.set(error instanceof Error ? error.message : 'Ngày không hợp lệ.');
    }
  }
  choose(date: string): void {
    this.value.set(date);
    this.text.set(undefined);
    this.validation.set('');
    this.opened.set(false);
  }
  move(delta: number): void {
    const date = new Date(this.month() + '-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + delta);
    if (date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999)
      this.month.set(date.toISOString().slice(0, 7));
  }
}
