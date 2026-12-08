import type { ExtensionState } from '../campaign/types';
import { isCampaignClosed } from '../domain/timing';
export const ALARM_NAME = 'vote-assist-due';
export type ScheduleDecision =
  { kind: 'closed' | 'idle' | 'due' } | { kind: 'alarm'; when: number };
export function scheduleDecision(
  s: ExtensionState,
  now: number,
): ScheduleDecision {
  if (
    s.lastKnownPageState === 'CLOSED' ||
    isCampaignClosed(now, s.campaignEndAt)
  )
    return { kind: 'closed' };
  if (!s.enabled) return { kind: 'idle' };
  const deadline =
    s.campaignEndAt === null ? null : Date.parse(s.campaignEndAt);
  if (
    s.activeCycleId !== null ||
    !s.autoOpenEnabled ||
    s.votingIntervalMs === null ||
    ['NOT_YET_ELIGIBLE', 'PAGE_UNKNOWN'].includes(s.lastKnownPageState ?? '')
  ) {
    return deadline === null
      ? { kind: 'idle' }
      : { kind: 'alarm', when: deadline };
  }
  if (deadline === null) return { kind: 'idle' };
  const dueAt = Math.max(s.nextEligibleAt ?? now, s.retryNotBefore ?? 0);
  return dueAt <= now
    ? { kind: 'due' }
    : { kind: 'alarm', when: Math.min(dueAt, deadline) };
}
