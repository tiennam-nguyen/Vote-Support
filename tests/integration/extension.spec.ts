import { test, expect } from '../helpers/extension-context';
import { TARGET_URL } from '../helpers/fixture-router';

test('main flow: due open -> Stage 1 -> Turnstile -> final click -> VERIFYING -> automatic SUCCESS + reload schedule', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('production-eligible');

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

  // Stage 1: only desktop submission-1012 button is highlighted; recommendations (974, 840, 754) are untouched.
  const overlay = targetPage.locator('[data-vote-assist-overlay]');
  await expect(overlay).toContainText('Sẵn sàng bình chọn');
  const stage1Button = targetPage.locator(
    '.svthm-detail-cta--desktop button.vote_article_button[data-submission-id="1012"]',
  );
  await expect
    .poll(() =>
      stage1Button.evaluate((el) => (el as HTMLElement).style.outline),
    )
    .not.toBe('');
  const otherOutline = await targetPage
    .locator('button[data-submission-id="974"]')
    .evaluate((el) => (el as HTMLElement).style.outline);
  expect(otherOutline).toBe('');

  // Clicking Stage 1 opens confirmation modal with Turnstile; must NOT record TRUSTED_VOTE_INTENT yet.
  await stage1Button.evaluate((el) => {
    el.addEventListener('click', () => {
      const modal = document.createElement('div');
      modal.className = 'svthm-modal';
      modal.id = 'modal-vote';
      modal.setAttribute('role', 'dialog');
      modal.innerHTML = `
        <div class="svthm-modal-dialog">
          <div class="svthm-modal-body">
            <h4 class="svthm-modal-project-name">Dự án: Thủy Đình Rối Số</h4>
            <div id="cf-turnstile-token"><iframe srcdoc="" title="Cloudflare security challenge"></iframe></div>
            <div class="svthm-modal-footer">
              <button type="button" class="svthm-modal-btn svthm-modal-btn--confirm" id="btn-confirm-vote" disabled style="opacity:0.5">
                <span>XÁC NHẬN BÌNH CHỌN</span>
              </button>
            </div>
          </div>
        </div>
      `;
      document.body.append(modal);
      modal
        .querySelector('#btn-confirm-vote')!
        .addEventListener('click', () => {
          modal.remove();
          document
            .querySelectorAll<HTMLButtonElement>(
              'button.vote_article_button[data-submission-id="1012"]',
            )
            .forEach((btn) => {
              btn.disabled = true;
              btn.innerHTML = '<span>ĐANG GỬI...</span>';
            });
        });
    });
  });

  await stage1Button.click();
  await expect(overlay).toContainText('Xác minh tại đây để tiếp tục.');
  await expect
    .poll(() =>
      targetPage
        .locator('#cf-turnstile-token')
        .evaluate((el) => (el as HTMLElement).style.outline),
    )
    .not.toBe('');
  const intentAfterStage1 = await worker.evaluate(
    async () =>
      (
        (await chrome.storage.local.get('state')).state as {
          trustedIntentAt: number | null;
        }
      ).trustedIntentAt,
  );
  expect(intentAfterStage1).toBeNull();

  // Stage 3: simulate human completing Turnstile -> confirm button becomes enabled and highlighted.
  await targetPage.evaluate(() => {
    const btn = document.querySelector<HTMLButtonElement>('#btn-confirm-vote')!;
    btn.disabled = false;
    btn.style.opacity = '';
  });
  await expect(overlay).toContainText('XÁC NHẬN BÌNH CHỌN');
  await expect
    .poll(() =>
      targetPage
        .locator('#btn-confirm-vote')
        .evaluate((el) => (el as HTMLElement).style.outline),
    )
    .not.toBe('');

  // Final manual click -> VERIFYING while ĐANG GỬI...
  await targetPage.locator('#btn-confirm-vote').click();
  await expect
    .poll(() =>
      worker.evaluate(async () => {
        const s = (await chrome.storage.local.get('state')).state as {
          lastKnownPageState: string | null;
          trustedIntentAt: number | null;
        };
        return { state: s.lastKnownPageState, hasIntent: s.trustedIntentAt !== null };
      }),
    )
    .toEqual({ state: 'VERIFYING', hasIntent: true });

  // Simulate site success response -> ĐÃ BÌNH CHỌN + #modal-vote-success.
  await targetPage.evaluate(() => {
    document
      .querySelectorAll<HTMLElement>(
        '.svthm-detail-top30-overview [data-vote-article="1012-6"]',
      )
      .forEach((wrapper) => {
        wrapper.classList.add('success', 'disabled');
        wrapper.setAttribute('data-svthm-voted', '1');
      });
    document
      .querySelectorAll<HTMLButtonElement>(
        'button.vote_article_button[data-submission-id="1012"]',
      )
      .forEach((btn) => {
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
        btn.classList.add('is-disabled');
        btn.innerHTML = '<span>ĐÃ BÌNH CHỌN</span>';
      });
    const successModal = document.createElement('div');
    successModal.className = 'svthm-modal';
    successModal.id = 'modal-vote-success';
    successModal.innerHTML =
      '<div class="svthm-modal-dialog"><h3 id="modal-success-title">Bình chọn thành công</h3></div>';
    document.body.append(successModal);
  });

  await expect
    .poll(() =>
      worker.evaluate(async () => {
        const s = (await chrome.storage.local.get('state')).state as {
          lastConfirmedVoteAt: number | null;
          nextEligibleAt: number | null;
          activeCycleId: string | null;
          lastKnownPageState: string | null;
        };
        return s;
      }),
    )
    .toMatchObject({
      activeCycleId: null,
      lastKnownPageState: 'SUCCESS',
    });

  const saved = await worker.evaluate(
    async () =>
      (await chrome.storage.local.get('state')).state as {
        lastConfirmedVoteAt: number;
        nextEligibleAt: number;
      },
  );
  expect(saved.nextEligibleAt).toBe(
    saved.lastConfirmedVoteAt + 86_400_000 + 5_000,
  );
  expect(await worker.evaluate(() => chrome.action.getBadgeText({}))).toBe('✓');

  // Popup reflects confirmed state and next eligible time.
  await popup.reload();
  await expect(popup.locator('#state')).toHaveText('Đã ghi nhận thành công');
  await expect(popup.locator('#schedule')).toContainText('Lượt tiếp theo:');

  // Reloading page preserves schedule without creating a duplicate cycle.
  await router.setFixture('waiting');
  await targetPage.reload();
  await targetPage.waitForTimeout(200);
  const afterReload = await worker.evaluate(
    async () =>
      (await chrome.storage.local.get('state')).state as {
        lastConfirmedVoteAt: number;
        nextEligibleAt: number;
        activeCycleId: string | null;
      },
  );
  expect(afterReload.lastConfirmedVoteAt).toBe(saved.lastConfirmedVoteAt);
  expect(afterReload.nextEligibleAt).toBe(saved.nextEligibleAt);
  expect(afterReload.activeCycleId).toBeNull();
});

