export function computeNextEligibleAt(
  last: number | null,
  interval: number | null,
  marginMinutes = 5,
): number | null {
  if (last === null || interval === null) return null;
  if (
    ![last, interval, marginMinutes].every(Number.isFinite) ||
    last < 0 ||
    interval <= 0 ||
    marginMinutes < 0
  )
    throw new Error('Invalid timing');
  const next = last + interval + marginMinutes * 60000;
  if (!Number.isSafeInteger(next)) throw new Error('Unsafe timestamp');
  return next;
}
export function isCampaignClosed(now: number, end: string | null): boolean {
  if (end === null) return false;
  const stamp = Date.parse(end);
  if (!Number.isFinite(stamp)) throw new Error('Invalid deadline');
  return now >= stamp;
}
export function reconcileEligibility(
  previous: number | null,
  computed: number | null,
): number | null {
  if (previous === null) return computed;
  return computed === null ? previous : Math.max(previous, computed);
}
export function retryAt(now: number, attempt: number): number {
  return (
    now + Math.min(3600000, 60000 * 2 ** Math.min(20, Math.max(0, attempt)))
  );
}
