import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordForm } from '../components/record-form';
import { RecordList } from '../components/record-list';
import { Calendar } from '../components/calendar';
@Component({ imports: [Calendar, RecordForm, RecordList], templateUrl: './tasks.html' })
export class TaskPage {
  readonly state = inject(Workspace);
}
