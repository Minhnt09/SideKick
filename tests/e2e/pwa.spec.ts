import { editorSubmit } from '../editor-selectors';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFile, mkdir } from 'node:fs/promises';
import { reviewPath } from './review-output';

async function unscheduled(page: Page, width: number) {
  if (width < 1024) await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  else {
    await page.getByRole('button', { name: 'Việc có lịch', exact: true }).click();
    await page.locator('.daily-overview > summary').filter({hasText:'Danh sách công việc'}).click();
    await expect(page.locator('app-unscheduled')).toBeVisible();
    await page.getByLabel('Tên việc mới').scrollIntoViewIfNeeded();
  }
  await expect(page.getByLabel('Tên việc mới')).toBeVisible();
}
test.beforeEach(async ({ request }) => {
  await request.post('/__test/version', { data: { version: 1 } });
});
async function controlled(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''), {
      timeout: 30000,
    })
    .toContain('/ngsw-worker.js');
  await expect(page.locator('.offline-state')).toHaveAttribute('data-state', 'ready', { timeout: 30000 });
  await expect(page.locator('.offline-state')).toBeHidden();
}
async function save(page: Page) {
  await page.locator(editorSubmit).click();
  if (await page.locator('.note-editor-toolbar').count()) {
    await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
    await page.getByRole('button', { name: 'Quay lại danh sách', exact: true }).click();
  }
  await expect(page.locator('form.form-panel')).toHaveCount(0);
}
test('startup reuses a single config request and preloads only versioned offline modules', async ({ page, request }) => {
  const configs: string[] = [];
  page.on('request', r => {
    if (new URL(r.url()).pathname === '/account-config.json') configs.push(r.url());
  });
  await page.goto('/chi-tieu');
  await expect(page.locator('.stats')).toBeVisible();
  const manifest = await (await request.get('/ngsw.json')).json();
  const paths = await page.locator('link[rel=modulepreload]').evaluateAll(links =>
    links.map(link => link.getAttribute('href')!),
  );
  expect(paths.length).toBeGreaterThan(0);
  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) {
    expect(path).toMatch(/^\/chunk-[\w-]+\.js$/);
    expect(manifest.hashTable[path]).toBeTruthy();
  }
  expect(manifest.hashTable['/account-config.json']).toBeUndefined();
  expect(configs).toHaveLength(1);
  await controlled(page);
  await page.reload();
  await expect(page.locator('.stats')).toBeVisible();
  expect(configs).toHaveLength(2);
});

