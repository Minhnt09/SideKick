import { JsonPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
@Component({ imports: [JsonPipe], templateUrl: './backup.html' })
export class BackupPage {
  readonly state = inject(Workspace);
}
