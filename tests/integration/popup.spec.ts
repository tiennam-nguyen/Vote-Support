import { test, expect } from '../helpers/extension-context';
import { TARGET_URL } from '../helpers/fixture-router';
test('popup disclosure and unknown timing; enable then pause prevents auto-open', async ({
  context,
  extensionId,
  worker,
}) => {
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/popup.html');
  await expect(page.getByText('Chưa xác minh lịch bình chọn')).toBeVisible();
  await expect(page.getByText('Không lưu mật khẩu')).toBeVisible();
  await page
    .getByRole('button', { name: 'Bật hỗ trợ bình chọn', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Tạm dừng', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect
    .poll(() =>
      worker.evaluate(
        async () => ((await chrome.storage.local.get('state')).state as {enabled:boolean}).enabled,
      ),
    )
    .toBe(false);
  await worker.evaluate(async () => {
    await chrome.alarms.create('vote-assist-due', { when: Date.now() + 10 });
  });
  await expect
    .poll(() =>
      worker.evaluate(
        async () =>
          ((await chrome.storage.local.get('state')).state as {activeCycleId:string|null}).activeCycleId,
      ),
    )
    .toBeNull();
  expect(context.pages().filter((p) => p.url() === TARGET_URL)).toHaveLength(0);
});
test('popup open action targets exact project and reuses tab', async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/popup.html');
  await page.getByRole('button', { name: 'Mở trang', exact: true }).click();
  await expect
    .poll(() => context.pages().filter((p) => p.url() === TARGET_URL).length)
    .toBe(1);
  await page.getByRole('button', { name: 'Mở trang', exact: true }).click();
  expect(context.pages().filter((p) => p.url() === TARGET_URL)).toHaveLength(1);
});
test('popup options exports local diagnostics without sensitive fields', async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto('chrome-extension://' + extensionId + '/options.html');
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
  for (const event of events)
    expect(
      Object.keys(event).every((k) =>
        ['timestamp', 'event', 'cycleId', 'pageState', 'errorCode'].includes(k),
      ),
    ).toBe(true);
  await page
    .getByRole('button', { name: 'Xóa diagnostics', exact: true })
    .click();
  await expect(page.getByText('0 sự kiện cục bộ')).toBeVisible();
});
