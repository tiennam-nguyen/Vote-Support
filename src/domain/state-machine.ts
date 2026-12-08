export type CycleState =
  | 'UNINITIALIZED'
  | 'WAITING'
  | 'DUE'
  | 'OPENING_PAGE'
  | 'INSPECTING'
  | 'LOGIN_REQUIRED'
  | 'NOT_YET_ELIGIBLE'
  | 'CAPTCHA_REQUIRED'
  | 'READY_TO_VOTE'
  | 'WAIT_USER_VOTE'
  | 'VERIFYING'
  | 'SUCCESS'
  | 'UNKNOWN_RESULT'
  | 'COOLDOWN'
  | 'PAGE_UNKNOWN'
  | 'CLOSED';
export type CycleEvent =
  | 'ENABLE'
  | 'DUE'
  | 'OPEN'
  | 'LOADED'
  | 'READY'
  | 'GUIDE'
  | 'INTENT'
  | 'CONFIRMED'
  | 'SCHEDULE'
  | 'REINSPECT'
  | 'UNKNOWN'
  | 'CLOSE'
  | 'LOGIN_REQUIRED'
  | 'CAPTCHA_REQUIRED'
  | 'NOT_YET_ELIGIBLE'
  | 'RESULT_UNKNOWN';
const edges: Partial<
  Record<CycleState, Partial<Record<CycleEvent, CycleState>>>
> = {
  UNINITIALIZED: { ENABLE: 'WAITING' },
  WAITING: { DUE: 'DUE' },
  DUE: { OPEN: 'OPENING_PAGE' },
  OPENING_PAGE: { LOADED: 'INSPECTING' },
  INSPECTING: {
    READY: 'READY_TO_VOTE',
    LOGIN_REQUIRED: 'LOGIN_REQUIRED',
    CAPTCHA_REQUIRED: 'CAPTCHA_REQUIRED',
    NOT_YET_ELIGIBLE: 'NOT_YET_ELIGIBLE',
  },
  LOGIN_REQUIRED: { REINSPECT: 'INSPECTING' },
  CAPTCHA_REQUIRED: { REINSPECT: 'INSPECTING' },
  NOT_YET_ELIGIBLE: { REINSPECT: 'INSPECTING' },
  READY_TO_VOTE: { GUIDE: 'WAIT_USER_VOTE' },
  WAIT_USER_VOTE: { INTENT: 'VERIFYING' },
  VERIFYING: { CONFIRMED: 'SUCCESS', RESULT_UNKNOWN: 'UNKNOWN_RESULT' },
  UNKNOWN_RESULT: { CONFIRMED: 'SUCCESS' },
  SUCCESS: { SCHEDULE: 'COOLDOWN' },
  COOLDOWN: { DUE: 'DUE' },
};
export function transition(current: CycleState, event: CycleEvent): CycleState {
  if (current === 'CLOSED') throw new Error('Campaign closed');
  if (event === 'CLOSE') return 'CLOSED';
  if (event === 'UNKNOWN') return 'PAGE_UNKNOWN';
  const next = edges[current]?.[event];
  if (!next) throw new Error('Rejected transition');
  return next;
}
