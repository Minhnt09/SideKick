import { readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';
const mode = process.argv[2];
if (!['private', 'public', 'instant'].includes(mode))
  throw new Error('Usage: node scripts/local-auth-mode.mjs private|public|instant');
const parsed = ts.parseConfigFileTextToJson(
  'config.jsonc',
  await readFile('supabase/config.jsonc', 'utf8'),
);
if (parsed.error) throw new Error('Invalid local config');
const config = parsed.config;
if (config.project_id !== 'lich-ai' || config.api.port !== 54321 || config.db.port !== 54322)
  throw new Error('Local fixture project only');
config.auth.site_url = 'http://127.0.0.1:43179';
config.auth.additional_redirect_urls = [
  'http://127.0.0.1:43179/',
  'http://127.0.0.1:43180/',
  'http://localhost:4200/',
];
config.auth.enable_signup = mode !== 'private';
config.auth.minimum_password_length = 8;
config.auth.email.enable_confirmations = mode !== 'instant';
config.auth.email.max_frequency = '2s';
config.auth.email.template = {
  confirmation: {
    subject: 'Xác minh email SideKick',
    content_path: './supabase/templates/confirmation.html',
  },
  recovery: {
    subject: 'Đặt lại mật khẩu SideKick',
    content_path: './supabase/templates/recovery.html',
  },
  invite: { subject: 'Lời mời SideKick', content_path: './supabase/templates/invite.html' },
};
// More fixture logins per IP than production; email and mutation limits are still exercised.
config.auth.rate_limit.sign_in_sign_ups = 300;
config.auth.rate_limit.email_sent = 120;
await writeFile('supabase/config.jsonc', JSON.stringify(config, null, 2) + '\n');
console.log(
  `Local Auth mode: ${mode}. Restart local Supabase to apply; no hosted project is changed.`,
);
