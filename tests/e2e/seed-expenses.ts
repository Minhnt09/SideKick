import type { Page } from '@playwright/test';
export async function seed(page: Page) {
  // WebKit can list the database before Dexie finishes creating its stores.
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const request = indexedDB.open('lich-ai');
        request.onupgradeneeded = () => request.transaction?.abort();
        request.onerror = () => resolve(false);
        request.onsuccess = () => {
          const db = request.result;
          resolve(['expenses', 'settings'].every((name) => db.objectStoreNames.contains(name)));
          db.close();
        };
      }),
  );
  await page.evaluate(async () => {
    const request = indexedDB.open('lich-ai');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['expenses', 'settings'], 'readwrite');
        const rows = [
          { id: 'breakfast', date: '2026-12-01', text: 'Ăn sáng', amount: 20000, category: 'food' },
          { id: 'lunch', date: '2026-12-01', text: 'Ăn trưa', amount: 57000, category: 'food' },
          { id: 'bus', date: '2026-12-02', text: 'Đi xe', amount: 35000, category: 'transport' },
          { id: 'dinner', date: '2026-12-31', text: 'Ăn tối', amount: 40000, category: 'food' },
          {
            id: 'previous',
            date: '2026-11-30',
            text: 'Tháng trước',
            amount: 400000,
            category: 'other',
          },
        ];
        for (const row of rows)
          tx.objectStore('expenses').put({
            ...row,
            createdBy: 'manual',
            rev: 1,
            createdAt: '2026-12-01T01:00:00Z',
            updatedAt: '2026-12-01T01:00:00Z',
          });
        tx.objectStore('settings').put({ key: 'dataRev', value: 100 });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
  await page.reload();
}
