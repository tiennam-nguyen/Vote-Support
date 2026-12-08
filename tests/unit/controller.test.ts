import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { startController } from '../../src/content/controller';
const url =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
test('unverified production contract never creates guidance', async () => {
  const d = fixture('ready');
  const sent: unknown[] = [];
  const c = startController({
    doc: d,
    url: () => url,
    cycleId: 'abc',
    contractVerified: false,
    automaticSuccessVerified: false,
    send: async (m) => {
      sent.push(m);
    },
  });
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  c.dispose();
});
test('changed target cleans existing guidance', async () => {
  const d = fixture('ready');
  const sent: unknown[] = [];
  const c = startController({
    doc: d,
    url: () => url,
    cycleId: 'abc',
    contractVerified: true,
    automaticSuccessVerified: false,
    send: async (m) => {
      sent.push(m);
    },
  });
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).not.toBeNull();
  d.querySelector('main')!.dataset.submissionId = '9999';
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  expect(sent).toContainEqual({
    kind: 'PAGE_OBSERVED',
    schemaVersion: 1,
    cycleId: 'abc',
    state: 'PAGE_UNKNOWN',
  });
  c.dispose();
});
