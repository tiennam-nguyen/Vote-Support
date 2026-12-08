import { expect, test } from 'vitest';
import { harness } from '../helpers/background-harness';
const url =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
const sender = { kind: 'content' as const, url, tabId: 17, frameId: 0 };
test('stale cycle, wrong sender, iframe and result without intent cannot record success', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.activeCycleId = 'abc';
    s.cycleTabId = 17;
    s.lastKnownPageState = 'READY_TO_VOTE';
  });
  const result = {
    kind: 'VOTE_RESULT_OBSERVED',
    schemaVersion: 1,
    cycleId: 'abc',
    result: 'success',
  };
  for (const bad of [
    { ...sender, tabId: 18 },
    { ...sender, frameId: 1 },
    { ...sender, url: 'https://evil.test/' },
    sender,
  ])
    await h.coordinator.handleMessage(result, bad, 1000);
  expect((await h.repo.load()).lastConfirmedVoteAt).toBeNull();
  await h.coordinator.handleMessage(
    { kind: 'TRUSTED_VOTE_INTENT', schemaVersion: 1, cycleId: 'stale' },
    sender,
    1000,
  );
  expect((await h.repo.load()).trustedIntentAt).toBeNull();
});
test('rejected/unknown result cannot become durable success without gated fallback', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.activeCycleId = 'abc';
    s.cycleTabId = 17;
    s.lastKnownPageState = 'READY_TO_VOTE';
  });
  await h.coordinator.handleMessage(
    { kind: 'TRUSTED_VOTE_INTENT', schemaVersion: 1, cycleId: 'abc' },
    sender,
    1000,
  );
  expect((await h.repo.load()).lastKnownPageState).toBe('VERIFYING');
  await h.coordinator.handleMessage(
    {
      kind: 'VOTE_RESULT_OBSERVED',
      schemaVersion: 1,
      cycleId: 'abc',
      result: 'rejected',
    },
    sender,
    2000,
  );
  await h.coordinator.handleMessage(
    { kind: 'FALLBACK_SUCCESS_CONFIRMED', schemaVersion: 1, cycleId: 'abc' },
    sender,
    3000,
  );
  expect((await h.repo.load()).lastConfirmedVoteAt).toBeNull();
});
test('unknown followed by local confirmation records pair once and clears cycle', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.activeCycleId = 'abc';
    s.cycleTabId = 17;
    s.lastKnownPageState = 'READY_TO_VOTE';
  });
  await h.coordinator.handleMessage(
    { kind: 'TRUSTED_VOTE_INTENT', schemaVersion: 1, cycleId: 'abc' },
    sender,
    1000,
  );
  await h.coordinator.handleMessage(
    {
      kind: 'VOTE_RESULT_OBSERVED',
      schemaVersion: 1,
      cycleId: 'abc',
      result: 'unknown',
    },
    sender,
    4000,
  );
  await h.coordinator.handleMessage(
    { kind: 'FALLBACK_SUCCESS_CONFIRMED', schemaVersion: 1, cycleId: 'abc' },
    sender,
    5000,
  );
  expect(await h.repo.load()).toMatchObject({
    lastConfirmedVoteAt: 5000,
    nextEligibleAt: 86410000,
    activeCycleId: null,
  });
});
