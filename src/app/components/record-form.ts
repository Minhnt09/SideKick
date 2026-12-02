import { Component, inject } from '@angular/core';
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
