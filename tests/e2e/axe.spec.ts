import { editorSubmit } from '../editor-selectors';
import { reviewPath } from './review-output';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
for (const width of [390, 1440])
  for (const colorScheme of ['light', 'dark'] as const) {
    test(
      'axe ' + width + ' ' + colorScheme + ' tất cả màn hình/form/thông báo',
      async ({ page }) => {
        test.setTimeout(120000);
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await page.emulateMedia({ colorScheme: colorScheme === 'dark' ? 'light' : 'dark', reducedMotion: 'reduce' });
        await page.clock.setFixedTime(new Date('2026-11-27T16:00:00+07:00'));
        await page.goto('/');
        await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
        await page.getByRole('button', { name: colorScheme === 'dark' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng', exact: true }).click();
        await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
        const reports: {
          screen: string;
          violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations'];
        }[] = [];
        async function audit(screen: string) {
          await page.evaluate(() => document.fonts.ready);
          const result = await new AxeBuilder({ page }).analyze();
          reports.push({ screen, violations: result.violations });
          await page.screenshot({
            path: reviewPath('mvp/' + width + '-' + colorScheme + '-' + screen + '.png'),
            fullPage: false,
          });
        }
        async function saveTitle(label: string, value: string) {
          await page.getByLabel(label, { exact: true }).fill(value);
          await page.locator(editorSubmit).click();
          if (await page.locator('.note-composer').count()) {
            await expect(page.locator('.note-editor-toolbar')).toContainText('Đã lưu');
            await page.getByRole('button', { name: 'Quay lại danh sách' }).click();
          }
          await expect(page.locator('form.form-panel')).toHaveCount(0);
        }
        await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
        await page.getByLabel('Tên', { exact: true }).fill('Họp nhóm');
        await page.getByLabel('Giờ bắt đầu').fill('07:00');
        await page.getByLabel('Giờ kết thúc').fill('09:00');
        await audit('form-task');
        await saveTitle('Tên', 'Họp nhóm');
        await audit('notice-success');
        await audit(width < 1024 ? 'calendar-day' : 'calendar-week');
        await page.locator('.task-check').click();
        await audit('calendar-done');
        await page.locator('.task-open').click();
        await audit('task-details');
        await page.getByRole('button', { name: 'Đóng biểu mẫu' }).click();
        if (width < 1024)
          await page.getByRole('button', { name: 'Nhập nhanh', exact: true }).click();
        const input = page.getByRole('textbox', { name: 'Nhập nhanh', exact: true });
        await input.fill('abracadabra');
        await input.press('Enter');
        await audit('notice-error');
        if (width < 1024) await page.getByRole('button', { name: 'Đóng Nhập nhanh' }).click();
        else await input.fill('');
        await page.getByRole('button', { name: 'Công việc', exact: true }).click();
        await audit('unscheduled');
        await page.getByRole('button', { name: '+ Thêm việc', exact: true }).click();
        await audit('form-unscheduled');
        await saveTitle('Tên', 'Gửi báo giá');
        await page.getByRole('button', { name: 'Chi tiêu', exact: true }).click();
        await audit('expenses');
        await page.getByRole('button', { name: '+ Thêm khoản chi', exact: true }).click();
        await audit('form-expense');
        await page.getByLabel('Số tiền VND').fill('40000');
        await saveTitle('Nội dung', 'Ăn cơm');
        await page.getByRole('button', { name: 'Ghi chú', exact: true }).click();
        await audit('notes');
        await page.getByRole('button', { name: '+ Ghi chú' }).click();
        await audit('form-note');
        await saveTitle('Tên', 'Ghi chú học tập');
        await page.locator('.settings-toggle').click();
        await page.getByRole('button', { name: /Dữ liệu và sao lưu/ }).click();
        await audit('backup');
        await mkdir(reviewPath('mvp'), { recursive: true });
        await writeFile(
          reviewPath('mvp/axe-' + width + '-' + colorScheme + '.json'),
          JSON.stringify(reports, null, 2) + '\n',
        );
        const severe = reports.flatMap((report) =>
          report.violations
            .filter((item) => item.impact === 'critical' || item.impact === 'serious')
            .map((item) => ({
              screen: report.screen,
              id: item.id,
              impact: item.impact,
              nodes: item.nodes.map((node) => node.target),
            })),
        );
        expect(severe).toEqual([]);
      },
    );
  }
