import { test, expect } from '@playwright/test';
import {
  grantPreviewAccess,
  fixtureAccounts,
  stagingKeys,
  verifyPreview,
  synced,
  accountMenu,
  logout,
} from './helpers';
for (const width of [1280, 390]) {
  test(`hosted guest ${width}: menu, cancel focus and all write intentions resume after email auth`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await grantPreviewAccess(context);
    const fixtures = fixtureAccounts(stagingKeys());
    try {
      const a = await fixtures.create();
      await verifyPreview(context, stagingKeys().publishable);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'SideKick', exact: true })).toBeVisible();
      await expect(page.getByRole('dialog')).not.toBeVisible();
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Đăng ký', exact: true })).toHaveCount(0);
      await page.screenshot({
        path: `tmp/playwright/guest-preview-${info.project.name}-${width}.png`,
        fullPage: true,
      });
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Tiếp tục với Google' })).toHaveCount(0);
      await page.screenshot({
        path: `tmp/playwright/guest-dialog-${info.project.name}-${width}.png`,
      });
      await page.getByRole('button', { name: 'Đóng tài khoản' }).click();
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
      for (const [path, name, kind] of [
        ['/', '+ Thêm việc', 'form'],
        ['/chua-xep-lich', '+ Thêm việc', 'form'],
        ['/chi-tieu', '+ Thêm khoản chi', 'form'],
        ['/note', '+ Ghi chú', 'form'],
        ['/', 'Nhập nhanh', 'quick'],
        ['/chua-xep-lich', 'Thêm nhanh việc chưa xếp lịch', 'unscheduled'],
        ['/sao-luu', 'Chọn bản sao', 'import'],
      ] as const) {
        await page.goto(path);
        const trigger = page.getByRole('button', { name, exact: true });
        await trigger.click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: 'Đóng tài khoản' }).click();
        await expect(trigger).toBeFocused();
        await trigger.click();
        await page.getByLabel('Email', { exact: true }).fill(a.email);
        await page.getByLabel('Mật khẩu', { exact: true }).fill(a.password);
        await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
        await synced(page);
        if (kind === 'form') {
          await expect(
            page.getByLabel(path === '/chi-tieu' ? 'Nội dung' : 'Tên', { exact: true }),
          ).toHaveValue('');
          await page.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
        } else if (kind === 'quick') {
          await expect(
            page.getByRole('textbox', { name: 'Nhập nhanh', exact: true }),
          ).toBeVisible();
          if (width === 390) await page.getByRole('button', { name: 'Đóng Nhập nhanh' }).click();
        } else if (kind === 'unscheduled')
          await expect(page.getByLabel('Tên việc mới', { exact: true })).toBeFocused();
        else await expect(page.getByLabel('Chọn bản sao', { exact: true })).toHaveCount(1);
        await accountMenu(page);
        await logout(page);
        await expect(page.getByLabel('Tên', { exact: true })).toHaveCount(0);
        await expect(page.getByRole('dialog')).not.toBeVisible();
      }
    } finally {
      await fixtures.cleanup();
    }
  });
}
