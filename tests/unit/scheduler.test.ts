import { expect, test } from 'vitest';
import { harness } from '../helpers/background-harness';
test('unresolved timing does not invent alarm or cycle', async () => {
  const h = await harness(false);
  await h.repo.update((s) => {
    s.enabled = true;
  });
  await h.coordinator.reconcileSchedule(1000);
  expect(h.alarms.size).toBe(0);
  expect(h.opened).toHaveLength(0);
});
test('future schedule has one alarm; rollback preserves it', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.nextEligibleAt = 9000;
  });
  await h.coordinator.reconcileSchedule(1000);
  await h.coordinator.reconcileSchedule(100);
  expect([...h.alarms.values()]).toEqual([9000]);
  expect((await h.repo.load()).nextEligibleAt).toBe(9000);
});
test('closed cancels alarm; pause and website ineligibility prevent open', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.nextEligibleAt = 100;
  });
  await h.coordinator.reconcileSchedule(Date.parse('2030-01-01T00:00:00Z'));
  expect(h.alarms.size).toBe(0);
  expect(h.opened).toHaveLength(0);
  expect((await h.repo.load()).lastKnownPageState).toBe('CLOSED');
  const paused = await harness();
  await paused.coordinator.reconcileSchedule(1000);
  expect(paused.opened).toHaveLength(0);
  const waiting = await harness();
  await waiting.repo.update((s) => {
    s.enabled = true;
    s.lastKnownPageState = 'NOT_YET_ELIGIBLE';
  });
  await waiting.coordinator.reconcileSchedule(1000);
  expect(waiting.opened).toHaveLength(0);
});
