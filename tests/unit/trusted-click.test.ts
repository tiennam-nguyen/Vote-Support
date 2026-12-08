import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import {
  attachTrustedVoteIntent,
  classifyVoteIntent,
} from '../../src/content/trusted-click';

test('untrusted event never counts; real trust predicate produces VERIFYING', () => {
  const d = fixture('modal-ready');
  let count = 0;
  const button = d.querySelector<HTMLElement>('#btn-confirm-vote')!;
  const detach = attachTrustedVoteIntent(button, () => {
    count++;
  });
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(count).toBe(0);
  expect(classifyVoteIntent({ isTrusted: true })).toBe('VERIFYING');
  expect(classifyVoteIntent({ isTrusted: false })).toBeNull();
  detach();
});

test('Stage 1 vote button and wrong submission listener never attach intent', () => {
  for (const name of ['ready', 'wrong-submission', 'modal-wrong-project']) {
    const d = fixture(name);
    let count = 0;
    const button = d.querySelector<HTMLElement>(
      '#btn-confirm-vote, button.vote_article_button',
    )!;
    attachTrustedVoteIntent(button, () => {
      count++;
    });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(count).toBe(0);
  }
});

test('stale confirmation button rechecked at intent boundary', () => {
  const d = fixture('modal-ready');
  const button = d.querySelector<HTMLElement>('#btn-confirm-vote')!;
  attachTrustedVoteIntent(button, () => {
    throw new Error('Must not run');
  });
  d.querySelector('.svthm-modal-project-name')!.textContent = 'Dự án: Khác';
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
