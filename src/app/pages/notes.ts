import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordForm } from '../components/record-form';
import { RecordList } from '../components/record-list';
import { FormsModule } from '@angular/forms';
@Component({ imports: [FormsModule, RecordForm, RecordList], templateUrl: './notes.html' })
export class NotesPage {
  readonly state = inject(Workspace);
}
