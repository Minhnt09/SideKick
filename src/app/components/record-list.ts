import { noteText } from '../../core/lib/note-content';
import { Component, inject, computed, input } from '@angular/core';
import { Workspace, type Screen } from '../workspace';
@Component({ selector: 'app-record-list', imports: [], templateUrl: './record-list.html' })
export class RecordList {
  readonly noteText = noteText;
  readonly state = inject(Workspace);
  readonly context = input<Screen>();
  readonly screen = computed(() => this.context() ?? this.state.screen());
  readonly rows = computed(() => this.state.recordsFor(this.screen()));
  readonly listLabel = computed(() =>
    this.screen() === this.state.screen()
      ? 'Danh sách'
      : this.screen() === 'Việc có lịch'
        ? 'Danh sách việc'
        : this.screen() === 'Chi tiêu'
          ? 'Danh sách khoản chi'
          : 'Danh sách chưa xếp lịch',
  );
}
