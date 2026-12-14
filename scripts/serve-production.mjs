import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
const root = resolve('dist/lich-ai/browser');
const port = Number(process.env['PORT'] ?? process.argv[2] ?? 43177);
const config = JSON.parse(await readFile('vercel.json', 'utf8'));
const testUpdates = process.env['PWA_TEST_UPDATES'] === '1';
let version = 1;
const originalIndex = await readFile(resolve(root, 'index.html'), 'utf8');
const manifest = JSON.parse(await readFile(resolve(root, 'ngsw.json'), 'utf8'));
const alternateIndex = originalIndex.replace(
  '</head>',
  '<meta name="e2e-release" content="2"></head>',
);
const alternateManifest = {
  ...manifest,
  appData: { ...manifest.appData, e2eRelease: 2 },
  hashTable: {
    ...manifest.hashTable,
    '/index.html': createHash('sha1').update(alternateIndex).digest('hex'),
  },
};
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(
      new URL(req.url ?? '/', `http://127.0.0.1:${port}`).pathname,
    );
    for (const rule of config.headers)
      if (rule.source === '/(.*)' || rule.source === pathname)
        for (const header of rule.headers) res.setHeader(header.key, header.value);
    if (process.env['SIDEKICK_LOCAL_ONLY_TEST'] === '1' && pathname === '/account-config.json') {
      res
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(
          JSON.stringify({
            enabled: false,
            supabaseUrl: '',
            publishableKey: '',
            registration: 'private',
            environment: 'local',
            readOnly: false,
          }),
        );
      return;
    }
    if (process.env['SIDEKICK_LOCAL_API_TEST'] === '1') {
      const csp = res.getHeader('Content-Security-Policy');
      res.setHeader(
        'Content-Security-Policy',
        String(csp).replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:54321"),
      );
    }
    if (
      process.env['SIDEKICK_LOCAL_API_TEST'] === '1' &&
      pathname === '/account-config.json' &&
      process.env['SIDEKICK_LOCAL_ACCOUNT_CONFIG']
    ) {
      const accountConfig = JSON.parse(process.env['SIDEKICK_LOCAL_ACCOUNT_CONFIG']);
      if (new URL(accountConfig.supabaseUrl).origin !== 'http://127.0.0.1:54321')
        throw new Error('Local test origin required');
      res
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify(accountConfig));
      return;
    }
    if (pathname.startsWith('/__test/')) {
      if (!testUpdates) {
        res.writeHead(404).end();
        return;
      }
      if (pathname === '/__test/version' && req.method === 'POST') {
        let input = '';
        for await (const chunk of req) input += chunk;
        version = JSON.parse(input).version === 2 ? 2 : 1;
        res
          .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          .end(JSON.stringify({ version }));
        return;
      }
      res.writeHead(404).end();
      return;
    }
    if (
      version === 2 &&
      (pathname === '/index.html' || pathname === '/' || pathname === '/ngsw.json')
    ) {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader(
        'Content-Type',
        pathname === '/ngsw.json' ? 'application/json' : 'text/html; charset=utf-8',
      );
      res.end(pathname === '/ngsw.json' ? JSON.stringify(alternateManifest) : alternateIndex);
      return;
    }
    let file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (!(await stat(file)).isFile()) file = resolve(root, 'index.html');
    } catch {
      if (pathname.includes('.')) {
        res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      file = resolve(root, 'index.html');
    }
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    if (extname(file) === '.html') res.setHeader('Cache-Control', 'no-cache');
    res.end(await readFile(file));
  } catch {
    res.writeHead(500).end('Không đọc được bản build.');
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log(`Production: http://127.0.0.1:${port} (${root})`),
);
for (const event of ['SIGTERM', 'SIGINT'])
  process.on(event, () => server.close(() => process.exit(0)));
