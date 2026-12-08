import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import {
  detectVoteResult,
  canConfirmFallback,
} from '../../src/content/success-detector';

test('success requires new exact modal + voted state after intent', () => {
  expect(
    detectVoteResult(fixture('success'), {
      attempted: true,
      hadSuccess: false,
    }),
  ).toBe('success');
  expect(
    detectVoteResult(fixture('success'), {
      attempted: false,
      hadSuccess: false,
    }),
  ).toBe('unknown');
  expect(
    detectVoteResult(fixture('success'), { attempted: true, hadSuccess: true }),
  ).toBe('unknown');
});

test('rejection popup, count change, missing modal and wrong context never success', () => {
  expect(
    detectVoteResult(fixture('rejected'), {
      attempted: true,
      hadSuccess: false,
    }),
  ).toBe('rejected');
  for (const name of ['ready', 'sending', 'wrong-submission', 'changed-dom']) {
    expect(
      detectVoteResult(fixture(name), { attempted: true, hadSuccess: false }),
    ).toBe('unknown');
  }
  const d = fixture('ready');
  d.querySelector('.vote_article_count')!.textContent = '1234';
  expect(detectVoteResult(d, { attempted: true, hadSuccess: false })).toBe(
    'unknown',
  );
});

test('local confirmation only after attempted unknown result in exact context', () => {
  expect(canConfirmFallback(fixture('sending'), true, 'unknown')).toBe(true);
  expect(canConfirmFallback(fixture('ready'), true, 'unknown')).toBe(true);
  expect(canConfirmFallback(fixture('ready'), false, 'unknown')).toBe(false);
  expect(canConfirmFallback(fixture('rejected'), true, 'rejected')).toBe(false);
  expect(canConfirmFallback(fixture('wrong-submission'), true, 'unknown')).toBe(
    false,
  );
  expect(canConfirmFallback(fixture('waiting'), true, 'unknown')).toBe(false);
});

test('unverified automatic success stays unknown while rejection remains rejection', () => {
  expect(
    detectVoteResult(
      fixture('success'),
      { attempted: true, hadSuccess: false },
      false,
    ),
  ).toBe('unknown');
  expect(
    detectVoteResult(
      fixture('rejected'),
      { attempted: true, hadSuccess: false },
      false,
    ),
  ).toBe('rejected');
});
