import { validateDiagnostic } from './diagnostics';
import { campaign } from '../campaign/config';
import type { CampaignConfig, ExtensionState } from '../campaign/types';
import { PAGE_STATES } from '../domain/page-state';
export function defaults(config: CampaignConfig = campaign): ExtensionState {
  return {
    schemaVersion: 1,
    enabled: false,
    projectUrl: config.projectUrl,
    campaignEndAt: config.campaignEndAt,
    votingIntervalMs: config.votingIntervalMs,
    safetyMarginMinutes: config.safetyMarginMinutes,
    lastConfirmedVoteAt: null,
    nextEligibleAt: null,
    lastOpenedAt: null,
    activeCycleId: null,
    lastKnownPageState: null,
    autoOpenEnabled: true,
    diagnostics: [],
    cycleTabId: null,
    managedTab: false,
    trustedIntentAt: null,
    unknownResult: false,
    retryNotBefore: null,
    retryAttempt: 0,
  };
}
const timestamps = [
  'lastConfirmedVoteAt',
  'nextEligibleAt',
  'lastOpenedAt',
  'trustedIntentAt',
  'retryNotBefore',
] as const;
const nullableStamp = (v: unknown) =>
  v === null || (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0);
export function migrate(
  raw: unknown,
  config: CampaignConfig = campaign,
): ExtensionState {
  const fresh = defaults(config);
  if (raw === undefined || raw === null) return fresh;
  try {
    if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error();
    const r = raw as Record<string, unknown>;
    if (r.schemaVersion === undefined) {
      if (
        nullableStamp(r.lastConfirmedVoteAt) &&
        typeof r.lastConfirmedVoteAt === 'number'
      )
        fresh.lastConfirmedVoteAt = r.lastConfirmedVoteAt;
      return fresh;
    }
    if (r.schemaVersion !== 1) throw new Error();
    for (const [key, value] of Object.entries(fresh)) {
      if (!(key in r)) throw new Error();
      if (typeof value === 'boolean' && typeof r[key] !== 'boolean')
        throw new Error();
    }
    for (const key of timestamps) {
      if (!nullableStamp(r[key])) throw new Error();
    }
    if (
      r.lastKnownPageState !== null &&
      !PAGE_STATES.includes(r.lastKnownPageState as never)
    )
      throw new Error();
    if (
      r.activeCycleId !== null &&
      (typeof r.activeCycleId !== 'string' ||
        !/^[a-zA-Z0-9-]{1,80}$/.test(r.activeCycleId))
    )
      throw new Error();
    if (
      !nullableStamp(r.cycleTabId) ||
      !Number.isInteger(r.retryAttempt) ||
      (r.retryAttempt as number) < 0 ||
      (r.retryAttempt as number) > 20
    )
      throw new Error();
    if (!Array.isArray(r.diagnostics) || r.diagnostics.length > 100)
      throw new Error();
    r.diagnostics = r.diagnostics.map(validateDiagnostic);
    const out = { ...fresh };
    for (const key of Object.keys(fresh)) {
      if (
        ![
          'projectUrl',
          'campaignEndAt',
          'votingIntervalMs',
          'safetyMarginMinutes',
        ].includes(key)
      )
        Object.assign(out, { [key]: r[key] });
    }
    return out;
  } catch {
    fresh.diagnostics = [
      {
        timestamp: Date.now(),
        event: 'state_invalid',
        errorCode: 'INVALID_STATE',
      },
    ];
    return fresh;
  }
}
