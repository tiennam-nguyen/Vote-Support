import { expect, test } from 'vitest';
import { harness } from '../helpers/background-harness';
const ui = { kind: 'ui' as const, url: 'chrome-extension://test/popup.html' };
test('supporter controls pause clears active attempt; diagnostics export is local safe JSON', async () => {
  const h = await harness(false);
  await h.coordinator.handleMessage(
    { schemaVersion: 1, kind: 'SET_ENABLED', value: true },
    ui,
    1000,
  );
  expect((await h.repo.load()).enabled).toBe(true);
  await h.repo.update((s) => {
    s.activeCycleId = 'abc';
    s.trustedIntentAt = 1000;
  });
  await h.coordinator.handleMessage(
    { schemaVersion: 1, kind: 'SET_ENABLED', value: false },
    ui,
    2000,
  );
  expect(await h.repo.load()).toMatchObject({
    enabled: false,
    activeCycleId: null,
    trustedIntentAt: null,
  });
  expect(
    await h.coordinator.handleMessage(
      { schemaVersion: 1, kind: 'EXPORT_DIAGNOSTICS' },
      ui,
      2000,
    ),
  ).toEqual({ json: '[]' });
});
test('content cannot request supporter controls', async () => {
  const h = await harness(false);
  await h.coordinator.handleMessage(
    { schemaVersion: 1, kind: 'SET_ENABLED', value: true },
    {
      kind: 'content',
      url: 'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
      tabId: 17,
      frameId: 0,
    },
    1000,
  );
  expect((await h.repo.load()).enabled).toBe(false);
});
