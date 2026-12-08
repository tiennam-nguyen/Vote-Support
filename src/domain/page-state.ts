export const PAGE_STATES = [
  'PAGE_LOADING',
  'LOGIN_REQUIRED',
  'NOT_YET_ELIGIBLE',
  'CAPTCHA_REQUIRED',
  'READY_TO_VOTE',
  'VERIFYING',
  'SUCCESS',
  'CLOSED',
  'PAGE_UNKNOWN',
] as const;
export type PageState = (typeof PAGE_STATES)[number];
