import { test, expect } from '../helpers/extension-context';
import { TARGET_URL } from '../helpers/fixture-router';

test('popup disclosure and verified timing; enable opens due tab and pause prevents auto-open', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('waiting');
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/popup.html');
  await expect(page.getByText('Chưa ghi nhận lượt bình chọn')).toBeVisible();
  await expect(page.locator('#contract')).toHaveText('');
  await expect(page.getByText('Không lưu mật khẩu')).toBeVisible();

  await page
    .getByRole('button', { name: 'Bật hỗ trợ bình chọn', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Tạm dừng', exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => context.pages().filter((p) => p.url() === TARGET_URL).length)
    .toBe(1);

  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect
    .poll(() =>
      worker.evaluate(
        async () =>
          (
            (await chrome.storage.local.get('state')).state as {
              enabled: boolean;
            }
          ).enabled,
      ),
    )
    .toBe(false);

  for (const p of context.pages()) {
    if (p.url() === TARGET_URL) await p.close();
  }

  await worker.evaluate(async () => {
    await chrome.alarms.create('vote-assist-due', { when: Date.now() + 10 });
  });
  await page.waitForTimeout(150);
  await expect
    .poll(() =>
      worker.evaluate(
        async () =>
          (
            (await chrome.storage.local.get('state')).state as {
              activeCycleId: string | null;
            }
          ).activeCycleId,
      ),
    )
    .toBeNull();
  expect(context.pages().filter((p) => p.url() === TARGET_URL)).toHaveLength(0);
});

test('popup open action targets exact project and reuses tab', async ({
  context,
  extensionId,
  router,
}) => {
  await router.setFixture('ready');
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/popup.html');
  await page.getByRole('button', { name: 'Mở trang', exact: true }).click();
  await expect
    .poll(() => context.pages().filter((p) => p.url() === TARGET_URL).length)
    .toBe(1);
  await page.getByRole('button', { name: 'Mở trang', exact: true }).click();
  expect(context.pages().filter((p) => p.url() === TARGET_URL)).toHaveLength(1);
});

test('popup options toggles auto-open and exports local diagnostics without sensitive fields', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('ready');
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/options.html');

  const autoOpen = page.locator('#auto-open');
  await expect(autoOpen).toBeChecked();
  await autoOpen.uncheck();
  await expect
    .poll(() =>
      worker.evaluate(
        async () =>
          (
            (await chrome.storage.local.get('state')).state as {
              autoOpenEnabled: boolean;
            }
          ).autoOpenEnabled,
      ),
    )
    .toBe(false);

  await page
    .getByRole('button', { name: 'Chuẩn bị xuất diagnostics', exact: true })
    .click();
  const downloadPromise = page.waitForEvent('download');
  await page
    .getByRole('link', { name: 'Tải diagnostics JSON', exact: true })
    .click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  let data = '';
  if (stream) for await (const chunk of stream) data += chunk.toString();
  const events = JSON.parse(data);
  expect(Array.isArray(events)).toBe(true);
  for (const event of events) {
    expect(
      Object.keys(event).every((k) =>
        ['timestamp', 'event', 'cycleId', 'pageState', 'errorCode'].includes(k),
      ),
    ).toBe(true);
  }
  await page
    .getByRole('button', { name: 'Xóa diagnostics', exact: true })
    .click();
  await expect(page.getByText('0 sự kiện cục bộ')).toBeVisible();
});