test('production: manifest/token/icon, headers/CSP và route con không 404', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/note');
  await expect(page.getByRole('heading', { name: 'Ghi chú', exact: true })).toBeVisible();
  await controlled(page);
  await page.locator('.settings-toggle').click();
  for (const theme of ['dark', 'light'] as const) {
    await page.getByRole('button', { name: theme === 'dark' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng', exact: true }).click();
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest-' + theme + '.webmanifest',
    );
    const response = await request.get('/manifest-' + theme + '.webmanifest');
    const data = await response.json();
    expect(data).toMatchObject({
      name: 'SideKick',
      lang: 'vi',
      display: 'standalone',
      start_url: '/',
      scope: '/',
    });
    const background = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--calendar-background').trim(),
    );
    expect(data.theme_color).toBe(background);
    expect(data.background_color).toBe(background);
    for (const size of [192, 512])
      for (const purpose of ['any', 'maskable']) {
        const icon = data.icons.find(
          (i: { sizes: string; purpose: string }) =>
            i.sizes === `${size}x${size}` && i.purpose === purpose,
        );
        expect(icon).toBeTruthy();
        const bytes = await (await request.get(icon.src)).body();
        expect(bytes.readUInt32BE(16)).toBe(size);
        expect(bytes.readUInt32BE(20)).toBe(size);
      }
  }
  for (const path of ['/index.html', '/ngsw-worker.js', '/ngsw.json', '/manifest.webmanifest']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-cache');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(response.headers()['content-security-policy']).not.toContain('unsafe-eval');
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ghi chú', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test('offline reload mở đủ route và giữ việc/khoản chi/Note, phông có cache', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Việc offline');
  await save(page);
  const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
  await input.fill('Thêm việc Chưa lịch offline');
  await input.press('Enter');
  await expect(input).toHaveValue('');

  await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
  await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
  await page.getByLabel('Nội dung', { exact: true }).fill('Chi offline');
  await page.getByLabel('Số tiền VND').fill('60000');
  await save(page);
  await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await page.getByRole('button', { name: '+ Ghi chú' }).click();
  await page.getByLabel('Tên', { exact: true }).fill('Note offline');
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung giữ trong IndexedDB');
  await save(page);
  await controlled(page);
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const urls: string[] = [];
    for (const key of keys)
      for (const request of await (await caches.open(key)).keys()) urls.push(request.url);
    return urls;
  });
  expect(cached.some((url) => url.endsWith('.woff2'))).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await context.setOffline(true);
  await page.reload();
  await controlled(page);
  await expect(page.locator('.note-row')).toContainText('Note offline');
  await page.goto('/chi-tieu');
  await page.getByRole('button', {name: 'Theo ngày', exact: true}).click();
  await page.locator('.month-day[aria-pressed=true]').click();
  await expect(page.getByRole('region', { name: 'Danh sách', exact: true })).toContainText('Chi offline');
  await page.goto('/chua-xep-lich');
  await expect(page.getByLabel('Tên công việc', {exact:true})).toHaveValue('Chưa lịch offline');
  await page.goto('/');
  await expect(page.locator('.calendar-task')).toContainText('Việc offline');
  await context.setOffline(false);
});
for (const width of [390, 1440])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`update thật giữ dữ liệu/nháp, axe ${width} ${colorScheme}`, async ({ page, request }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/');
      await controlled(page);
      await unscheduled(page, width);
      await page.getByLabel('Tên việc mới').fill('Giữ qua cập nhật');
      await page.getByRole('button', { name: 'Thêm việc', exact: true }).click();
      await expect(page.getByLabel('Tên việc mới')).toHaveValue('');
      await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
      await page.getByRole('button', { name: '+ Ghi chú' }).click();
      const pausedAt = new Date(Date.now() + 1000);
      await page.clock.install({ time: new Date(pausedAt.getTime() - 1000) });
      await page.clock.pauseAt(pausedAt);
      await page.getByLabel('Tên', { exact: true }).fill('Nháp an toàn');
      await page.getByLabel('Nội dung', { exact: true }).fill('Không mất khi có bản mới');
      let navigations = 0;
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) navigations++;
      });
      await page.clock.runFor(100);
      // The worker has a real clock. Observe its actual ready message before
      // advancing Angular's paused rendering clock (without triggering autosave).
      await page.evaluate(() => {
        Reflect.set(window, 'updateReadyObserved', false);
        navigator.serviceWorker.addEventListener('message', event => {
          if (event.data?.type === 'VERSION_READY') Reflect.set(window, 'updateReadyObserved', true);
        });
      });
      await request.post('/__test/version', { data: { version: 2 } });
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expect.poll(() => page.evaluate(() => Reflect.get(window, 'updateReadyObserved')), { timeout: 60000 }).toBe(true);
      await page.clock.runFor(100);
      const notice = page.getByRole('region', { name: 'Cập nhật ứng dụng' });
      await expect(notice).toContainText('Có phiên bản SideKick mới', { timeout: 60000 });
      await expect(notice.getByRole('button', { name: 'Cập nhật SideKick' })).toBeDisabled();
      const reloadBox = await notice.getByRole('button', { name: 'Cập nhật SideKick' }).boundingBox();
      if (!reloadBox) throw new Error('Thiếu nút cập nhật');
      expect(
        await page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.update-notice'),
          { x: reloadBox.x + reloadBox.width / 2, y: reloadBox.y + reloadBox.height / 2 },
        ),
      ).toBe(true);
      await expect(page.getByLabel('Tên', { exact: true })).toHaveValue('Nháp an toàn');
      await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue(
        'Không mất khi có bản mới',
      );
      expect(navigations).toBe(0);
      const directory = reviewPath('v0.2');
      await mkdir(directory, { recursive: true });
      await page.clock.resume();
      const draftAxe = await new AxeBuilder({ page }).analyze();
      await page.screenshot({
        path: `${directory}/${width}-${colorScheme}-update-draft.png`,
        fullPage: true,
      });
      await save(page);
      await expect(notice.getByRole('button', { name: 'Cập nhật SideKick' })).toBeEnabled();
      await notice.getByRole('button', { name: 'Cập nhật SideKick' }).click();
      await expect(page.locator('meta[name="e2e-release"]')).toHaveAttribute('content', '2');
      await expect(page.locator('.note-row')).toContainText('Nháp an toàn');
      await unscheduled(page, width);
      if(width < 1024) await expect(page.getByLabel('Tên công việc', {exact:true})).toHaveValue('Giữ qua cập nhật');
      else await expect(page.getByRole('region', {name:'Danh sách chưa xếp lịch',exact:true})).toContainText('Giữ qua cập nhật');
      await page.getByRole('button', { name: 'Sao lưu', exact: true }).click();
      await expect(page.getByLabel('Trạng thái lưu trữ')).toContainText(/giữ bền/);
      const settingsAxe = await new AxeBuilder({ page }).analyze();
      await page.screenshot({
        path: `${directory}/${width}-${colorScheme}-settings.png`,
        fullPage: true,
      });
      await writeFile(
        `${directory}/axe-${width}-${colorScheme}.json`,
        JSON.stringify({ draft: draftAxe.violations, settings: settingsAxe.violations }, null, 2),
      );
      expect(
        [...draftAxe.violations, ...settingsAxe.violations].filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        ),
      ).toEqual([]);
    });
