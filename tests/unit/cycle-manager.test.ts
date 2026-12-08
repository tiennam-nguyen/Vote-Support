import { expect, test } from 'vitest';
import { harness } from '../helpers/background-harness';
import { openOrReuseTargetTab } from '../../src/background/tab-manager';
test('missed alarm and startup race produce exactly one durable owner/tab', async () => {
  const h = await harness();
  await h.repo.update((s) => {
    s.enabled = true;
    s.nextEligibleAt = 10;
  });
  await Promise.all([
    h.coordinator.reconcileSchedule(100000000),
    h.coordinator.reconcileSchedule(100000000),
  ]);
  await h.coordinator.reconcileSchedule(100000001);
  expect(h.opened).toHaveLength(1);
  expect(await h.repo.load()).toMatchObject({
    activeCycleId: 'cycle-1',
    cycleTabId: 17,
    managedTab: true,
  });
});
test('tab manager reuses exact URL, never a similar URL', async () => {
  const updates: number[] = [];
  let creates = 0;
  const api = {
    query: async () => [
      { id: 3, url: 'https://other.test/' },
      {
        id: 4,
        url: 'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
      },
    ],
    update: async (id: number) => {
      updates.push(id);
    },
    create: async () => {
      creates++;
      return { id: 5 };
    },
  };
  expect(await openOrReuseTargetTab(api)).toEqual({ id: 4, managed: false });
  expect(updates).toEqual([4]);
  expect(creates).toBe(0);
  api.query = async () => [];
  expect(await openOrReuseTargetTab(api)).toEqual({ id: 5, managed: true });
});
