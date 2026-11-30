import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
@Component({ selector: 'app-record-list', imports: [], templateUrl: './record-list.html' })
export class RecordList {
  readonly state = inject(Workspace);
}