test('persist sau lần ghi đầu, không hỏi lại khi bị từ chối; Sao lưu báo đúng', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.set(window, 'persistCalls', 0);
    Object.defineProperty(navigator.storage, 'persisted', {
      configurable: true,
      value: async () => false,
    });
    Object.defineProperty(navigator.storage, 'persist', {
      configurable: true,
      value: async () => {
        Reflect.set(window, 'persistCalls', Number(Reflect.get(window, 'persistCalls')) + 1);
        return false;
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(await page.evaluate(() => Reflect.get(window, 'persistCalls'))).toBe(0);
  await page.getByRole('button', { name: 'Công việc', exact: true }).click();
  await page.getByLabel('Tên việc mới').fill('Giữ bền');
  await page.getByRole('button', { name: 'Thêm việc', exact: true }).click();
  await expect(page.getByLabel('Tên việc mới')).toHaveValue('');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'persistCalls'))).toBe(1);
  await page.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Danh sách', exact: true }).locator('.record'),
  ).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, 'persistCalls'))).toBe(1);
  await page.getByRole('button', { name: 'Sao lưu', exact: true }).click();
  await expect(page.getByLabel('Trạng thái lưu trữ')).toHaveText('Chưa được trình duyệt giữ bền');
});

test('không báo sẵn sàng khi tải dở và phục hồi sau khi mất kết nối', async ({ page, context }) => {
  test.setTimeout(60000);
  // Start the real worker after first render so its initial prefetch cannot
  // block the lazy route being used to observe the interruption.
  await page.addInitScript(() => {
    if (location.pathname !== '/') return;
    const sw = navigator.serviceWorker;
    const register = sw.register.bind(sw);
    sw.register = async (...args) => {
      while (!document.querySelector('.day-heading')) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return register(...args);
    };
  });
  let blocked = false;
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => (resume = resolve));
  await context.route('**/icons/dark-512.png*', async (route) => {
    blocked = true;
    await gate;
    await route.fulfill({ status: 503 });
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => blocked, { timeout: 20000 }).toBe(true);
    const badge = page.locator('.offline-state');
    await expect(badge).toHaveAttribute('data-state', 'loading');
    await context.setOffline(true);
    resume();
    await expect(badge).toHaveText('Chờ kết nối');
    await context.unroute('**/icons/dark-512.png*');
    await context.setOffline(false);
    await controlled(page);
    await context.setOffline(true);
    await page.goto('/note');
    await controlled(page);
  } finally {
    resume();
    await context.setOffline(false);
  }
});