test('fallback confirmation path works only after trusted final click and 3s unknown result', async ({
  context,
  extensionId,
  worker,
  router,
}) => {
  await router.setFixture('modal-ready');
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

  await targetPage.evaluate(() => {
    document
      .querySelector('#btn-confirm-vote')!
      .addEventListener('click', () => {
        document.querySelector('#modal-vote')?.remove();
        document
          .querySelectorAll<HTMLButtonElement>(
            'button.vote_article_button[data-submission-id="1012"]',
          )
          .forEach((btn) => {
            btn.disabled = true;
            btn.innerHTML = '<span>ĐANG GỬI...</span>';
          });
      });
  });

  await expect(targetPage.locator('[data-vote-assist-overlay]')).toContainText(
    'XÁC NHẬN BÌNH CHỌN',
  );
  await targetPage.locator('#btn-confirm-vote').click();

  const fallbackButton = targetPage.getByRole('button', {
    name: 'Trang đã báo bình chọn thành công',
    exact: true,
  });
  await expect(fallbackButton).toBeVisible({ timeout: 6000 });
  await fallbackButton.click();

  await expect
    .poll(() =>
      worker.evaluate(async () => {
        const s = (await chrome.storage.local.get('state')).state as {
          lastConfirmedVoteAt: number | null;
          lastKnownPageState: string | null;
        };
        return {
          confirmed: s.lastConfirmedVoteAt !== null,
          state: s.lastKnownPageState,
        };
      }),
    )
    .toEqual({ confirmed: true, state: 'SUCCESS' });
});
