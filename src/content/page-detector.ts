import { campaign } from '../campaign/config';
import type { PageState } from '../domain/page-state';
import { assertTargetPage } from './target-guard';
import { isVisible } from './visibility';
export interface PageObservation {
  state: PageState;
}
export function detectPageState(
  doc: Document,
  location = campaign.projectUrl,
): PageObservation {
  const target = assertTargetPage(doc, location);
  if (!target.ok) return { state: 'PAGE_UNKNOWN' };
  const markers = target.component.querySelectorAll('[data-state]');
  if (markers.length !== 1) return { state: 'PAGE_UNKNOWN' };
  const phase = markers[0]?.getAttribute('data-state');
  const results =
    target.component.querySelectorAll<HTMLElement>('[data-result]');
  if (phase === 'success') {
    const result = results[0];
    if (
      results.length !== 1 ||
      result?.dataset.result !== 'success' ||
      result.getAttribute('role') !== 'status' ||
      result.textContent?.trim() !== 'Bình chọn thành công' ||
      !isVisible(result)
    )
      return { state: 'PAGE_UNKNOWN' };
  } else if (results.length > 0) return { state: 'PAGE_UNKNOWN' };
  const states: Record<string, PageState> = {
    login: 'LOGIN_REQUIRED',
    waiting: 'NOT_YET_ELIGIBLE',
    closed: 'CLOSED',
    success: 'SUCCESS',
  };
  if (phase && phase in states) return { state: states[phase]! };
  if (phase !== 'ready') return { state: 'PAGE_UNKNOWN' };
  const challenges = target.component.querySelectorAll<HTMLElement>(
    '[data-challenge="turnstile"]',
  );
  if ([...challenges].some(isVisible)) return { state: 'CAPTCHA_REQUIRED' };
  const button = target.component.querySelector<HTMLButtonElement>(
    'button[data-action="vote"]',
  );
  if (
    !button ||
    button.disabled ||
    button.getAttribute('aria-disabled') === 'true' ||
    !isVisible(button)
  )
    return { state: 'PAGE_UNKNOWN' };
  return { state: 'READY_TO_VOTE' };
}
