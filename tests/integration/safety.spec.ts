import { test, expect } from '../helpers/extension-context';
import { NON_TARGET_URL, TARGET_URL } from '../helpers/fixture-router';

test('safety: zero programmatic clicks, zero external requests, and non-target isolation', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('captcha-visible');

  // Visit a non-target page on the same origin first; no overlay may appear.
  const otherPage = await context.newPage();
  await otherPage.goto(NON_TARGET_URL);
  await otherPage.waitForTimeout(200);
  await expect(otherPage.locator('[data-vote-assist-overlay]')).toHaveCount(0);

  // Enable extension on popup -> opens TARGET_URL with Turnstile visible.
  const popup = await context.newPage();
  await popup.goto('chrome-extension://' + extensionId + '/popup.html');
  await popup
    .getByRole('button', { name: 'Bật hỗ trợ bình chọn', exact: true })
    .click();

  await expect
    .poll(() => context.pages().filter((p) => p.url() === TARGET_URL).length)
    .toBe(1);
  const targetPage = context.pages().find((p) => p.url() === TARGET_URL)!;
  await targetPage.waitForLoadState('domcontentloaded');

  // Instrument page click listener and inspect no untrusted programmatic clicks occur.
  await targetPage.evaluate(() => {
    let untrusted = 0;
    document.addEventListener(
      'click',
      (e) => {
        if (!e.isTrusted) untrusted++;
      },
      true,
    );
    (window as unknown as { __getUntrustedClicks: () => number }).__getUntrustedClicks =
      () => untrusted;
  });

  await expect(targetPage.locator('[data-vote-assist-overlay]')).toContainText(
    'Xác minh tại đây để tiếp tục.',
  );

  // Switch to modal-ready and wait briefly to ensure extension highlights but NEVER clicks #btn-confirm-vote.
  await targetPage.evaluate(() => {
    const btn = document.querySelector<HTMLButtonElement>('#btn-confirm-vote')!;
    btn.disabled = false;
    btn.style.opacity = '';
  });
  await expect(targetPage.locator('[data-vote-assist-overlay]')).toContainText(
    'XÁC NHẬN BÌNH CHỌN',
  );
  await targetPage.waitForTimeout(300);

  const untrustedClicks = await targetPage.evaluate(() =>
    (window as unknown as { __getUntrustedClicks: () => number }).__getUntrustedClicks(),
  );
  expect(untrustedClicks).toBe(0);

  const state = await worker.evaluate(
    async () =>
      (await chrome.storage.local.get('state')).state as {
        trustedIntentAt: number | null;
        lastConfirmedVoteAt: number | null;
      },
  );
  expect(state.trustedIntentAt).toBeNull();
  expect(state.lastConfirmedVoteAt).toBeNull();

  // Zero external network requests attempted by extension code.
  expect(router.externalRequests).toEqual([]);
});
