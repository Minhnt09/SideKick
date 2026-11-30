import { Calendar } from './components/calendar';
import { RecordList } from './components/record-list';
import { RecordForm } from './components/record-form';
import { TaskDetails } from './components/task-details';
import { QuickEntry } from './components/quick-entry';
import { Autofocus } from './components/autofocus';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DateField } from './components/date-field';
import { Workspace } from './workspace';
@Component({
  selector: 'app-root',
  imports: [
    Calendar,
    RecordList,
    RecordForm,
    TaskDetails,
    Autofocus,
    RouterOutlet,
    DateField,
    QuickEntry,
  ],
  templateUrl: './app.html',
})
export class App {
  readonly state = inject(Workspace);
}
