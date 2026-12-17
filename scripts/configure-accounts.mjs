import { writeFile, readFile } from 'node:fs/promises';
const url = process.env['SIDEKICK_SUPABASE_URL'];
const key = process.env['SIDEKICK_SUPABASE_PUBLISHABLE_KEY'];
const environment = process.env['SIDEKICK_ENVIRONMENT'] ?? 'local';
const registration = process.env['SIDEKICK_REGISTRATION'] ?? 'private';
if (
  !['local', 'staging', 'production'].includes(environment) ||
  !['private', 'invite', 'public'].includes(registration)
)
  throw new Error('Invalid account environment');
if (Boolean(url) !== Boolean(key)) throw new Error('Supply both URL and publishable key');
if (key && !key.startsWith('sb_publishable_'))
  throw new Error('Frontend requires sb_publishable_ key, never a secret key');
if (url) {
  const parsed = new URL(url);
  if (parsed.href !== parsed.origin + '/' || parsed.username || parsed.password)
    throw new Error('Supabase URL must be a plain origin without credentials, query or path');
  if (
    parsed.protocol !== 'https:' &&
    !(environment === 'local' && ['127.0.0.1', 'localhost'].includes(parsed.hostname))
  )
    throw new Error('HTTPS required');
}
const config = {
  enabled: Boolean(url),
  supabaseUrl: url ?? '',
  publishableKey: key ?? '',
  registration,
  reviewAuto: process.env['SIDEKICK_REVIEW_AUTO'] === '1',
  deviceWorkspace: Boolean(url) && registration === 'public' && process.env['SIDEKICK_DEVICE_WORKSPACE'] !== '0',
  emailConfirmationRequired: process.env['SIDEKICK_EMAIL_CONFIRMATION_REQUIRED'] !== '0',
  apiProxy: environment === 'production',
  environment,
  readOnly: process.env['SIDEKICK_READ_ONLY'] === '1',
  googleEnabled: process.env['SIDEKICK_GOOGLE_ENABLED'] === '1',
  googlePrivateVerified: process.env['SIDEKICK_GOOGLE_PRIVATE_VERIFIED'] === '1',
};
if (config.reviewAuto) {
  const asset = await readFile('public/SideKick-Auto.shortcut');
  if (asset.toString('ascii', 0, 4) !== 'AEA1')
    throw new Error('SideKick Auto must be signed before distribution');
}
let hostingConfig;
// Run before Vercel deploy so hosting sees the exact connect-src. Never deploy localhost.
if (process.argv.includes('--hosting')) {
  if (url && environment === 'local') throw new Error('Local API cannot be configured for hosting');
  const vercel = JSON.parse(await readFile('vercel.json', 'utf8'));
  vercel.rewrites = (vercel.rewrites ?? []).filter((rule) => rule.source !== '/api/supabase/:path*');
  if (url && environment === 'production')
    vercel.rewrites.unshift({
      source: '/api/supabase/:path*',
      destination: new URL(url).origin + '/:path*',
    });
  const csp = vercel.headers
    .flatMap((rule) => rule.headers)
    .find((h) => h.key === 'Content-Security-Policy');
  csp.value = csp.value.replace(
    /connect-src [^;]+;/,
    `connect-src 'self'${url ? ' ' + new URL(url).origin : ''};`,
  );
  hostingConfig = JSON.stringify(vercel, null, 2) + '\n';
}

// Validate the hosting target before writing either file.
await writeFile('public/account-config.json', JSON.stringify(config, null, 2) + '\n');
if (hostingConfig) await writeFile('vercel.json', hostingConfig);
