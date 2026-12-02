import { ClockService } from './clock.service';
import { Injectable, inject, signal, effect, DestroyRef } from '@angular/core';
import { liveQuery } from 'dexie';
import type { Subscription } from 'rxjs';
import type { Clock } from '../../core/lib/time';
import { Database } from '../../core/db/database';
import { snapshot } from '../../core/db/queries';
import { StorageService } from './storage.service';
import { Operations, type Change, type UndoEntry } from '../../core/operations/operations';
import type { SyncEngine, SyncStatus } from '../../core/sync/engine';
import { AuthService } from './auth.service';
import type { ImportPreview } from '../../core/backup/import';
class BrowserOperations extends Operations {
  constructor(
    db: Database,
    clock: Clock,
    private readonly storage: StorageService,
    private readonly changed: () => void,
  ) {
    super(db, clock);
  }
  override async applyBatch(changes: Change[]): Promise<UndoEntry> {
    const result = await super.applyBatch(changes);
    void this.storage.afterWrite();
    this.changed();
    return result;
  }
  override async undo(id: string): Promise<void> {
    await super.undo(id);
    void this.storage.afterWrite();
    this.changed();
  }
}
const empty = () => ({ tasks: [], expenses: [], notes: [], dataRev: 0, lastRestoreRev: 0 });
@Injectable({ providedIn: 'root' })
export class DataService {
  readonly clock = inject(ClockService);
  readonly storage = inject(StorageService);
  readonly auth = inject(AuthService);
  readonly ready = signal(false);
  readonly scope = signal('');
  readonly status = signal<SyncStatus>('local');
  readonly pendingCount = signal(0);
  readonly data = signal<Awaited<ReturnType<typeof snapshot>>>(empty());
  db = new Database();
  operations = new BrowserOperations(this.db, this.clock.now, this.storage, () => this.changed());
  engine?: SyncEngine;
  private subscription?: { unsubscribe(): void } | Subscription;
  private queueSubscription?: { unsubscribe(): void };
  private generation = 0;
  private readonly timer: ReturnType<typeof setInterval>;
  constructor() {
    effect(() => {
      if (!this.auth.ready()) return;
      const enabled = this.auth.config()?.enabled;
      const user = this.auth.user();
      void this.select(enabled ? (user?.id ?? 'signed-out') : 'local');
    });
    const online = () => {
      void this.sync();
    };
    window.addEventListener('online', online);
    this.timer = setInterval(online, 30000);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', online);
      clearInterval(this.timer);
      this.engine?.stop();
      this.subscription?.unsubscribe();
      this.queueSubscription?.unsubscribe();
      this.db.close();
    });
  }
  private async select(scope: string): Promise<void> {
    if (this.scope() === scope) return;
    const generation = ++this.generation;
    this.ready.set(false);
    this.engine?.stop();
    this.engine = undefined;
    this.subscription?.unsubscribe();
    this.queueSubscription?.unsubscribe();
    this.db.writable = false;
    this.db.close();
    this.data.set(empty());
    this.pendingCount.set(0);
    this.status.set('local');
    this.scope.set(scope);
    if (scope === 'signed-out') {
      this.ready.set(true);
      return;
    }
    const db = new Database(
      scope === 'local' ? 'lich-ai' : 'sidekick-account-' + scope,
      scope === 'local' ? undefined : scope,
    );
    this.db = db;
    const operations = new BrowserOperations(db, this.clock.now, this.storage, () =>
      this.changed(),
    );
    let engine: SyncEngine | undefined;
    try {
      if (db.accountId) {
        const [{ SyncEngine }, { AccountTransport }] = await Promise.all([
          import('../../core/sync/engine'),
          import('./account-transport'),
        ]);
        operations.history.push(
          ...(await db.undoEntries.orderBy('dataRev').reverse().limit(20).toArray()),
        );
        const transport = new AccountTransport(this.auth.client!, scope);
        engine = new SyncEngine(db, transport, this.clock.now, (state) => {
          if (generation === this.generation) {
            this.status.set(state);
            if (['conflict', 'auth', 'readonly', 'error', 'invalid'].includes(state)) {
              void transport.report(
                (state === 'invalid' ? 'error' : state) as 'conflict' | 'auth' | 'readonly' | 'error',
                this.pendingCount(),
              );
            }
          }
        });
      }
      if (generation !== this.generation) {
        db.close();
        return;
      }
      this.operations = operations;
      this.engine = engine;
      db.writable = !this.auth.config()?.readOnly;
      this.subscription = liveQuery(() => snapshot(db)).subscribe((data) => {
        if (generation === this.generation) this.data.set(data);
      });
      this.queueSubscription = liveQuery(() => db.outbox.count()).subscribe((count) => {
        if (generation === this.generation) this.pendingCount.set(count);
      });
      this.ready.set(true);
      void this.sync();
    } catch {
      if (generation === this.generation) this.status.set('error');
    }
  }
  changed(): void {
    if (this.db.accountId) {
      this.status.set('local');
      void this.sync();
    }
  }
  async sync(): Promise<void> {
    const engine = this.engine;
    if (!engine || !navigator.onLine) return;
    const run = () => engine.sync();
    if (navigator.locks) await navigator.locks.request('sidekick-sync-' + engine.db.accountId, run);
    else await run();
    if (this.auth.config()?.readOnly) this.db.writable = false;
  }
  async resolve(choice: 'local' | 'server'): Promise<void> {
    const engine = this.engine;
    if (!engine) return;
    const run = () => engine.resolve(choice);
    if (navigator.locks) await navigator.locks.request('sidekick-sync-' + engine.db.accountId, run);
    else await run();
    this.operations.history.length = 0;
  }
  async preview(input: unknown): Promise<ImportPreview> {
    const { previewImport } = await import('../../core/backup/import');
    return previewImport(this.db, input);
  }
  async import(
    preview: ImportPreview,
    choices: Record<string, 'local' | 'incoming'>,
  ): Promise<void> {
    const { commitImport } = await import('../../core/backup/import');
    await commitImport(this.db, preview, choices);
    void this.storage.afterWrite();
    this.operations.history.length = 0;
    this.changed();
  }
}
