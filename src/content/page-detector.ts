import { campaign } from '../campaign/config';
import type { PageState } from '../domain/page-state';
import {
  assertTargetPage,
  findVisibleOverviewVoteButtons,
  findVisibleSuccessModal,
  hasVisibleAlertPopup,
  inspectVoteModal,
} from './target-guard';
import { detectTurnstile } from './turnstile-detector';
import { isVisible } from './visibility';

export interface PageObservation {
  state: PageState;
}

function normalizeLabel(el: Element): string {
  return (el.textContent ?? '')
    .trim()
    .normalize('NFC')
    .toLocaleUpperCase('vi-VN');
}

export function detectPageState(
  doc: Document,
  location = campaign.projectUrl,
): PageObservation {
  const target = assertTargetPage(doc, location);
  if (!target.ok) return { state: 'PAGE_UNKNOWN' };

  if (hasVisibleAlertPopup(doc)) return { state: 'PAGE_UNKNOWN' };

  const visibleButtons = findVisibleOverviewVoteButtons(target.component);
  if (visibleButtons.length !== 1) return { state: 'PAGE_UNKNOWN' };

  const button = visibleButtons[0]!;
  const wrapper = button.closest<HTMLElement>(
    `[data-vote-article], [data-vote-article-week], .va-week-${campaign.submissionId}-6`,
  );

  if (wrapper?.classList.contains('event-ended')) {
    return { state: 'CLOSED' };
  }

  const loggedOut = [
    ...doc.querySelectorAll<HTMLElement>('a.log_txt.myvne_login_button'),
  ].some(isVisible);
  const loggedIn = [
    ...doc.querySelectorAll<HTMLElement>(
      '#myvne_avatar_taskbar, #myvne_user_logged',
    ),
  ].some(isVisible);

  if (loggedIn && loggedOut) return { state: 'PAGE_UNKNOWN' };
  if (loggedOut) return { state: 'LOGIN_REQUIRED' };
  if (!loggedIn) {
    return doc.querySelector('#myvne_taskbar')
      ? { state: 'PAGE_LOADING' }
      : { state: 'PAGE_UNKNOWN' };
  }

  const label = normalizeLabel(button);
  if (label === 'ĐANG GỬI...') return { state: 'VERIFYING' };

  const isVoted =
    button.disabled ||
    button.getAttribute('aria-disabled') === 'true' ||
    button.classList.contains('is-disabled') ||
    label === 'ĐÃ BÌNH CHỌN' ||
    wrapper?.getAttribute('data-svthm-voted') === '1' ||
    wrapper?.classList.contains('success') === true ||
    wrapper?.classList.contains('disabled') === true;

  if (findVisibleSuccessModal(doc)) {
    return isVoted ? { state: 'SUCCESS' } : { state: 'PAGE_UNKNOWN' };
  }

  if (
    wrapper?.hasAttribute('data-vote-loading') ||
    wrapper?.getAttribute('data-component-type') === 'vote_article'
  ) {
    return { state: 'PAGE_LOADING' };
  }

  const modal = inspectVoteModal(doc);
  if (modal.status === 'invalid') return { state: 'PAGE_UNKNOWN' };
  if (modal.status === 'valid') {
    if (isVoted) return { state: 'PAGE_UNKNOWN' };
    if (
      modal.confirmButton.disabled ||
      modal.confirmButton.getAttribute('aria-disabled') === 'true'
    ) {
      return detectTurnstile(doc).visible
        ? { state: 'CAPTCHA_REQUIRED' }
        : { state: 'PAGE_LOADING' };
    }
    if (!isVisible(modal.confirmButton)) return { state: 'PAGE_UNKNOWN' };
    return { state: 'READY_TO_VOTE' };
  }

  if (detectTurnstile(doc).visible) return { state: 'CAPTCHA_REQUIRED' };

  if (isVoted) return { state: 'NOT_YET_ELIGIBLE' };
  if (label !== 'BÌNH CHỌN') return { state: 'PAGE_UNKNOWN' };

  return { state: 'READY_TO_VOTE' };
}
