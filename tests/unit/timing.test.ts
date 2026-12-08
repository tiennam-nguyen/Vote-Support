import { expect, test } from 'vitest';
import {
  computeNextEligibleAt,
  isCampaignClosed,
  reconcileEligibility,
  retryAt,
} from '../../src/domain/timing';
test('boundary and default five minutes', () => {
  expect(computeNextEligibleAt(1000, 86400000)).toBe(86701000);
  expect(computeNextEligibleAt(1000, 86400000, 5 / 60)).toBe(86406000);
  expect(computeNextEligibleAt(1000, null)).toBeNull();
  expect(computeNextEligibleAt(null, 86400000)).toBeNull();
});
test('deadline equality closes; unknown does not', () => {
  expect(isCampaignClosed(1000, null)).toBe(false);
  expect(isCampaignClosed(999, '1970-01-01T00:00:01.000Z')).toBe(false);
  expect(isCampaignClosed(1000, '1970-01-01T00:00:01.000Z')).toBe(true);
  expect(() => isCampaignClosed(1000, 'invalid')).toThrow();
});
test('rollback cannot advance an existing conservative schedule', () => {
  expect(reconcileEligibility(9000, 5000)).toBe(9000);
  expect(reconcileEligibility(9000, 12000)).toBe(12000);
  expect(reconcileEligibility(9000, null)).toBe(9000);
});
test('invalid timing rejected; retry capped', () => {
  expect(() => computeNextEligibleAt(1, -1)).toThrow();
  expect(() => computeNextEligibleAt(1, 1, -1)).toThrow();
  expect(retryAt(1000, 0)).toBe(61000);
  expect(retryAt(1000, 20)).toBe(3601000);
});
