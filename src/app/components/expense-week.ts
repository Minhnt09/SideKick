import { Component, computed, inject, input, output, signal } from '@angular/core';
import { PointerDrag, type PointerGesture } from './pointer-drag';
import { CalendarState } from '../services/calendar-state.service';
import { formatDate } from '../../core/lib/date';
import type { Expense } from '../../core/db/schemas';
@Component({
  selector: 'app-expense-week',
  imports: [PointerDrag],
  template: `<section aria-label="Chi tiêu trong tuần" class="expense-week">
      @for (slot of calendar.slots(); track slot.id) {
        @let day = slot.date;
        <div
          class="expense-day"
          [attr.data-expense-date]="day"
          [class.selected-expense-day]="day === calendar.selectedDate()"
          [class.drop-target]="target() === day"
        >
          <h3>
            @if (selectable()) {
              <button
                class="pick-date"
                type="button"
                [attr.aria-pressed]="calendar.selectedDate() === day"
                (click)="pick.emit(day)"
              >
                {{ date(day).slice(0, 5) }}
              </button>
            } @else {
              <time [attr.datetime]="day" [attr.title]="date(day)">{{
                date(day).slice(0, 5)
              }}</time>
            }
          </h3>
          @for (row of weekRows().get(day); track row.id) {
            <article
              class="expense-card"
              appPointerDrag
              (gesture)="drag($event, row)"
              [class.drag-origin]="dragged()?.id === row.id"
            >
              <button
                type="button"
                class="task-open"
                [attr.title]="selectable() ? row.text + ' · ' + money(row.amount) : null"
                (click)="edit.emit(row)"
              >
                <strong>{{ row.text }}</strong><span>{{ money(row.amount) }}</span>
              </button>
              <button
                type="button"
                class="expense-handle"
                data-drag-mode="move"
                title="Kéo để đổi ngày"
                [attr.aria-label]="'Đổi ngày ' + row.text"
                (click)="edit.emit(row)"
              >
                ⠿
              </button>
            </article>
          } @empty {
            <p class="muted">Chưa có khoản chi</p>
          }
        </div>
      }
    </section>
    @if (dragged(); as row) {
      <p class="expense-drag-feedback" role="status">
        {{
          target()
            ? 'Thả để đổi ngày sang ' + date(target() ?? row.date)
            : 'Thả ngoài các ô ngày sẽ hủy'
        }}: {{ row.text }}
      </p>
    }`,
})
export class ExpenseWeek {
  readonly calendar = inject(CalendarState);
  readonly selectable = input(false);
  readonly pick = output<string>();
  readonly expenses = input<Expense[]>([]);
  readonly edit = output<Expense>();
  readonly reschedule = output<{ expense: Expense; date: string }>();
  readonly dragged = signal<Expense | undefined>(undefined);
  readonly target = signal<string | undefined>(undefined);
  readonly weekRows = computed(() => {
    const byDay = new Map(this.calendar.days().map((day) => [day, [] as Expense[]]));
    for (const expense of this.expenses()) byDay.get(expense.date)?.push(expense);
    return byDay;
  });
  readonly date = formatDate;
  readonly masked = input(false);
  readonly money = (amount: number) => this.masked() ? '••••' : new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
  drag(event: PointerGesture, row: Expense): void {
    if (event.phase === 'start') this.dragged.set({ ...row });
    if (!this.dragged()) return;
    const target = document
      .elementsFromPoint(event.x, event.y)
      .map((node) => node.closest<HTMLElement>('[data-expense-date]'))
      .find((node) => node !== null);
    this.target.set(target?.dataset['expenseDate']);
    if (event.phase === 'drop' || event.phase === 'cancel') {
      const original = this.dragged(),
        date = this.target();
      this.dragged.set(undefined);
      this.target.set(undefined);
      if (event.phase === 'drop' && original && date && date !== original.date)
        this.reschedule.emit({ expense: original, date });
    }
  }
}
