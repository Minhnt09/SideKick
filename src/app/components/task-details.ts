import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
import { Autofocus } from './autofocus';
@Component({
  selector: 'app-task-details',
  imports: [Autofocus],
  templateUrl: './task-details.html',
})
export class TaskDetails {
  readonly state = inject(Workspace);
}
