import { expect, test } from 'vitest';
import { transition, type CycleState } from '../../src/domain/state-machine';
test('happy path requires intent before success', () => {
  let state: CycleState = 'UNINITIALIZED';
  for (const event of [
    'ENABLE',
    'DUE',
    'OPEN',
    'LOADED',
    'READY',
    'GUIDE',
    'INTENT',
    'CONFIRMED',
    'SCHEDULE',
  ] as const)
    state = transition(state, event);
  expect(state).toBe('COOLDOWN');
});
test.each(['LOGIN_REQUIRED', 'CAPTCHA_REQUIRED', 'NOT_YET_ELIGIBLE'] as const)(
  '%s requires a reinspection',
  (state) => {
    expect(transition('INSPECTING', state)).toBe(state);
    expect(transition(state, 'REINSPECT')).toBe('INSPECTING');
    expect(() => transition(state, 'CONFIRMED')).toThrow();
  },
);
test('unknown and closed stop automatic events', () => {
  expect(transition('READY_TO_VOTE', 'UNKNOWN')).toBe('PAGE_UNKNOWN');
  expect(() => transition('PAGE_UNKNOWN', 'READY')).toThrow();
  expect(transition('VERIFYING', 'CLOSE')).toBe('CLOSED');
  expect(() => transition('CLOSED', 'REINSPECT')).toThrow();
  expect(() => transition('READY_TO_VOTE', 'CONFIRMED')).toThrow();
});
