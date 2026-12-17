import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordList } from './record-list';
@Component({
  selector: 'app-unscheduled',
  imports: [RecordList],
  template: `
    <h2><button type="button" (click)="state.changeScreen('Chưa xếp lịch')">Mở bảng công việc ↗</button></h2>
    @if (state.guest()) {
      <button type="button" (click)="startQuick()">Thêm nhanh việc chưa xếp lịch</button>
    } @else {
      <form
        class="unscheduled-add"
        (submit)="$event.preventDefault(); state.addUnscheduled()"
        aria-label="Thêm nhanh việc chưa xếp lịch"
      >
        <label
          >Tên việc mới<input
            name="quickUnscheduled"
            maxlength="120"
            #title
            [value]="state.quickUnscheduled()"
            (input)="state.quickUnscheduled.set(title.value)"
        /></label>
        <button type="submit" [disabled]="state.busy()">Thêm việc</button>
      </form>
    }
    <button type="button" (click)="state.open(undefined, 'Chưa xếp lịch')">
      + Thêm chi tiết
    </button>
    <app-record-list context="Chưa xếp lịch" />
  `,
})
export class Unscheduled {
  readonly state = inject(Workspace);
  startQuick(): void {
    this.state.requireAccount(
      () =>
        setTimeout(() =>
          document.querySelector<HTMLInputElement>('[name="quickUnscheduled"]')?.focus(),
        ),
      { kind: 'unscheduled', screen: this.state.screen(), date: this.state.selectedDate() },
    );
  }
}
