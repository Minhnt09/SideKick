import { ClockService } from './clock.service';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import type { Clock } from '../../core/lib/time';
import { Database } from '../../core/db/database';
import { snapshot } from '../../core/db/queries';
import { StorageService } from './storage.service';
import { Operations, type Change, type UndoEntry } from '../../core/operations/operations';
class BrowserOperations extends Operations {
  constructor(
    db: Database,
    clock: Clock,
    private readonly storage: StorageService,
  ) {
    super(db, clock);
  }
  override async applyBatch(changes: Change[]): Promise<UndoEntry> {
    const result = await super.applyBatch(changes);
    void this.storage.afterWrite();
    return result;
  }
  override async undo(id: string): Promise<void> {
    await super.undo(id);
    void this.storage.afterWrite();
  }
}
@Injectable({ providedIn: 'root' })
export class DataService {
  readonly clock = inject(ClockService);
  readonly storage = inject(StorageService);
  readonly db = new Database();
  readonly operations = new BrowserOperations(this.db, this.clock.now, this.storage);
  readonly data = toSignal(from(liveQuery(() => snapshot(this.db))), {
    initialValue: { tasks: [], expenses: [], notes: [], dataRev: 0, lastRestoreRev: 0 },
  });
}
