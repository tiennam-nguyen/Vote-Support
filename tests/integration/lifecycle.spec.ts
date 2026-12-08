import type { BrowserContext } from '@playwright/test';
import { test, expect } from '../helpers/extension-context';
import { TARGET_URL } from '../helpers/fixture-router';

async function enableAndWaitTarget(
  context: BrowserContext,
  extensionId: string,
) {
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
  return targetPage;
}

test('logged-out shows instruction only without vote highlight', async ({
  context,
  extensionId,
  router,
}) => {
  await router.setFixture('logged-out');
  const page = await enableAndWaitTarget(context, extensionId);
  await expect(page.locator('[data-vote-assist-overlay]')).toContainText(
    'Đăng nhập',
  );
  const outline = await page
    .locator('.svthm-detail-cta--desktop button.vote_article_button')
    .evaluate((el) => (el as HTMLElement).style.outline);
  expect(outline).toBe('');
});

test('not-eligible waiting page shows waiting guidance without vote highlight', async ({
  context,
  extensionId,
  router,
}) => {
  await router.setFixture('waiting');
  const page = await enableAndWaitTarget(context, extensionId);
  await expect(page.locator('[data-vote-assist-overlay]')).toContainText(
    'chưa đến lượt bình chọn',
  );
  const outline = await page
    .locator('.svthm-detail-cta--desktop button.vote_article_button')
    .evaluate((el) => (el as HTMLElement).style.outline);
  expect(outline).toBe('');
});

test('rejected alert popup after trusted click never records success', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('modal-ready');
  const page = await enableAndWaitTarget(context, extensionId);
  await page.evaluate(() => {
    document
      .querySelector('#btn-confirm-vote')!
      .addEventListener('click', () => {
        document.querySelector('#modal-vote')?.remove();
        const wrap = document.createElement('div');
        wrap.className = 'mfp-wrap';
        wrap.innerHTML =
          '<div class="white-popup"><div class="content-popup">Thao tác quá nhanh!</div></div>';
        document.body.append(wrap);
      });
  });

  await expect(page.locator('[data-vote-assist-overlay]')).toContainText(
    'XÁC NHẬN BÌNH CHỌN',
  );
  await page.locator('#btn-confirm-vote').click();

  await expect
    .poll(() =>
      worker.evaluate(async () => {
        const s = (await chrome.storage.local.get('state')).state as {
          lastConfirmedVoteAt: number | null;
          lastKnownPageState: string | null;
          trustedIntentAt: number | null;
        };
        return s;
      }),
    )
    .toMatchObject({
      lastConfirmedVoteAt: null,
      lastKnownPageState: 'PAGE_UNKNOWN',
      trustedIntentAt: null,
    });
  await expect(page.locator('[data-vote-assist-fallback]')).toHaveCount(0);
});

for (const fixtureName of [
  'changed-dom',
  'wrong-submission',
  'modal-wrong-project',
]) {
  test(`${fixtureName} fails closed with no overlay`, async ({
    context,
    extensionId,
    worker,
    router,
  }) => {
    await router.setFixture(fixtureName);
    const page = await enableAndWaitTarget(context, extensionId);
    await expect
      .poll(() =>
        worker.evaluate(
          async () =>
            (
              (await chrome.storage.local.get('state')).state as {
                lastKnownPageState: string | null;
              }
            ).lastKnownPageState,
        ),
      )
      .toBe('PAGE_UNKNOWN');
    await expect(page.locator('[data-vote-assist-overlay]')).toHaveCount(0);
  });
}

test('closed campaign clears alarms and disables future cycles', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('closed');
  const page = await enableAndWaitTarget(context, extensionId);
  await expect(page.locator('[data-vote-assist-overlay]')).toContainText(
    'đã đóng',
  );
  await expect
    .poll(() =>
      worker.evaluate(async () => ({
        state: (
          (await chrome.storage.local.get('state')).state as {
            lastKnownPageState: string | null;
            activeCycleId: string | null;
          }
        ).lastKnownPageState,
        cycle: (
          (await chrome.storage.local.get('state')).state as {
            activeCycleId: string | null;
          }
        ).activeCycleId,
        alarms: (await chrome.alarms.getAll()).length,
      })),
    )
    .toEqual({ state: 'CLOSED', cycle: null, alarms: 0 });
});

test('duplicate due alarm does not open second tab or duplicate active cycle', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('ready');
  await enableAndWaitTarget(context, extensionId);
  const firstCycleId = await worker.evaluate(
    async () =>
      (
        (await chrome.storage.local.get('state')).state as {
          activeCycleId: string | null;
        }
      ).activeCycleId,
  );
  expect(firstCycleId).not.toBeNull();

  await worker.evaluate(async () => {
    await chrome.alarms.create('vote-assist-due', { when: Date.now() + 10 });
  });
  await new Promise((r) => setTimeout(r, 250));

  expect(context.pages().filter((p) => p.url() === TARGET_URL)).toHaveLength(1);
  const secondCycleId = await worker.evaluate(
    async () =>
      (
        (await chrome.storage.local.get('state')).state as {
          activeCycleId: string | null;
        }
      ).activeCycleId,
  );
  expect(secondCycleId).toBe(firstCycleId);
});
