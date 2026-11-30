import { Component, computed, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordForm } from '../components/record-form';
import { FormsModule } from '@angular/forms';
import { today } from '../../core/lib/time';
import { formatDate } from '../../core/lib/date';
import { searchNotes } from '../../core/db/queries';
@Component({ imports: [FormsModule, RecordForm], templateUrl: './notes.html' })
export class NotesPage {
  readonly state = inject(Workspace);
  readonly notes = computed(() => searchNotes(this.state.service.data().notes, this.state.query()));
  updated(value: string): string {
    const date = new Date(value);
    return (
      formatDate(today(() => date)) +
      ' ' +
      new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(date)
    );
  }
}
