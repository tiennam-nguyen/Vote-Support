import { PAGE_STATES, type PageState } from '../domain/page-state';
type Base = { schemaVersion: 1 };
type Cycle = Base & { cycleId: string };
export type Message =
  | (Base & {
      kind:
        | 'CONTENT_READY'
        | 'GET_SUMMARY'
        | 'OPEN_PAGE'
        | 'CLEAR_DIAGNOSTICS'
        | 'EXPORT_DIAGNOSTICS';
    })
  | (Base & { kind: 'SET_ENABLED' | 'SET_AUTO_OPEN'; value: boolean })
  | (Cycle & { kind: 'PAGE_OBSERVED'; state: PageState })
  | (Cycle & { kind: 'TRUSTED_VOTE_INTENT' | 'FALLBACK_SUCCESS_CONFIRMED' })
  | (Cycle & {
      kind: 'VOTE_RESULT_OBSERVED';
      result: 'success' | 'rejected' | 'unknown';
    })
  | (Cycle & { kind: 'INSPECT_NOW' | 'SHOW_GUIDANCE' | 'CLEAR_GUIDANCE' });
export interface Sender {
  kind: 'content' | 'ui';
  url: string;
  tabId?: number;
  frameId?: number;
}
export interface ContentSession {
  kind: 'SESSION';
  cycleId: string | null;
  enabled: boolean;
  contractVerified: boolean;
  automaticSuccessVerified: boolean;
}
export function validateMessage(raw: unknown): Message | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== 1 || typeof r.kind !== 'string') return null;
  const plain = [
    'CONTENT_READY',
    'GET_SUMMARY',
    'OPEN_PAGE',
    'CLEAR_DIAGNOSTICS',
    'EXPORT_DIAGNOSTICS',
  ];
  const control = ['SET_ENABLED', 'SET_AUTO_OPEN'];
  const scoped = [
    'PAGE_OBSERVED',
    'TRUSTED_VOTE_INTENT',
    'FALLBACK_SUCCESS_CONFIRMED',
    'VOTE_RESULT_OBSERVED',
    'INSPECT_NOW',
    'SHOW_GUIDANCE',
    'CLEAR_GUIDANCE',
  ];
  const allowed = ['schemaVersion', 'kind'];
  if (control.includes(r.kind)) {
    if (typeof r.value !== 'boolean') return null;
    allowed.push('value');
  } else if (scoped.includes(r.kind)) {
    if (
      typeof r.cycleId !== 'string' ||
      !/^[a-zA-Z0-9-]{1,80}$/.test(r.cycleId)
    )
      return null;
    allowed.push('cycleId');
    if (r.kind === 'PAGE_OBSERVED') {
      if (!PAGE_STATES.includes(r.state as never)) return null;
      allowed.push('state');
    }
    if (r.kind === 'VOTE_RESULT_OBSERVED') {
      if (!['success', 'rejected', 'unknown'].includes(r.result as string))
        return null;
      allowed.push('result');
    }
  } else if (!plain.includes(r.kind)) return null;
  if (Object.keys(r).some((k) => !allowed.includes(k))) return null;
  return r as unknown as Message;
}
