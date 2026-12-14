import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
for (const width of [390, 768, 1440])
  for (const colorScheme of ['light', 'dark'] as const)
    test('review phase-4c ' + width + ' ' + colorScheme, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
      await page.goto('/');
      const reports: {
        screen: string;
        violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations'];
      }[] = [];
      const directory = reviewPath('phase-4c');
      await mkdir(directory, { recursive: true });
      async function capture(screen: string) {
        await page.evaluate(() => document.fonts.ready);
        reports.push({ screen, violations: (await new AxeBuilder({ page }).analyze()).violations });
        await page.screenshot({
          path: `${directory}/${width}-${colorScheme}-${screen}.png`,
          fullPage: true,
        });
      }
      await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
      await page.getByRole('button', { name: '+ Thêm khoản chi' }).click();
      await page.getByLabel('Nội dung', { exact: true }).fill('Ăn cơm');
      await page.getByLabel('Số tiền VND').fill('40000');
      await page.getByLabel('Nhóm', { exact: true }).selectOption('food');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await capture('expenses');
      await page.getByRole('button', { name: 'Note', exact: true }).click();
      await capture('notes-empty');
      await page.getByRole('button', { name: '+ Ghi chú' }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Học dịch vụ');
      await page
        .getByLabel('Nội dung', { exact: true })
        .fill('Checklist tự gõ\nĐọc báo cáo\nKiểm tra cấu hình và dấu tiếng Việt.');
      await page.getByRole('button', { name: /^(Lưu thay đổi|Lưu ngay)$/ }).click();
      await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
      await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await capture('notes-list');
      await page.locator('.note-open').click();
      await capture('notes-editor');
      await page.getByLabel('Nội dung', { exact: true }).fill('Bản nháp đang sửa');
      await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
      await capture('notes-confirm');
      await writeFile(
        `${directory}/axe-${width}-${colorScheme}.json`,
        JSON.stringify(reports, null, 2) + '\n',
      );
      expect(
        reports.flatMap((report) =>
          report.violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => ({ screen: report.screen, id: v.id, nodes: v.nodes.map((n) => n.target) })),
        ),
      ).toEqual([]);
    });
