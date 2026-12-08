import { expect, test } from 'vitest';
import {
  appendDiagnostic,
  serializeDiagnostics,
} from '../../src/storage/diagnostics';
test('ring retains newest hundred events', () => {
  let events: ReturnType<typeof appendDiagnostic> = [];
  for (let i = 0; i < 105; i++)
    events = appendDiagnostic(events, { timestamp: i, event: 'page_observed' });
  expect(events).toHaveLength(100);
  expect(events[0]?.timestamp).toBe(5);
  expect(JSON.parse(serializeDiagnostics(events))).toHaveLength(100);
});
test.each([
  'cookie',
  'token',
  'password',
  'email',
  'ip',
  'fingerprint',
  'html',
  'metadata',
])('rejects unapproved field %s', (key) => {
  expect(() =>
    appendDiagnostic([], {
      timestamp: 1,
      event: 'page_observed',
      [key]: 'private',
    }),
  ).toThrow();
});
test('rejects freeform values and nested data', () => {
  expect(() =>
    appendDiagnostic([], { timestamp: 1, event: '<div>private</div>' }),
  ).toThrow();
  expect(() =>
    serializeDiagnostics([
      { timestamp: 1, event: 'page_observed', cycleId: '<private>' },
    ]),
  ).toThrow();
});
