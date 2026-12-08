import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import {
  attachTrustedVoteIntent,
  classifyVoteIntent,
} from '../../src/content/trusted-click';
test('untrusted event never counts; real trust predicate produces VERIFYING', () => {
  const d = fixture('ready');
  let count = 0;
  const button = d.querySelector('button')!;
  const detach = attachTrustedVoteIntent(button, () => {
    count++;
  });
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(count).toBe(0);
  expect(classifyVoteIntent({ isTrusted: true })).toBe('VERIFYING');
  expect(classifyVoteIntent({ isTrusted: false })).toBeNull();
  detach();
});
test('wrong submission listener never attaches', () => {
  const d = fixture('wrong-submission');
  let count = 0;
  const button = d.querySelector('button')!;
  attachTrustedVoteIntent(button, () => {
    count++;
  });
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(count).toBe(0);
});
test('stale button rechecked at intent boundary', () => {
  const d = fixture('ready');
  const button = d.querySelector('button')!;
  attachTrustedVoteIntent(button, () => {
    throw new Error('Must not run');
  });
  d.querySelector('main')!.dataset.submissionId = '9999';
  button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
