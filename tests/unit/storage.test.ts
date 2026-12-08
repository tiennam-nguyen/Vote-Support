import { expect, test } from 'vitest';
import { campaign } from '../../src/campaign/config';
import { StateRepository } from '../../src/storage/repository';
import { memoryStorage } from '../helpers/memory-storage';
test('first run safe defaults and one logical paired write', async () => {
  const memory = memoryStorage();
  const repo = new StateRepository(memory.adapter);
  expect(await repo.load()).toMatchObject({
    schemaVersion: 1,
    enabled: false,
    nextEligibleAt: null,
    activeCycleId: null,
  });
  await repo.update((s) => {
    s.lastConfirmedVoteAt = 1000;
    s.nextEligibleAt = 9000;
  });
  expect(memory.writes).toHaveLength(1);
  expect(memory.writes[0]).toMatchObject({
    lastConfirmedVoteAt: 1000,
    nextEligibleAt: 9000,
  });
});
test('partial legacy migrates safe fields, discards secrets and config overrides', async () => {
  const repo = new StateRepository(
    memoryStorage({
      lastConfirmedVoteAt: 1000,
      enabled: true,
      cookie: 'private',
      votingIntervalMs: 1,
    }).adapter,
  );
  const state = await repo.load();
  expect(state.lastConfirmedVoteAt).toBe(1000);
  expect(state.enabled).toBe(false);
  expect(state.votingIntervalMs).toBe(campaign.votingIntervalMs);
  expect(state).not.toHaveProperty('cookie');
});
test('malformed state records safe diagnostic and disables', async () => {
  const repo = new StateRepository(
    memoryStorage({
      schemaVersion: 1,
      enabled: 'yes',
      diagnostics: [{ email: 'private' }],
    }).adapter,
  );
  expect(await repo.load()).toMatchObject({
    enabled: false,
    diagnostics: [{ event: 'state_invalid', errorCode: 'INVALID_STATE' }],
  });
  expect(await repo.reset()).toMatchObject({
    enabled: false,
    diagnostics: [],
    lastConfirmedVoteAt: null,
  });
});
test('serialized concurrent updates do not lose either write', async () => {
  const repo = new StateRepository(memoryStorage().adapter);
  await Promise.all([
    repo.update((s) => {
      s.lastOpenedAt = 100;
    }),
    repo.update((s) => {
      s.nextEligibleAt = 200;
    }),
  ]);
  expect(await repo.load()).toMatchObject({
    lastOpenedAt: 100,
    nextEligibleAt: 200,
  });
});
