import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { RecordForm } from '../components/record-form';
import { RecordList } from '../components/record-list';
import { Autofocus } from '../components/autofocus';
import { Calendar } from '../components/calendar';
@Component({ imports: [Calendar, RecordForm, RecordList, Autofocus], templateUrl: './tasks.html' })
export class TaskPage {
  readonly state = inject(Workspace);
}
