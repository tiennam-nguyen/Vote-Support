import type { ExtensionState } from '../campaign/types';
export function badgeForState(s: ExtensionState): string {
  if (s.lastKnownPageState === 'CLOSED') return '×';
  if (
    !s.enabled ||
    s.votingIntervalMs === null ||
    s.campaignEndAt === null ||
    [
      'PAGE_UNKNOWN',
      'LOGIN_REQUIRED',
      'CAPTCHA_REQUIRED',
      'VERIFYING',
    ].includes(s.lastKnownPageState ?? '')
  )
    return '?';
  if (s.activeCycleId) return '!';
  if (s.lastKnownPageState === 'SUCCESS') return '✓';
  return '24h';
}
export async function setBadgeForState(
  s: ExtensionState,
  set: (text: string) => Promise<unknown>,
): Promise<void> {
  try {
    await set(badgeForState(s));
  } catch {
    /* Cosmetic failures cannot alter scheduling. */
  }
}
