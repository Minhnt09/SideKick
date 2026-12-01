import { assertStagingRole } from './staging/role-guard.mjs';
// Creates/reuses one persistent synthetic fixture for the user-operated iPhone test.
// Credentials stay in ignored tmp/ with mode 0600. Never log them or auto-delete while awaiting results.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const ref = 'fcnosvzmzwtqlufpbelr';
assertStagingRole(ref);
const latestPath = 'docs/reviews/staging/guest-preview-deployment.json';
const latest = existsSync(latestPath)
  ? JSON.parse(readFileSync(latestPath, 'utf8'))
  : {
      app: 'https://sidekick-av4rfkbhm-minh-nt.vercel.app',
      deployment: 'dpl_Ev7m1e4wvzbmbacdHhKgKeegg5tB',
    };
const app = latest.app;
const deployment = latest.deployment;
assert.equal(new URL(app).protocol, 'https:');
assert.match(new URL(app).hostname, /^sidekick-[a-z0-9]+-minh-nt\.vercel\.app$/);
const cli = (command, args) => {
  try {
    return JSON.parse(
      execFileSync('npx', [command, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 4e6,
      }),
    );
  } catch {
    throw new Error('Unable to verify staging access; credential output omitted');
  }
};
assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref);
assert.ok(
  cli('supabase', ['projects', 'list', '-o', 'json']).some(
    (p) => p.id === ref && p.name === 'sidekick-staging',
  ),
);
const inspection = cli('--yes', ['vercel', 'inspect', deployment, '--scope', 'minh-nt', '--json']);
const preview = inspection.deployment ?? inspection;
assert.equal(preview.environment ?? preview.target, 'preview');
assert.equal(preview.readyState, 'READY');
assert.equal(preview.url.startsWith('https://') ? preview.url : 'https://' + preview.url, app);
const metadata = cli('--yes', [
  'vercel',
  'api',
  '/v13/deployments/' + deployment,
  '--scope',
  'minh-nt',
]);
assert.equal(metadata.projectId, 'prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X');
const keys = cli('supabase', ['projects', 'api-keys', '--remote=' + ref, '--reveal', '-o', 'json']);
const publishable = keys.find((k) => k.type === 'publishable')?.api_key;
const adminKey = keys.find((k) => k.name === 'service_role')?.api_key;
assert.ok(publishable?.startsWith('sb_publishable_') && adminKey);
const settings = await (
  await fetch('https://' + ref + '.supabase.co/auth/v1/settings', {
    headers: { apikey: publishable },
  })
).json();
assert.equal(settings.disable_signup, true);
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient('https://' + ref + '.supabase.co', adminKey, opts);
const dir = 'tmp/iphone-pwa';
mkdirSync(dir, { recursive: true, mode: 0o700 });
chmodSync(dir, 0o700);
const credentialsPath = dir + '/credentials.json';
let account;
if (existsSync(credentialsPath)) {
  account = JSON.parse(readFileSync(credentialsPath, 'utf8'));
  assert.equal(account.projectRef, ref);
  assert.match(new URL(account.app).hostname, /^sidekick-[a-z0-9]+-minh-nt\.vercel\.app$/);
  account.app = app;
  writeFileSync(credentialsPath, JSON.stringify(account, null, 2) + '\n', { mode: 0o600 });
  assert.match(account.email, /^iphone-[a-f0-9-]+@example\.test$/);
  const check = await admin.auth.admin.getUserById(account.id);
  assert.ok(!check.error && check.data.user.email === account.email);
} else {
  const email = 'iphone-' + randomUUID() + '@example.test',
    password = 'Sk-' + randomBytes(18).toString('base64url');
  const user = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { testPurpose: 'SideKick user-operated iPhone PWA acceptance' },
  });
  assert.ok(!user.error && user.data.user, 'Cannot create phone fixture');
  account = {
    projectRef: ref,
    app,
    deployment,
    id: user.data.user.id,
    email,
    password,
    createdAt: new Date().toISOString(),
  };
  writeFileSync(credentialsPath, JSON.stringify(account, null, 2) + '\n', { mode: 0o600 });
}
chmodSync(credentialsPath, 0o600);
const client = createClient('https://' + ref + '.supabase.co', publishable, opts);
assert.ok(
  !(await client.auth.signInWithPassword({ email: account.email, password: account.password }))
    .error,
  'Fixture sign-in failed',
);
let snap = await client.rpc('account_snapshot');
assert.ok(!snap.error);
if (!existsSync(dir + '/baseline.json')) {
  // Refuse to seed over any prior phone activity after a partially completed setup.
  const empty = snap.data.tasks.length + snap.data.expenses.length + snap.data.notes.length === 0;
  if (empty) {
    const now = new Date().toISOString(),
      common = { created_at: now, updated_at: now, rev: 1 };
    const changes = [
      {
        table: 'tasks',
        id: 'iphone-baseline-scheduled',
        expectedRev: 0,
        after: {
          ...common,
          id: 'iphone-baseline-scheduled',
          title: 'iPhone · Việc có lịch mẫu',
          date: '2026-11-30',
          start: 540,
          end: 600,
          status: 'todo',
          color: 'blue',
          created_by: 'manual',
        },
      },
      {
        table: 'tasks',
        id: 'iphone-baseline-unscheduled',
        expectedRev: 0,
        after: {
          ...common,
          id: 'iphone-baseline-unscheduled',
          title: 'iPhone · Việc chưa lịch mẫu',
          status: 'todo',
          color: 'green',
          created_by: 'manual',
        },
      },
      {
        table: 'expenses',
        id: 'iphone-baseline-expense',
        expectedRev: 0,
        after: {
          ...common,
          id: 'iphone-baseline-expense',
          date: '2026-11-30',
          text: 'iPhone · Chi mẫu',
          amount: 45000,
          category: 'other',
          created_by: 'manual',
        },
      },
      {
        table: 'notes',
        id: 'iphone-baseline-note',
        expectedRev: 0,
        after: {
          ...common,
          id: 'iphone-baseline-note',
          title: 'iPhone · Note ban đầu',
          body: 'Dữ liệu giả. Giữ nguyên để đối chiếu PWA offline.',
        },
      },
    ];
    const result = await client.rpc('apply_command', { command_id: randomUUID(), changes });
    assert.ok(!result.error, 'Fixture seed failed');
  }
  snap = await client.rpc('account_snapshot');
  assert.ok(!snap.error);
  assert.ok(
    snap.data.tasks.some((r) => r.id === 'iphone-baseline-scheduled') &&
      snap.data.tasks.some((r) => r.id === 'iphone-baseline-unscheduled') &&
      snap.data.expenses.some((r) => r.id === 'iphone-baseline-expense') &&
      snap.data.notes.some((r) => r.id === 'iphone-baseline-note'),
  );
  writeFileSync(dir + '/baseline.json', JSON.stringify(snap.data, null, 2) + '\n', { mode: 0o600 });
}
writeFileSync(
  dir + '/THONG-TIN-DANG-NHAP.md',
  `# Tài khoản thử iPhone — riêng tư\n\nPreview: ${app}\n\nĐăng nhập Vercel của team trong Safari nếu được hỏi, sau đó đăng nhập SideKick:\n\n- Email: ${account.email}\n- Mật khẩu: ${account.password}\n\nChỉ dùng dữ liệu giả. Email example.test không nhận thư; chưa dùng Quên mật khẩu.\nTài khoản được giữ đến khi bạn báo kết quả. Không commit hoặc chia sẻ file này.\nHướng dẫn: docs/08-nghiem-thu-thiet-bi-va-phat-hanh.md.\n`,
  { mode: 0o600 },
);
await client.auth.signOut({ scope: 'local' });
mkdirSync('docs/reviews/staging', { recursive: true });
const reportPath = 'docs/reviews/staging/iphone-pwa-preparation.json';
const previous = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, 'utf8')) : {};
writeFileSync(
  reportPath,
  JSON.stringify(
    {
      ...previous,
      app,
      deployment,
      supabaseProject: ref,
      preparedAt: previous.preparedAt ?? new Date().toISOString(),
      lastValidatedAt: new Date().toISOString(),
      device: 'iPhone (user-operated; model/iOS not supplied yet)',
      status: previous.status ?? 'prepared-awaiting-physical-device',
      serverSignupDisabled: true,
      syntheticAccountCreated: true,
      emailSent: false,
      credentialFileIgnored: true,
      credentialFileMode: '0600',
      baseline: { scheduledTasks: 1, unscheduledTasks: 1, expenses: 1, notes: 1 },
      cleanup:
        'Keep only this explicitly provisioned account until user submits device results; ID stored privately',
      physicalDevicePassed: previous.physicalDevicePassed ?? false,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  'iPhone fixture ready. Credentials: tmp/iphone-pwa/THONG-TIN-DANG-NHAP.md (0600). Physical test pending.',
);
