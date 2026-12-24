// Keep Angular's CLI flags, including custom output directories for release drills.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const args = process.argv.slice(2);
execFileSync(
  process.execPath,
  ['node_modules/@angular/cli/bin/ng.js', 'build', '--stats-json', ...args],
  { stdio: 'inherit' },
);
const flag = args.indexOf('--output-path');
const out =
  (flag >= 0 ? args[flag + 1] : args.find((a) => a.startsWith('--output-path='))?.slice(14)) ??
  'dist/lich-ai';
const root = join(out, 'browser');
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const { outputs } = await json(join(out, 'browser-stats.json'));
const main = Object.keys(outputs).find((k) => outputs[k].entryPoint === 'src/main.ts');
if (!main) throw new Error('Missing browser entry');
if (!/^main-[\w-]+\.js$/.test(main)) process.exit(0); // Unhashed development build.
const index = join(root, 'index.html');
const manifest = join(root, 'ngsw.json');
const [html, sw, config] = await Promise.all([
  readFile(index, 'utf8'),
  json(manifest),
  json(join(root, 'account-config.json')),
]);
const sha1 = (s) => createHash('sha1').update(s).digest('hex');
if (sw.hashTable['/index.html'] !== sha1(html)) throw new Error('Unexpected service worker entry');

// Hint shared UI and static imports only. Do not run any lazy module or fetch user data.
const hints = new Set();
function hint(path) {
  if (path === main || hints.has(path)) return;
  if (!/^chunk-[\w-]+\.js$/.test(path) || !sw.hashTable['/' + path])
    throw new Error('Unknown startup chunk');
  hints.add(path);
  for (const dep of outputs[path].imports)
    if (dep.kind === 'import-statement' && !dep.external) hint(dep.path);
}
for (const [path, chunk] of Object.entries(outputs)) {
  const entry = chunk.entryPoint ?? '';
  if (
    (config.enabled && entry.includes('@supabase/supabase-js/')) ||
    /^src\/app\/components\/(account|quick-entry|record-list|date-field|calendar)\.ts$/.test(entry)
  )
    hint(path);
}
const links = [...hints]
  .map((file) => '<link rel="modulepreload" href="/' + file + '" fetchpriority="low">')
  .join('');
const updated = html.replace('</body>', links + '</body>');
if (updated === html) throw new Error('Missing startup hints');
// Angular already generated the offline manifest. Only index.html changed.
sw.hashTable['/index.html'] = sha1(updated);
await writeFile(index, updated);
await writeFile(manifest, JSON.stringify(sw, null, 2));
console.log('Preloaded modules:', hints.size);

// Keep the worker URL and registration stable for installed PWAs. The worker
// itself is outside Angular's asset cache and updates via the browser.
const worker = join(root, 'ngsw-worker.js');
const receiptScript = await readFile(new URL('./push-receipt.js', import.meta.url), 'utf8');
await writeFile(worker, (await readFile(worker, 'utf8')) + '\n;\n' + receiptScript);
