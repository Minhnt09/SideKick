import type { SupabaseClient } from '@supabase/supabase-js';
import { AccountTransport } from './account-transport';
import type { Command } from '../../core/db/database';

const command: Command = { id: 'fixture-command', sequence: 1, images: [], state: 'pending' };
it('pins old account authorization even if shared session switches while building a request', async () => {
  let current = { user: { id: 'A' }, access_token: 'token-A' };
  let header = '';
  const client = {
    auth: { getSession: async () => ({ data: { session: current }, error: null }) },
    rpc: () => {
      current = { user: { id: 'B' }, access_token: 'token-B' };
      return {
        setHeader: (key: string, value: string) => {
          expect(key).toBe('Authorization');
          header = value;
          return Promise.resolve({ data: { ok: true }, error: null });
        },
      };
    },
  } as unknown as SupabaseClient;
  await new AccountTransport(client, 'A').send(command);
  expect(header).toBe('Bearer token-A');
});
it('refuses to send old account queue or read snapshot using a new account session', async () => {
  let requests = 0;
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'B' }, access_token: 'token-B' } },
        error: null,
      }),
    },
    rpc: () => {
      requests++;
    },
  } as unknown as SupabaseClient;
  const transport = new AccountTransport(client, 'A');
  await expect(transport.send(command)).rejects.toMatchObject({ code: 'auth' });
  await expect(transport.pull()).rejects.toMatchObject({ code: 'auth' });
  expect(requests).toBe(0);
});
it('executes lazy telemetry with the owning token and absorbs network failures', async () => {
  let executed = 0;
  let header = '';
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'A' }, access_token: 'token-A' } },
        error: null,
      }),
    },
    rpc: (name: string, payload: unknown) => {
      expect(name).toBe('report_sync_state');
      expect(payload).toEqual({ code: 'readonly', pending: 1 });
      return {
        setHeader: (_key: string, value: string) => {
          header = value;
          return {
            then: (_resolve: unknown, reject: (e: Error) => void) => {
              executed++;
              reject(new Error('Network unavailable'));
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
  await expect(new AccountTransport(client, 'A').report('readonly', 1)).resolves.toBeUndefined();
  expect(executed).toBe(1);
  expect(header).toBe('Bearer token-A');
});
