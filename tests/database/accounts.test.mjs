import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID, createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Deliberately fixed to local Supabase; this suite may never delete a remote account.
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
assert.equal(new URL(env.API_URL).hostname, '127.0.0.1');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, options);
const anonymous = createClient(env.API_URL, env.ANON_KEY, options);
const users = [];
const timestamp = '2026-11-30T00:00:00.000Z';
function row(table, id = 'shared', rev = 1) {
  const common = { id, rev, created_at: timestamp, updated_at: timestamp };
  if (table === 'tasks')
    return {
      ...common,
      title: 'Fixture task',
      status: 'todo',
      color: 'blue',
      created_by: 'manual',
      date: '2026-11-30',
      start: 540,
      end: 600,
    };
  if (table === 'expenses')
    return {
      ...common,
      date: '2026-11-30',
      text: 'Fixture expense',
      amount: 123456,
      category: 'food',
      created_by: 'quick',
    };
  return { ...common, title: 'Fixture note', body: 'Nội dung thử nghiệm' };
}
function change(table, after, expectedRev = 0) {
  return { table, id: after?.id ?? 'shared', expectedRev, after };
}
async function send(client, changes, id = randomUUID()) {
  return client.rpc('apply_command', { command_id: id, changes });
}
function ok(result) {
  assert.equal(result.error, null, JSON.stringify(result.error));
  return result.data;
}
function denied(result) {
  assert.ok(result.error, 'must be rejected');
}
async function account() {
  const email = `sidekick-test-${randomUUID()}@example.test`,
    password = 'Fixture-Only-Password-739!';
  const user = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user;
  users.push(user.id);
  const client = createClient(env.API_URL, env.ANON_KEY, options);
  ok(await client.auth.signInWithPassword({ email, password }));
  return { client, user, email, password };
}

