import type { SupabaseClient } from '@supabase/supabase-js';
import type { Command } from '../../core/db/database';
import {
  tables,
  encode,
  decode,
  SyncError,
  type Transport,
  type RemoteSnapshot,
} from '../../core/sync/transport';
function failure(error: { code?: string; status?: number; message?: string }): never {
  const code = error.code;
  throw new SyncError(
    code === '40001'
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
      .rpc('apply_command', {
        command_id: command.id,
        changes: command.images.map((i) => ({
          table: i.table,
          id: i.id,
          expectedRev: i.before?.rev ?? 0,
          after: i.after ? encode(i.after) : null,
        })),
      })
      .setHeader('Authorization', authorization);
    if (error) failure(error);
  }
  async pull(): Promise<RemoteSnapshot> {
    const authorization = await this.authorization();
    const { data, error } = await this.client
      .rpc('account_snapshot')
      .setHeader('Authorization', authorization);
    if (error) failure(error);
    const result: RemoteSnapshot = {
      tasks: [],
      expenses: [],
      notes: [],
      readOnly: data.readOnly === true,
      versions: data.versions,
    };
    for (const table of tables)
      result[table] = data[table].map((r: Record<string, unknown>) => decode(table, r));
    return result;
  }
}