test('nhận diện biểu tượng SVG có fragment, vẫn phát hiện tệp bị thiếu', async ({ page }) => {
  await page.goto('/');
  await controlled(page);
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.endsWith(':assets:app-shell:cache'));
    if (!name) throw new Error('Thiếu cache ứng dụng');
    const cache = await caches.open(name);
    const path = '/icons/mobile-navigation.svg';
    const icon = await cache.match(path);
    if (!icon) throw new Error('Thiếu biểu tượng');
    await cache.delete(path);
    await cache.put(path + '?other', icon.clone());
    Reflect.set(window, 'restoreIcon', async () => {
      await cache.put(path + '#tab-0', icon);
      if (!(await cache.match(path))) throw new Error('Không đọc được biểu tượng');
      window.dispatchEvent(new Event('focus'));
    });
    window.dispatchEvent(new Event('focus'));
  });
  await expect(page.locator('.offline-state')).toHaveAttribute('data-state', 'loading');
  await page.evaluate(() => Reflect.get(window, 'restoreIcon')());
  await controlled(page);
});

test('chẩn đoán hiển thị tài nguyên thật, giữ mốc sẵn sàng và sao chép ngoại tuyến', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await controlled(page);
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.locator('.offline-info > summary').click();
  const open = page.getByRole('button', { name: 'Chẩn đoán PWA' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Chẩn đoán PWA' });
  const timing = dialog.locator('dd').first();
  await expect(timing).toHaveText(/^\d+,\d+ giây$/);
  const first = await timing.innerText();
  const total = await page.evaluate(async () => {
    const manifest = await (await fetch('/ngsw.json')).json();
    return manifest.assetGroups.filter((g: {installMode:string})=>g.installMode==='prefetch').reduce((n:number,g:{urls:string[]})=>n+g.urls.length,0);
  });
  await expect(dialog.locator('b')).toHaveText(total + ' / ' + total);
  const version = await dialog.locator('dd').nth(1).innerText();
  expect(version).toMatch(/^\d+\.\d+\.\d+ · [\w-]+$/);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await context.setOffline(true);
  await open.click();
  await expect(timing).toHaveText(first);
  await dialog.getByRole('button', { name: 'Sao chép báo cáo' }).click();
  await expect(dialog).toContainText('Đã sao chép báo cáo.');
  const report = await page.evaluate(() => navigator.clipboard.readText());
  for (const text of [first, version, total + ' / ' + total, 'Sẵn sàng ngoại tuyến']) {
    expect(report).toContain(text);
  }
});

test('chẩn đoán cho phép sao chép thủ công khi trình duyệt chặn clipboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto('/');
  await controlled(page);
  await page.locator('.settings-toggle').click();
  await page.locator('.offline-info > summary').click();
  await page.getByRole('button', { name: 'Chẩn đoán PWA' }).click();
  const dialog = page.getByRole('dialog', { name: 'Chẩn đoán PWA' });
  await dialog.getByRole('button', { name: 'Sao chép báo cáo' }).click();
  await expect(dialog.getByRole('textbox')).toHaveValue(/SideKick PWA/);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('đo CDN bỏ qua service worker, đổi mạng và sao chép kết quả mới nhất', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await controlled(page);
  let probes = 0;
  await page.route('**/pwa-theme.js', async (route) => {
    if (route.request().method() !== 'HEAD') return route.continue();
    expect(route.request().headers()['ngsw-bypass']).toBe('true');
    probes++;
    if (probes === 3) return route.fulfill({ status: 503 });
    await route.fulfill({
      status: 200,
      headers: {
        'x-vercel-id': (probes === 1 ? 'hkg1' : 'sin1') + '::private-id',
        'x-vercel-cache': probes === 1 ? 'HIT' : 'MISS',
      },
    });
  });
  await page.locator('.settings-toggle').click();
  await page.locator('.offline-info > summary').click();
  await page.getByRole('button', { name: 'Chẩn đoán PWA' }).click();
  const dialog = page.getByRole('dialog', { name: 'Chẩn đoán PWA' });
  const result = dialog.locator('.cdn-result');
  await expect(result).toContainText('hkg1');
  await expect(result).toContainText('HIT');
  await dialog.getByLabel('Mạng đang thử').selectOption('5G');
  await expect(result).toContainText('sin1');
  await expect(result).toContainText('MISS');
  const copy = dialog.getByRole('button', { name: 'Sao chép báo cáo' });
  await copy.click();
  await expect(dialog).toContainText('Đã sao chép báo cáo.');
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain('Vùng CDN · sin1');
  expect(report).toContain('Cache CDN · MISS');
  expect(report).toContain('Mạng tự chọn · 5G');
  expect(report).not.toMatch(/private-id|hkg1/);
  await dialog.getByRole('button', { name: 'Đo lại' }).click();
  await expect(result).toContainText('Không đo được CDN');
  await expect(result).not.toContainText('MISS');
  await expect(copy).toBeEnabled();
  await expect(dialog.locator('strong')).toHaveText('Sẵn sàng ngoại tuyến');
  expect(probes).toBe(3);
});

test('offline OCR models are requested only on demand and reused after reload',async({page,context})=>{
 test.setTimeout(90000);
 const models:string[]=[];
 page.on('request',r=>{if(r.url().includes('/ocr-v6/'))models.push(r.url())});
 await page.goto('/chi-tieu');
 await controlled(page);
 expect(models).toEqual([]);
 const png=await page.evaluate(()=>{
 const c=document.createElement('canvas');c.width=840;c.height=380;
 const x=c.getContext('2d')!;x.fillStyle='white';x.fillRect(0,0,840,380);x.fillStyle='black';x.font='bold 48px sans-serif';
 x.fillText('GIAO DICH THANH CONG',60,90);x.fillText('350.000 VND',60,195);x.fillText('NGUOI NHAN',60,295);
 return c.toDataURL().split(',')[1];
 });
 for(const offline of [false,true]){
 if(offline){await context.setOffline(true);await page.reload()}
 await page.getByRole('button',{name:/Quét ảnh & dán chữ/}).click();
 await page.locator('input[multiple]').setInputFiles({name:'bill.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await expect(page.getByLabel('Số tiền VND')).toHaveValue('350.000',{timeout:30000});
 }
});

test.describe('stylesheet recovery', () => {
  test.use({ serviceWorkers: 'block' });
  test('retries a cancelled inbox stylesheet once without reloading the document', async ({ page }) => {
    let retries = 0;
    let documents = 0;
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents++;
    });
    page.on('request', r => { if (r.url().includes('retry=1')) retries++; });
    await page.route(/\/styles-[\w-]+\.css(\?.*)?$/, (route) =>
      !route.request().url().includes('retry=1') ? route.abort('aborted') : route.continue(),
    );
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/chi-tieu?inbox=1');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(23, 26, 24)');
    expect(retries).toBe(1);
    expect(documents).toBe(1);
  });
});

