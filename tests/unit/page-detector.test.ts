import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { detectPageState } from '../../src/content/page-detector';
import {
  findFinalVoteButton,
  findTargetVoteButton,
} from '../../src/content/vote-detector';

test.each([
  ['logged-out', 'LOGIN_REQUIRED'],
  ['waiting', 'NOT_YET_ELIGIBLE'],
  ['captcha-visible', 'CAPTCHA_REQUIRED'],
  ['captcha-hidden', 'READY_TO_VOTE'],
  ['ready', 'READY_TO_VOTE'],
  ['modal-ready', 'READY_TO_VOTE'],
  ['modal-wrong-project', 'PAGE_UNKNOWN'],
  ['sending', 'VERIFYING'],
  ['success', 'SUCCESS'],
  ['rejected', 'PAGE_UNKNOWN'],
  ['closed', 'CLOSED'],
  ['changed-dom', 'PAGE_UNKNOWN'],
  ['wrong-submission', 'PAGE_UNKNOWN'],
])('%s maps to %s', (name, state) => {
  expect(detectPageState(fixture(name!)).state).toBe(state);
});

test('contradictory auth markers or dual visible CTA buttons fail closed', () => {
  const contradictoryAuth = fixture('ready');
  contradictoryAuth.body.insertAdjacentHTML(
    'beforeend',
    '<a class="log_txt myvne_login_button" href="javascript:void(0);">Đăng nhập</a>',
  );
  expect(detectPageState(contradictoryAuth).state).toBe('PAGE_UNKNOWN');

  const dualVisible = fixture('ready');
  (
    dualVisible.querySelector('.svthm-detail-cta--mobile') as HTMLElement
  ).style.display = '';
  expect(detectPageState(dualVisible).state).toBe('PAGE_UNKNOWN');
});

test('responsive mobile CTA is selected when desktop CTA is hidden', () => {
  const d = fixture('ready');
  (
    d.querySelector('.svthm-detail-cta--desktop') as HTMLElement
  ).style.display = 'none';
  (d.querySelector('.svthm-detail-cta--mobile') as HTMLElement).style.display =
    '';
  expect(detectPageState(d).state).toBe('READY_TO_VOTE');
  const button = findTargetVoteButton(d);
  expect(button).not.toBeNull();
  expect(button?.closest('.svthm-detail-cta--mobile')).not.toBeNull();
});

test('loading indicators yield PAGE_LOADING', () => {
  const widgetLoading = fixture('ready');
  widgetLoading
    .querySelector('[data-vote-article]')!
    .setAttribute('data-vote-loading', '');
  expect(detectPageState(widgetLoading).state).toBe('PAGE_LOADING');

  const authLoading = fixture('ready');
  authLoading.querySelector('#myvne_avatar_taskbar')!.remove();
  authLoading.body.insertAdjacentHTML(
    'afterbegin',
    '<div id="myvne_taskbar"></div>',
  );
  expect(detectPageState(authLoading).state).toBe('PAGE_LOADING');
});

test('target vote button vs final confirmation button gating', () => {
  const stage1 = fixture('ready');
  expect(findTargetVoteButton(stage1)?.dataset.submissionId).toBe('1012');
  expect(findFinalVoteButton(stage1)).toBeNull();

  const stage3 = fixture('modal-ready');
  expect(findTargetVoteButton(stage3)?.id).toBe('btn-confirm-vote');
  expect(findFinalVoteButton(stage3)?.id).toBe('btn-confirm-vote');

  for (const name of [
    'wrong-submission',
    'waiting',
    'changed-dom',
    'captcha-visible',
    'modal-wrong-project',
    'sending',
    'rejected',
  ]) {
    expect(findTargetVoteButton(fixture(name))).toBeNull();
    expect(findFinalVoteButton(fixture(name))).toBeNull();
  }
});
