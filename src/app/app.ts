import { QuickEntry } from './components/quick-entry';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DateField } from './components/date-field';
import { Workspace } from './workspace';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, DateField, QuickEntry],
  templateUrl: './app.html',
})
export class App {
  readonly state = inject(Workspace);
}
