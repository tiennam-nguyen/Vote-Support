import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { detectPageState } from '../../src/content/page-detector';
test.each([
  ['logged-out', 'LOGIN_REQUIRED'],
  ['waiting', 'NOT_YET_ELIGIBLE'],
  ['captcha-visible', 'CAPTCHA_REQUIRED'],
  ['captcha-hidden', 'READY_TO_VOTE'],
  ['ready', 'READY_TO_VOTE'],
  ['success', 'SUCCESS'],
  ['rejected', 'PAGE_UNKNOWN'],
  ['closed', 'CLOSED'],
  ['changed-dom', 'PAGE_UNKNOWN'],
  ['wrong-submission', 'PAGE_UNKNOWN'],
])('%s maps to %s', (name, state) => {
  expect(detectPageState(fixture(name!)).state).toBe(state);
});
test('conflicting explicit states fail closed', () => {
  const d = fixture('ready');
  d.querySelector('main')!.insertAdjacentHTML(
    'beforeend',
    '<p data-state="closed">Đã đóng</p>',
  );
  expect(detectPageState(d).state).toBe('PAGE_UNKNOWN');
});
import { findTargetVoteButton } from '../../src/content/vote-detector';
test('only exact, single, enabled target is actionable', () => {
  expect(findTargetVoteButton(fixture('ready'))?.textContent).toBe('BÌNH CHỌN');
  for (const name of [
    'wrong-submission',
    'waiting',
    'changed-dom',
    'captcha-visible',
  ])
    expect(findTargetVoteButton(fixture(name))).toBeNull();
  const d = fixture('ready');
  d.querySelector('main')!.append(d.querySelector('button')!.cloneNode(true));
  expect(findTargetVoteButton(d)).toBeNull();
});
