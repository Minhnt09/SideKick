import type { Clock } from '../lib/time';
import { createId } from '../lib/id';
import { type Database, type Command } from '../db/database';
import { type RecordValue } from '../db/schemas';
import { tables, SyncError, type RemoteSnapshot, type Transport } from './transport';

export type SyncStatus =
  'local' | 'syncing' | 'synced' | 'conflict' | 'auth' | 'readonly' | 'error';
export class SyncEngine {
  private stopped = false;
  private running?: Promise<void>;
  server?: RemoteSnapshot;
  constructor(
    readonly db: Database,
    private readonly transport: Transport,
    private readonly clock: Clock,
    private readonly status: (state: SyncStatus) => void = () => {},
  ) {}
  stop(): void {
    this.stopped = true;
  }
  sync(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.running) return this.running;
    this.running = this.run().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }
  private async run(): Promise<void> {
    this.status('syncing');
    try {
      // Order is dataRev, not random UUID. Preserve order across reloads and tabs.
      // A browser-wide lock is acquired by DataService when available.
      while (!this.stopped) {
        const next = await this.db.outbox.orderBy('sequence').first();
        if (!next) break;
        if (next.state === 'conflict') {
          await this.pull();
          this.status('conflict');
          return;
        }
        try {
          await this.transport.send(next);
        } catch (error) {
          if (error instanceof SyncError && error.code === 'conflict') {
            await this.db.outbox.update(next.id, { state: 'conflict' });
            await this.pull();
            this.status('conflict');
            return;
          }
          throw error;
        }
        if (this.stopped) return;
        await this.db.outbox.delete(next.id);
      }
      if (this.stopped) return;
      await this.pull();
      if (!this.stopped)
        this.status(
          this.server?.readOnly ? 'readonly' : (await this.db.outbox.count()) ? 'local' : 'synced',
        );
    } catch (error) {
      if (this.stopped) return;
      const code = error instanceof SyncError ? error.code : 'network';
      if (code === 'readonly') this.db.writable = false;
      this.status(
        code === 'auth'
          ? 'auth'
          : code === 'readonly'
            ? 'readonly'
            : code === 'network'
              ? 'local'
              : 'error',
      );
    }
  }
  private async pull(): Promise<void> {
    const remote = await this.transport.pull();
    if (this.stopped) return;
    this.server = remote;
    await this.db.transaction(
      'rw',
      [...tables.map((t) => this.db.records(t)), this.db.outbox, this.db.settings],
      async () => {
        const pending = await this.db.outbox.toArray();
        let changed = false;
        for (const table of tables) {
          const protectedIds = new Set(
            pending.flatMap((c) => c.images.filter((i) => i.table === table).map((i) => i.id)),
          );
          const local = await this.db.records(table).toArray();
          const rows = [
            ...remote[table].filter((r) => !protectedIds.has(r.id)),
            ...local.filter((r) => protectedIds.has(r.id)),
          ];
          const stable = (values: RecordValue[]) =>
            JSON.stringify(
              values
                .map((r) => Object.entries(r).sort(([a], [b]) => a.localeCompare(b)))
                .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
            );
          if (stable(local) !== stable(rows)) {
            await this.db.records(table).clear();
            await this.db.records(table).bulkPut(rows);
            changed = true;
          }
        }
        if (changed) await this.db.advance();
      },
    );
    this.db.writable = !remote.readOnly;
  }
  /** Resolve ALL pending groups together, including dependent edits. Call only after explicit UI choice. */
  async resolve(choice: 'local' | 'server'): Promise<void> {
    if (this.stopped) return;
    const revision = await this.db.revision();
    const remote = await this.transport.pull();
    if (this.stopped) return;
    if (remote.readOnly) throw new SyncError('readonly');
    this.db.writeGuard();
    await this.db.transaction(
      'rw',
      [
        ...tables.map((t) => this.db.records(t)),
        this.db.outbox,
        this.db.undoEntries,
        this.db.settings,
      ],
      async () => {
        if ((await this.db.revision()) !== revision)
          throw new Error('Dữ liệu đã đổi. Xem lại các bản trước khi chọn.');
        const pending = await this.db.outbox.toArray();
        const images: Command['images'] = [];
        if (choice === 'local') {
          for (const table of tables) {
            const ids = new Set(
              pending.flatMap((c) => c.images.filter((i) => i.table === table).map((i) => i.id)),
            );
            for (const id of ids) {
              const before = remote[table].find((r) => r.id === id);
              const local = await this.db.records(table).get(id);
              if (!before && !local) continue;
              const after: RecordValue | undefined = local
                ? {
                    ...local,
                    rev:
                      Math.max(
                        before?.rev ?? 0,
                        local.rev,
                        remote.versions?.find((v) => v.table === table && v.id === id)?.rev ?? 0,
                      ) + 1,
                    updatedAt: this.clock().toISOString(),
                  }
                : undefined;
              // Existing remote rows must advance exactly once.
              if (after && before) {
                after.rev = before.rev + 1;
                after.createdAt = before.createdAt;
              }
              images.push({ table, id, before, after });
              if (after) await this.db.records(table).put(after);
            }
          }
        }
        await this.db.outbox.clear();
        await this.db.undoEntries.clear();
        if (images.length)
          await this.db.outbox.add({
            id: createId(),
            sequence: (await this.db.revision()) + 1,
            images,
            state: 'pending',
          });
        if (choice === 'server')
          for (const table of tables) {
            await this.db.records(table).clear();
            await this.db.records(table).bulkPut(remote[table]);
          }
        await this.db.advance();
      },
    );
    await this.sync();
  }
}
