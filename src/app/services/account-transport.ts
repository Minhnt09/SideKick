import type { SupabaseClient } from '@supabase/supabase-js';
import type { Command } from '../../core/db/database';
import {
  tables,
  decode,
  SyncError,
  type Transport,
  type RemoteSnapshot,
} from '../../core/sync/transport';
import { commandChanges } from '../../core/sync/commands';
function failure(error: { code?: string; status?: number; message?: string }): never {
  const code = error.code;
  throw new SyncError(
    code === '22023' && error.message === 'invalid_batch'
      ? 'batch'
      : code === '40001'
        ? 'conflict'
        : code === '28000' || error.status === 401 || code?.startsWith('PGRST30')
          ? 'auth'
          : code === '55000'
            ? 'readonly'
            : code === '54000'
              ? 'rate'
              : code
                ? 'invalid'
                : 'network',
  );
}
export class AccountTransport implements Transport {
  constructor(
    private readonly client: SupabaseClient,
    private readonly accountId: string,
  ) {}
  private async authorization(): Promise<string> {
    const { data, error } = await this.client.auth.getSession();
    if (error || !data.session || data.session.user.id !== this.accountId)
      throw new SyncError('auth');
    // Pin the token before building the request. The shared SDK client can change
    // sessions while an old account request is waiting for a browser lock.
    return 'Bearer ' + data.session.access_token;
  }
  async report(code: 'conflict' | 'auth' | 'readonly' | 'error', pending: number): Promise<void> {
    try {
      const authorization = await this.authorization();
      // PostgREST builders are lazy: awaiting executes the request. Reporting is
      // best effort and must never impede the data path or switch account scope.
      await this.client
        .rpc('report_sync_state', { code, pending })
        .setHeader('Authorization', authorization);
    } catch {
      /* Reporting must not create an unhandled rejection during an outage. */
    }
  }
  async send(command: Command): Promise<void> {
    const authorization = await this.authorization();
    const { error } = await this.client
      .rpc(
        command.images.some((i) => i.table === 'incomes' || i.table === 'monthlyBudgets')
          ? 'apply_command_v2'
          : 'apply_command',
        {
          command_id: command.id,
          changes: commandChanges(command.images),
        },
      )
      .setHeader('Authorization', authorization);
    if (error) failure(error);
  }
  async pull(): Promise<RemoteSnapshot> {
    const authorization = await this.authorization();
    const { data, error } = await this.client
      .rpc('account_snapshot_v2')
      .setHeader('Authorization', authorization);
    if (error) failure(error);
    const result: RemoteSnapshot = {
      tasks: [],
      expenses: [],
      notes: [],
      incomes: [],
      monthlyBudgets: [],
      readOnly: data.readOnly === true,
      versions: data.versions,
      cursor: data.cursor,
    };
    for (const table of tables)
      result[table] = data[table].map((r: Record<string, unknown>) => decode(table, r));
    return result;
  }
  async probe(): Promise<{ cursor: string; readOnly: boolean }> {
    const authorization = await this.authorization();
    const { data, error } = await this.client
      .rpc('account_sync_state')
      .setHeader('Authorization', authorization);
    if (error) failure(error);
    return { cursor: data.cursor, readOnly: data.readOnly === true };
  }
}