test('Supabase API: ownership, atomic batches, revisions, receipts, constraints and recovery', async (t) => {
  try {
    const a = await account(),
      b = await account();
    await t.test('one-time iPhone pairing preserves the old device until confirmation',async()=>{
      const {client}=await account();
      const bank_code='MB', args={bank_code};
      const manual=async disconnect=>ok(await client.rpc('capture_pair',{bank_code,disconnect}));
      const start=async()=>ok(await client.rpc('capture_start',args));
      const exchange=async(pair_code,bank_code='MB')=>ok(await anonymous.rpc('capture_exchange',{pair_code,bank_code}));
      const verify=async device_key=>ok(await anonymous.rpc('capture_verify',{device_key,bank_code}));
      denied(await anonymous.rpc('capture_start',args));
      denied(await anonymous.rpc('capture_status'));
      const old=await manual(false);
      const stale=await start(),code=await start();
      assert.equal(await exchange(stale),null);
      assert.equal(await exchange(code,'VCB'),null);
      assert.deepEqual(ok(await b.client.rpc('capture_status')),{});
      assert.ok(ok(await client.rpc('capture_status')).MB.pending);
      const keys=await Promise.all([exchange(code),exchange(code)]);
      assert.equal(keys.filter(Boolean).length,1);
      const next=keys.find(Boolean);
      assert.ok(await verify(old));
      assert.ok(await verify(next));
      assert.ok(await verify(next));
      assert.equal(await verify(old),false);
      assert.equal(ok(await client.rpc('capture_status')).MB.pending,null);
      const candidate=await exchange(await start());
      ok(await client.rpc('capture_start',{bank_code,cancel_only:true}));
      assert.equal(await verify(candidate),false);
      assert.ok(await verify(next));
      const revoked=await exchange(await start());
      await manual(true);
      assert.equal(await verify(revoked),false);
      assert.equal(await verify(next),false);
      assert.deepEqual(ok(await client.rpc('capture_list')).items,[]);
    });
    await t.test('Auto maps apps without exposing the dedicated bank keys or posting transactions',async()=>{
      const {client}=await account();
      const bank_code='AUTO';
      const old=ok(await client.rpc('capture_pair',{bank_code:'MB',disconnect:false}));
      const pair_code=ok(await client.rpc('capture_start',{bank_code}));
      const device_key=ok(await anonymous.rpc('capture_exchange',{pair_code,bank_code}));
      assert.ok(ok(await anonymous.rpc('capture_verify',{device_key,bank_code})));
      const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19);
      const bank_time=local_time.slice(0,10).split('-').reverse().join('/')+' '+local_time.slice(11,16);
      const input={device_key,local_time,signed_vnd:'-5000'};
      const send=async (changes={})=>ok(await anonymous.rpc('capture_auto',{...input,bank_time,source_app:'MB Bank',...changes}));
      assert.equal(ok(await anonymous.rpc('capture_receive',input)),false);
      for(const invalid of [{source_app:'Unknown'},{bank_time:'31/02/26 12:11'},{device_key:old},{signed_vnd:'0'},{bank_time:'01/01/01 00:00'}])
        assert.equal(await send(invalid),false);
      for(const name of ['MB Bank','MB Bank','VCB Digibank','Techcombank','ACB ONE','BIDV SmartBanking'])
        assert.ok(await send({source_app:name}));
      const items=ok(await client.rpc('capture_list')).items;
      assert.deepEqual(items.map(i=>i.bank).sort(),['ACB','BIDV','MB','TCB','VCB']);
      assert.ok(items.every(i=>i.state==='pending' && i.amount===-5000));
      assert.ok(ok(await client.rpc('capture_status')).AUTO.received);
      assert.equal(ok(await client.rpc('account_snapshot_v2')).expenses.length,0);
      ok(await client.rpc('capture_pair',{bank_code,disconnect:true}));
      assert.equal(await send(),false);
      assert.ok(ok(await anonymous.rpc('capture_verify',{device_key:old,bank_code:'MB'})));
    });
    await t.test('iOS inbox is scoped, revocable and commits each decision once',async()=>{
      const {client}=await account()
      const pair={bank_code:'VCB',disconnect:false}
      denied(await anonymous.rpc('capture_pair',pair))
      const device_key=ok(await client.rpc('capture_pair',pair))
      const local_time=new Date(Date.now()+7*3600000).toISOString().slice(0,19)
      const payload={device_key,local_time,signed_vnd:'-35000'}
      const receive=async data=>ok(await anonymous.rpc('capture_receive',data))
      assert.equal(await receive({...payload,signed_vnd:'OTP 123456'}),false)
      assert.equal(await receive(payload),true)
      assert.equal(await receive(payload),true)
      const list=async c=>ok(await c.rpc('capture_list')).items
      const items=await list(client)
      assert.equal(items.length,1)
      assert.equal((await list(b.client)).length,0)
      const args={item_id:items[0].id,decision:'save',details:{group:'food',text:'Fixture'}}
      assert.equal(ok(await b.client.rpc('capture_decide',args)),false)
      const results=await Promise.all([client.rpc('capture_decide',args),client.rpc('capture_decide',args)])
      assert.deepEqual(results.map(ok).sort(),[false,true])
      assert.equal(ok(await client.rpc('account_snapshot_v2')).expenses.length,1)
      assert.equal(ok(await client.rpc('capture_decide',{...args,decision:'undo'})),true)
      assert.equal(ok(await client.rpc('account_snapshot_v2')).expenses.length,0)
      ok(await client.rpc('capture_pair',{...pair,disconnect:true}))
      assert.equal(await receive(payload),false)
    });
    await t.test('anonymous cannot read or write any table or RPC', async () => {
      for (const table of ['tasks', 'expenses', 'notes']) {
        denied(await anonymous.from(table).select('*'));
        denied(await anonymous.from(table).insert({ ...row(table), user_id: a.user.id }));
      }
      denied(await anonymous.rpc('account_snapshot'));
      denied(await anonymous.rpc('account_sync_state'));
      denied(await send(anonymous, [change('notes', row('notes'))]));
    });
    for (const table of ['tasks', 'expenses', 'notes']) {
      await t.test(
        `${table}: A and B retain same legacy ID with isolated CRUD through API`,
        async () => {
          ok(await send(b.client, [change(table, row(table))]));
          assert.deepEqual(ok(await a.client.from(table).select('*').eq('user_id', b.user.id)), []);
          for (const client of [a.client, b.client])
            for (const operation of [
              () => client.from(table).insert({ ...row(table, 'forged'), user_id: b.user.id }),
              () => client.from(table).update({ rev: 999 }).eq('user_id', b.user.id),
              () => client.from(table).delete().eq('user_id', b.user.id),
            ])
              denied(await operation());
          denied(
            await send(a.client, [change(table, { ...row(table, 'forged'), user_id: b.user.id })]),
          );
          denied(await send(a.client, [{ ...change(table, row(table)), user_id: b.user.id }]));
          denied(await send(a.client, [change(table, row(table, 'shared', 2), 1)]));
          denied(await send(a.client, [{ table, id: 'shared', expectedRev: 1, after: null }]));
          ok(await send(a.client, [change(table, row(table))]));
          ok(await send(a.client, [change(table, row(table, 'shared', 2), 1)]));
          assert.equal(ok(await b.client.from(table).select('rev')).at(0).rev, 1);
          denied(await send(a.client, [change(table, row(table, 'shared', 2), 1)]));
          ok(await send(a.client, [{ table, id: 'shared', expectedRev: 2, after: null }]));
          assert.equal(ok(await a.client.from(table).select('*')).length, 0);
          assert.equal(ok(await b.client.from(table).select('*')).length, 1);
        },
      );
    }
    await t.test(
      'batch rolls back on invalid row; retries exactly once; changed payload rejected',
      async () => {
        const changes = [
          change('tasks', row('tasks', 'atomic')),
          change('expenses', { ...row('expenses', 'atomic'), amount: -1 }),
        ];
        denied(await send(a.client, changes));
        assert.equal(ok(await a.client.from('tasks').select('*').eq('id', 'atomic')).length, 0);
        const batch = ['tasks', 'expenses', 'notes'].map((table) =>
          change(table, row(table, 'restore')),
        );
        const id = randomUUID();
        ok(await send(a.client, batch, id));
        ok(await send(a.client, batch, id));
        denied(await send(a.client, [change('notes', row('notes', 'different'))], id));
        const snapshot = ok(await a.client.rpc('account_snapshot'));
        for (const table of ['tasks', 'expenses', 'notes'])
          assert.equal(snapshot[table].filter((r) => r.id === 'restore').length, 1);
      },
    );
    await t.test(
      'SQL rejects bad date, incomplete time pair, invalid enum and fractional VND',
      async () => {
        for (const [table, patch] of [
          ['tasks', { date: '2026-02-30' }],
          ['tasks', { end: null }],
          ['tasks', { status: 'bad' }],
          ['expenses', { amount: 1.5 }],
          ['notes', { body: 'x'.repeat(50001) }],
        ]) {
          denied(await send(a.client, [change(table, { ...row(table, randomUUID()), ...patch })]));
        }
      },
    );
    await t.test(
      'delete tombstone blocks stale recreation and preserves undo version',
      async () => {
        denied(await send(a.client, [change('notes', row('notes', 'shared', 1))]));
        ok(await send(a.client, [change('notes', row('notes', 'shared', 3))]));
        denied(await send(a.client, [change('notes', row('notes', 'shared', 2), 1)]));
      },
    );
    await t.test('read-only retains reads, blocks new writes, accepts receipt retry', async () => {
      const retryId = randomUUID(),
        retryChanges = [change('notes', row('notes', 'receipt-readonly'))];
      ok(await send(a.client, retryChanges, retryId));
      execFileSync('psql', [
        env.DB_URL,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        'update private.controls set read_only=true',
      ]);
      try {
        assert.equal(ok(await a.client.rpc('account_snapshot')).readOnly, true);
        ok(await send(a.client, retryChanges, retryId));
        denied(await send(a.client, [change('notes', row('notes', 'readonly'))]));
      } finally {
        execFileSync('psql', [env.DB_URL, '-c', 'update private.controls set read_only=false']);
      }
    });
    await t.test(
      'refreshing an old password session is insufficient to delete; telemetry accepts only technical codes',
      async () => {
        const now = Math.floor(Date.now() / 1000);
        const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
          'base64url',
        );
        const payload = Buffer.from(
          JSON.stringify({
            sub: a.user.id,
            role: 'authenticated',
            aud: 'authenticated',
            exp: now + 3600,
            iat: now,
            amr: [{ method: 'password', timestamp: now - 3600 }],
          }),
        ).toString('base64url');
        const signature = createHmac('sha256', env.JWT_SECRET)
          .update(header + '.' + payload)
          .digest('base64url');
        const old = createClient(env.API_URL, env.ANON_KEY, {
          ...options,
          global: {
            headers: { Authorization: 'Bearer ' + header + '.' + payload + '.' + signature },
          },
        });
        ok(await old.rpc('account_snapshot'));
        denied(await old.rpc('delete_my_account'));
        ok(await a.client.rpc('report_sync_state', { code: 'conflict', pending: 2 }));
        denied(
          await a.client.rpc('report_sync_state', { code: 'personal note contents', pending: 2 }),
        );
        denied(await anonymous.rpc('report_sync_state', { code: 'auth', pending: 0 }));
      },
    );
    await t.test(
      'OAuth deletion requires Google identity and recent provider authentication, not refresh',
      async () => {
        const c = await account();
        const now = Math.floor(Date.now() / 1000);
        const clientFor = (method, timestamp) => {
          const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
            'base64url',
          );
          const payload = Buffer.from(
            JSON.stringify({
              sub: c.user.id,
              role: 'authenticated',
              aud: 'authenticated',
              exp: now + 3600,
              iat: now,
              amr: [{ method, timestamp }],
            }),
          ).toString('base64url');
          const signature = createHmac('sha256', env.JWT_SECRET)
            .update(header + '.' + payload)
            .digest('base64url');
          return createClient(env.API_URL, env.ANON_KEY, {
            ...options,
            global: {
              headers: { Authorization: 'Bearer ' + header + '.' + payload + '.' + signature },
            },
          });
        };
        denied(await clientFor('oauth', now).rpc('delete_my_account'));
        // Identity fixture only: this is not a real Google provider exchange.
        execFileSync(
          'psql',
          [
            env.DB_URL,
            '-v',
            'ON_ERROR_STOP=1',
            '-c',
            `insert into auth.identities (id, user_id, provider_id, provider, identity_data) values ('${randomUUID()}', '${c.user.id}', '${c.user.id}', 'google', '{"sub":"fixture"}')`,
          ],
          { stdio: 'pipe' },
        );
        denied(await clientFor('oauth', now - 3600).rpc('delete_my_account'));
        denied(await clientFor('token_refresh', now).rpc('delete_my_account'));
        denied(await clientFor('oauth', now + 3600).rpc('delete_my_account'));
        ok(await clientFor('oauth', now).rpc('delete_my_account'));
        denied(await c.client.rpc('account_snapshot'));
      },
    );
    await t.test('account deletion cascades all three tables and rejects old JWT', async () => {
      ok(await b.client.rpc('delete_my_account'));
      denied(await b.client.rpc('account_snapshot'));
      denied(await b.client.rpc('account_sync_state'));
      denied(await send(b.client, [change('notes', row('notes', 'after-delete'))]));
      for (const table of ['tasks', 'expenses', 'notes'])
        assert.equal(ok(await admin.from(table).select('*').eq('user_id', b.user.id)).length, 0);
    });
    await t.test('email resend cooldown enforced by Auth API', async () => {
      const email = `cooldown-${randomUUID()}@example.test`;
      const user = ok(
        await admin.auth.admin.createUser({
          email,
          password: 'Cooldown-Fixture-938!',
          email_confirm: false,
        }),
      ).user;
      users.push(user.id);
      ok(await anonymous.auth.resend({ type: 'signup', email }));
      const second = await anonymous.auth.resend({ type: 'signup', email });
      assert.equal(second.error?.status, 429);
    });
    await t.test('rate limit enforced server-side', async () => {
      const c = await account();
      for (let i = 0; i < 120; i++)
        ok(await send(c.client, [change('notes', row('notes', 'rate-' + i))]));
      const rejected = await send(c.client, [change('notes', row('notes', 'rate-121'))]);
      assert.equal(rejected.error?.code, '54000');
    });
  } finally {
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }
});

