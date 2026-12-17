import { ClockService } from './clock.service';
import { Injectable, inject, signal, effect, DestroyRef, PendingTasks } from '@angular/core';
import type { Subscription } from 'rxjs';
import type { Clock } from '../../core/lib/time';
import type { Database } from '../../core/db/database';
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
const empty = () => ({ tasks: [], expenses: [], incomes:[],monthlyBudgets:[], notes: [], dataRev: 0, lastRestoreRev: 0 });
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
  readonly loadFailed = signal(false);
  private readonly pending = inject(PendingTasks);
  private current?: BrowserOperations;
  get operations(): BrowserOperations {
    if (!this.current) throw new Error('Chưa mở dữ liệu cho phiên này.');
    return this.current;
  }
  get db(): Database {
    return this.operations.db;
  }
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
      const fallback = this.deviceEnabled ? 'device' : 'signed-out';
      const scope = enabled ? (user?.id ?? fallback) : 'local';
      if (this.scope() !== scope) this.pending.run(() => this.select(scope));
    });
    const online = () => {
      void this.sync();
    };
    window.addEventListener('online', online);
    this.timer = setInterval(online, 30000);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', online);
      clearInterval(this.timer);
      ++this.generation;
      this.disconnect();
    });
  }
  get deviceEnabled() {
    const config = this.auth.config();
    return config?.enabled && config.registration === 'public' && config.deviceWorkspace === true;
  }
  private disconnect(): void {
    this.engine?.stop();
    this.engine = undefined;
    this.subscription?.unsubscribe();
    this.queueSubscription?.unsubscribe();
    if (this.current) {
      this.current.db.writable = false;
      this.current.db.close();
      this.current = undefined;
    }
  }
  private async select(scope: string): Promise<void> {
    const generation = ++this.generation;
    this.ready.set(false);
    this.loadFailed.set(false);
    this.disconnect();
    this.data.set(empty());
    this.pendingCount.set(0);
    this.status.set('local');
    this.scope.set(scope);
    if (scope === 'signed-out') {
      this.ready.set(true);
      return;
    }
    try {
      const device = scope === 'device';
      const offline = scope === 'local' || device;
      // Load code concurrently, but only open the database for the active scope.
      const [{ Database, liveQuery }, sync] = await Promise.all([
        import('../../core/db/database'),
        offline
          ? undefined
          : Promise.all([import('../../core/sync/engine'), import('./account-transport')]),
      ]);
      if (generation !== this.generation) return;
      const db = new Database(
        device ? 'sidekick-device' : scope === 'local' ? 'lich-ai' : 'sidekick-account-' + scope,
        offline ? undefined : scope,
      );
      const operations = new BrowserOperations(db, this.clock.now, this.storage, () => {
        if (generation === this.generation) this.changed();
      });
      this.current = operations;
      let engine: SyncEngine | undefined;
      if (db.accountId) {
        if (!sync) throw new Error('Missing account modules');
        const [{ SyncEngine }, { AccountTransport }] = sync;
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
      if (generation !== this.generation) return;
      this.disconnect();
      this.status.set('error');
      this.loadFailed.set(true);
    }
  }
  changed(): void {
    if (this.current?.db.accountId) {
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
    if (engine === this.engine && this.auth.config()?.readOnly) engine.db.writable = false;
  }
  async resolve(choice: 'local' | 'server'): Promise<void> {
    const engine = this.engine;
    if (!engine) return;
    const run = () => engine.resolve(choice);
    if (navigator.locks) await navigator.locks.request('sidekick-sync-' + engine.db.accountId, run);
    else await run();
    if (engine === this.engine) this.operations.history.length = 0;
  }
  async preview(input: unknown): Promise<ImportPreview> {
    const db = this.db;
    const { previewImport } = await import('../../core/backup/import');
    return previewImport(db, input);
  }
  async import(
    preview: ImportPreview,
    choices: Record<string, 'local' | 'incoming'>,
  ): Promise<void> {
    const operations = this.operations;
    const { commitImport } = await import('../../core/backup/import');
    if (this.current !== operations) throw new Error('Phiên đã thay đổi. Hãy mở lại bản sao.');
    await commitImport(operations.db, preview, choices);
    if (this.current !== operations) return;
    void this.storage.afterWrite();
    this.operations.history.length = 0;
    this.changed();
  }
}
