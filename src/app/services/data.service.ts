import { ClockService } from './clock.service';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { Database } from '../../core/db/database';
import { snapshot } from '../../core/db/queries';
import { Operations } from '../../core/operations/operations';
@Injectable({ providedIn: 'root' })
export class DataService {
  readonly clock = inject(ClockService);
  readonly db = new Database();
  readonly operations = new Operations(this.db, this.clock.now);
  readonly data = toSignal(from(liveQuery(() => snapshot(this.db))), {
    initialValue: { tasks: [], expenses: [], notes: [], dataRev: 0, lastRestoreRev: 0 },
  });
}
