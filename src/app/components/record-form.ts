import { Component, inject, DestroyRef, ElementRef } from '@angular/core';
import { Workspace } from '../workspace';
import { FormsModule } from '@angular/forms';
import { DateField } from './date-field';
import { Autofocus } from './autofocus';
@Component({
  selector: 'app-record-form',
  imports: [FormsModule, DateField, Autofocus],
  templateUrl: './record-form.html',
})
export class RecordForm {
  readonly state = inject(Workspace);
  setField(key: 'priority' | 'stage' | 'progress' | 'due', value: string) {
    const board = { ...this.state.draft.value().board };
    if (key === 'due') board.due = value || undefined;
    else board[key] = Number(value);
    if (key === 'progress' && board.progress && board.progress < 100 && !board.stage)
      board.stage = 1;
    if ((key === 'stage' || key === 'progress') && board.stage === 1 && !board.focusDay)
      board.focusDay = this.state.selectedDate();
    this.state.draft.set('board', board);
  }
  deleteTask() {
    const task = this.state.editingTask();
    if (task && window.confirm('Xóa “' + task.title + '”?')) {
      void this.state.remove({ ...task, rev: this.state.draft.value().expectedRev ?? task.rev });
    }
  }
  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const resize = () => {
      host.style.setProperty('--finance-height', viewport.height + 'px');
      host.style.setProperty('--finance-offset', viewport.offsetTop + 'px');
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        host.contains(active) &&
        !this.state.calendar.wide()
      ) {
        const rect = active.getBoundingClientRect();
        if (
          rect.bottom > viewport.offsetTop + viewport.height - 16 ||
          rect.top < viewport.offsetTop + 16
        )
          active.scrollIntoView({ block: 'center' });
      }
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    inject(DestroyRef).onDestroy(() => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    });
  }
  get formattedAmount(): string {
    return this.state.amount ? this.state.amount.toLocaleString('vi-VN') : '';
  }
  beforeAmountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const action = (event as InputEvent).inputType;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    if (start !== end) return;
    // Include the neighbouring digit when deleting across a grouping separator.
    if (action === 'deleteContentBackward' && input.value[start - 1] === '.') {
      event.preventDefault();
      input.setRangeText('', Math.max(0, start - 2), start, 'end');
      this.amountInput(event);
    }
    if (action === 'deleteContentForward' && input.value[start] === '.') {
      event.preventDefault();
      input.setRangeText('', start, start + 2, 'start');
      this.amountInput(event);
    }
  }
  amountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsBefore = input.value.slice(0, input.selectionStart ?? 0).replace(/\D/g, '').length;
    const digits = input.value.replace(/\D/g, '');
    this.state.amount = digits ? Number(digits) : 0;
    const formatted = this.formattedAmount;
    input.value = formatted;
    let caret = 0;
    let seen = 0;
    while (caret < formatted.length && seen < digitsBefore) {
      if (/\d/.test(formatted[caret])) seen++;
      caret++;
    }
    input.setSelectionRange(caret, caret);
  }
}
