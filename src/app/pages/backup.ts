import { JsonPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RecordSummary } from '../components/record-summary';
import { Workspace } from '../workspace';
@Component({ imports: [JsonPipe, RecordSummary], templateUrl: './backup.html' })
export class BackupPage {
  readonly state = inject(Workspace);
}
