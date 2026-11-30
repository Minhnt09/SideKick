import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
@Component({ templateUrl: './backup.html' })
export class BackupPage {
  readonly state = inject(Workspace);
}
