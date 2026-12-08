import { expect, test } from 'vitest';
import { validateMessage } from '../../src/protocol/messages';
test.each([
  { kind: 'unknown', schemaVersion: 1 },
  { kind: 'PAGE_OBSERVED', schemaVersion: 1, state: 'READY_TO_VOTE' },
  { kind: 'TRUSTED_VOTE_INTENT', schemaVersion: 2, cycleId: 'abc' },
  { kind: 'CONTENT_READY', schemaVersion: 1, html: 'private' },
  {
    kind: 'VOTE_RESULT_OBSERVED',
    schemaVersion: 1,
    cycleId: 'abc',
    result: 'anything',
  },
])('reject malformed message %#', (message) => {
  expect(validateMessage(message)).toBeNull();
});
test('strict content and UI protocol accepts safe messages', () => {
  expect(
    validateMessage({
      kind: 'PAGE_OBSERVED',
      schemaVersion: 1,
      cycleId: 'abc',
      state: 'READY_TO_VOTE',
    }),
  ).not.toBeNull();
  expect(
    validateMessage({ kind: 'CONTENT_READY', schemaVersion: 1 }),
  ).not.toBeNull();
});
