import { editorSubmit } from '../editor-selectors';
import { reviewPath } from './review-output';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
for (const width of [390, 768, 1024, 1440])
  for (const colorScheme of ['light', 'dark'] as const)
    test('sidebar review ' + width + ' ' + colorScheme, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 1000 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+07:00'));
      await page.goto('/');
      await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
      await page.getByLabel('Tên', { exact: true }).fill('Học dịch vụ');
      await page.getByLabel('Giờ bắt đầu').fill('07:00');
      await page.getByLabel('Giờ kết thúc').fill('09:00');
      await page.locator(editorSubmit).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      const directory = reviewPath('phase-4d');
      await mkdir(directory, { recursive: true });
      const reports: {
        screen: string;
        violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations'];
      }[] = [];
      async function capture(screen: string) {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        reports.push({ screen, violations: (await new AxeBuilder({ page }).analyze()).violations });
        await page.screenshot({
          path: `${directory}/${width}-${colorScheme}-${screen}.png`,
          fullPage: true,
        });
      }
      await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
      await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
      await page.getByLabel('Nội dung', { exact: true }).fill('Ăn cơm');
      await page.getByLabel('Số tiền VND').fill('40000');
      await page.locator(editorSubmit).click();
      await expect(page.locator('form.form-panel')).toHaveCount(0);
      await page.clock.setFixedTime(new Date('2026-11-30T12:00:06+07:00'));
      await capture('expenses');
      await page.getByRole('button', { name: 'Công việc', exact: true }).click();
      await page.getByLabel('Tên việc mới').fill('Gửi báo giá');
      await page.getByRole('button', { name: 'Thêm việc', exact: true }).click();
      await expect(page.getByLabel('Tên việc mới')).toHaveValue('');
      await capture('unscheduled');
      if (width < 1024) await page.getByLabel('Tùy chọn công việc').click();
      await page.getByRole('button', { name: 'Xếp lịch', exact: true }).click();
      await capture('schedule-form');
      await writeFile(
        `${directory}/axe-${width}-${colorScheme}.json`,
        JSON.stringify(reports, null, 2) + '\n',
      );
      expect(
        reports.flatMap((r) =>
          r.violations
            .filter((v) => v.impact === 'critical' || v.impact === 'serious')
            .map((v) => ({ screen: r.screen, id: v.id, nodes: v.nodes.map((n) => n.target) })),
        ),
      ).toEqual([]);
    });