test('finance V2 isolates owners, shares receipts, and leaves the V1 shape intact', async () => {
  const a = await account(),
    b = await account();
  try {
    const receipt = randomUUID();
    const common = { created_at: timestamp, updated_at: timestamp, rev: 1 };
    const income = {
      ...common,
      id: 'salary',
      amount: 18000000,
      source: 'salary',
      date: '2026-12-14',
      created_by: 'manual',
      text: 'Lương',
    };
    const budget = { ...common, id: '2026-12', cap: 9000000 };
    const changes = [change('incomes', income), change('monthlyBudgets', budget)];
    const write = (id, changes) => a.client.rpc('apply_command_v2', { command_id: id, changes });
    denied(await anonymous.rpc('account_snapshot_v2'));
    denied(await send(a.client, changes));
    ok(await write(receipt, changes));
    ok(await write(receipt, changes));
    denied(await write(randomUUID(), changes));
    denied(
      await write(randomUUID(), [change('incomes', { ...income, id: 'bad', user_id: b.user.id })]),
    );
    denied(
      await write(randomUUID(), [
        change('notes', row('notes')),
        change('monthlyBudgets', { ...budget, id: '2026-13' }),
      ]),
    );
    const old = ok(await a.client.rpc('account_snapshot'));
    assert.equal(old.incomes, undefined);
    assert.equal(old.monthlyBudgets, undefined);
    assert.equal(old.versions.length, 0);
    assert.equal(old.notes.length, 0);
    const legacy = change('expenses', row('expenses'));
    const legacyId = randomUUID();
    ok(await send(a.client, [legacy], legacyId));
    ok(await write(legacyId, [legacy]));
    const full = ok(await a.client.rpc('account_snapshot_v2'));
    assert.equal(full.incomes.length, 1);
    assert.equal(full.monthlyBudgets[0].cap, 9000000);
    assert.equal(full.expenses.length, 1);
    for (const table of ['incomes', 'monthlyBudgets']) {
      assert.deepEqual(ok(await b.client.from(table).select('*')), []);
      assert.deepEqual(ok(await b.client.rpc('account_snapshot_v2'))[table], []);
      denied(await a.client.from(table).delete().eq('user_id', a.user.id));
    }
  } finally {
    for (const u of [a, b]) await admin.auth.admin.deleteUser(u.user.id);
  }
});