test('closed app acknowledges push once with the original device time after a transient failure', async ({page,context})=>{
  await context.grantPermissions(['notifications']);
  await page.goto('/');
  await controlled(page);
  const worker=context.serviceWorkers()[0];
  await page.close();
  expect(context.pages()).toHaveLength(0);
  const result=await worker.evaluate(async()=>{
    const scope=globalThis as unknown as ServiceWorkerGlobalScope;
    const original=scope.fetch;
    const attempts:string[]=[];
    const proof=crypto.randomUUID();
    const started=Date.now();
    scope.fetch=async(input,init)=>{
      if(String(input)==='/account-config.json')
        return Response.json({enabled:true,apiProxy:true,publishableKey:'test-public'});
      if(String(input)==='/api/supabase/rest/v1/rpc/confirm_push_receipt'){
        attempts.push(String(init?.body));
        return new Response(null,{status:attempts.length===1?503:204});
      }
      return original.call(scope,input,init);
    };
    try{
      const pending:Promise<unknown>[]=[];
      const data=JSON.stringify({receipt:proof,notification:{tag:'sidekick-test',title:'SideKick'}});
      const event=new PushEvent('push',{data});
      event.waitUntil=(promise)=>{pending.push(promise)};
      scope.dispatchEvent(event);
      await Promise.all(pending);
      const notices=await scope.registration.getNotifications();
      notices.forEach(n=>n.close());
      return {attempts,proof,started,count:notices.length};
    } finally{scope.fetch=original;}
  });
  expect(result.count).toBe(1);
  expect(result.attempts).toHaveLength(2);
  expect(result.attempts[0]).toBe(result.attempts[1]);
  const ack=JSON.parse(result.attempts[0]);
  expect(ack).toEqual({proof:result.proof,received:expect.any(String)});
  expect(Date.parse(ack.received)-result.started).toBeLessThan(1200);
});
