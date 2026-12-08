import type { DiagnosticEvent } from '../campaign/types';
import { PAGE_STATES } from '../domain/page-state';
const events = [
  'alarm_due',
  'page_opened',
  'page_observed',
  'trusted_vote_click',
  'vote_success',
  'state_invalid',
  'operation_failed',
];
const codes = ['INVALID_STATE', 'BROWSER_ERROR', 'STALE_MESSAGE'];
export function validateDiagnostic(value: unknown): DiagnosticEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid diagnostic');
  const r = value as Record<string, unknown>;
  if (
    Object.keys(r).some(
      (k) =>
        !['timestamp', 'event', 'cycleId', 'pageState', 'errorCode'].includes(
          k,
        ),
    ) ||
    !Number.isSafeInteger(r.timestamp) ||
    (r.timestamp as number) < 0 ||
    !events.includes(r.event as string) ||
    (r.cycleId !== undefined &&
      (typeof r.cycleId !== 'string' ||
        !/^[a-zA-Z0-9-]{1,80}$/.test(r.cycleId))) ||
    (r.pageState !== undefined &&
      !PAGE_STATES.includes(r.pageState as never)) ||
    (r.errorCode !== undefined && !codes.includes(r.errorCode as string))
  )
    throw new Error('Unsafe diagnostic');
  return { ...r } as unknown as DiagnosticEvent;
}
export function appendDiagnostic(
  buffer: DiagnosticEvent[],
  event: unknown,
): DiagnosticEvent[] {
  return [...buffer.map(validateDiagnostic), validateDiagnostic(event)].slice(
    -100,
  );
}
export function serializeDiagnostics(events: unknown[]): string {
  return JSON.stringify(events.slice(-100).map(validateDiagnostic), null, 2);
}
