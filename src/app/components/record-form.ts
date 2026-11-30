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
}
