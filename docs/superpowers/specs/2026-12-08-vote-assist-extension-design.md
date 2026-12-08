# Vote Assist Extension Design

**Status:** Approved design baseline for implementation planning  
**Date:** 2026-12-08  
**Target:** Chrome / Microsoft Edge, Chromium Manifest V3  
**Target project:** Thủy Đình Rối Số  
**Submission ID:** `1012`  
**Target page:** `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html`

## 1. Intent

Build a local browser extension that reduces the repeated friction for a supporter who has voluntarily chosen to vote for Thủy Đình Rối Số.

After the supporter enables the extension once, the extension may automate timing, opening/reusing the project page, page-state detection, scrolling, highlighting, and local scheduling. The supporter remains responsible for any human-verification challenge and for the final vote action.

Normal cycle:

1. Remember the last confirmed successful vote.
2. Determine the next eligible time.
3. At eligibility, open or reuse the exact project page.
4. Inspect the page using the supporter’s existing browser session.
5. If login is required, guide the supporter to login normally.
6. If Cloudflare Turnstile requires interaction, scroll it into view and explain what is needed.
7. When the page is ready, scroll/highlight the exact vote button for submission `1012`.
8. The supporter manually clicks the vote button.
9. Record success only after the website provides a success signal, or after an explicit local fallback confirmation when automatic success detection cannot be proven.
10. Schedule the next cycle.
11. Stop after the official voting deadline or when the website reports voting closed.

Success condition: with an existing valid login session and a healthy website, each cycle requires only human verification if the website asks for it, then one deliberate click on **BÌNH CHỌN**.

## 2. Hard non-goals

The extension must not:

- solve, bypass, script, click, or interact inside Cloudflare Turnstile;
- inspect Turnstile iframe contents or read/store its token;
- forge or replay CAPTCHA/Turnstile tokens;
- send a vote request directly to an API;
- auto-click the final vote button;
- vote without a deliberate user action;
- read, export, sync, or send login cookies;
- request `cookies`, `webRequest`, `webRequestBlocking`, `declarativeNetRequest`, `identity`, or `<all_urls>` access;
- collect usernames, passwords, account emails, IP addresses, fingerprints, OAuth credentials, or session tokens;
- auto-login;
- store a supporter session on a team server;
- use proxies, IP rotation, fingerprint spoofing, anti-detection, hidden/headless production automation, or multiple-account automation;
- deliberately bypass the voting interval;
- continue when the website says the supporter is not eligible;
- guess an element and act when the production DOM no longer matches the verified contract.

This is a voting assistant, not a voting bot.

## 3. Architecture

Selected approach: a local Chromium extension.

- WXT/Manifest V3 entrypoints provide the background service worker, content script, popup, and options UI.
- A content controller observes the target page DOM, classifies page state, scrolls relevant UI into view, and renders a small guidance overlay.
- A background service worker owns scheduling, cycle deduplication, tab lifecycle, badge state, and persistence.
- All durable state lives in browser-local extension storage.
- There is no backend and no supporter database.
- Production source makes no external network requests.

Logical components:

```text
Browser profile and existing website session
              |
              v
sinhvienthehemoi.com target page
              ^
              | DOM observation only
              |
Content controller
  - target guard
  - page detector
  - Turnstile presence/visibility detector
  - vote UI detector
  - success detector
  - overlay/highlight
              ^
              | typed runtime messages
              v
MV3 background
  - state machine
  - scheduler
  - cycle manager
  - tab manager
  - badge/notification
              |
              v
browser.storage.local
```

## 4. Persistent state

Use one versioned record in local extension storage.

```ts
type PageState =
  | 'PAGE_LOADING'
  | 'LOGIN_REQUIRED'
  | 'NOT_YET_ELIGIBLE'
  | 'CAPTCHA_REQUIRED'
  | 'READY_TO_VOTE'
  | 'VERIFYING'
  | 'SUCCESS'
  | 'CLOSED'
  | 'PAGE_UNKNOWN';

interface ExtensionState {
  schemaVersion: 1;
  enabled: boolean;
  projectUrl: string;
  campaignEndAt: string | null;
  votingIntervalMs: number | null;
  safetyMarginMinutes: number;
  lastConfirmedVoteAt: number | null;
  nextEligibleAt: number | null;
  lastOpenedAt: number | null;
  activeCycleId: string | null;
  lastKnownPageState: PageState | null;
  autoOpenEnabled: boolean;
  diagnostics: DiagnosticEvent[];
}
```

Do not persist credentials, cookies, CAPTCHA data, account identifiers, or browsing data outside the target domain.

## 5. Timing

The intended model is:

```text
nextEligibleAt =
  lastConfirmedVoteAt
  + officialVoteInterval
  + safetyMargin
```

Candidate safety margin: 5 minutes.

The official interval and campaign deadline must be verified against current production behavior or an official contest statement before release. Do not infer the deadline from the result-announcement date.

Source-of-truth order:

1. explicit website eligibility/waiting state;
2. official contest rule/announcement;
3. locally persisted schedule derived from a confirmed successful vote.

When local state conflicts with the website, the website wins. The extension never tries to force eligibility.

## 6. State machine

```text
UNINITIALIZED
  -> WAITING
  -> DUE
  -> OPENING_PAGE
  -> INSPECTING
       -> LOGIN_REQUIRED
       -> NOT_YET_ELIGIBLE
       -> CAPTCHA_REQUIRED
       -> READY_TO_VOTE
  -> WAIT_USER_VOTE
  -> VERIFYING
       -> SUCCESS
       -> UNKNOWN_RESULT
  -> COOLDOWN

Any unsafe or unrecognized DOM state -> PAGE_UNKNOWN -> stop and ask the user to continue manually.
Campaign closed -> CLOSED.
```

The background is the single durable state writer. Content scripts report observations; they do not update the persisted state directly.

## 7. Page-state rules

### Target guard

Before highlighting or guiding a vote, verify all of:

- exact origin is `https://sinhvienthehemoi.com`;
- path is the Thủy Đình Rối Số project page;
- the target voting component belongs to submission `1012`;
- project label/name matches the configured project.

If these checks disagree, fail closed.

### LOGIN_REQUIRED

Do not fill credentials. Show a short instruction and wait for the normal website login flow to finish.

### NOT_YET_ELIGIBLE

Do not click or retry rapidly. If the website exposes a trustworthy remaining time or eligibility time, update the local schedule conservatively.

### CAPTCHA_REQUIRED

The production page currently loads Cloudflare Turnstile support. Detect only the top-level container/iframe presence and whether the challenge area is visible.

Allowed:

- scroll the challenge area into the viewport;
- visually highlight the surrounding area;
- explain that the supporter must complete verification.

Forbidden:

- click the challenge;
- access `iframe.contentDocument` or `iframe.contentWindow`;
- synthesize pointer/keyboard events for the challenge;
- read hidden Turnstile response/token fields;
- store or relay Turnstile data.

A Turnstile container that exists but is hidden is not by itself `CAPTCHA_REQUIRED`.

### READY_TO_VOTE

Scroll the exact submission-`1012` button into view and highlight it. Do not call `.click()`, dispatch a synthetic vote event, or submit a form for the supporter.

### VERIFYING and SUCCESS

Observe page changes after a trusted user click. A click is not success.

Automatic success requires a characterized production DOM signal such as an explicit success message or state change. If the production success signal cannot be proven, expose a local fallback confirmation only after the user has attempted the vote and can visibly see the website result.

## 8. Scheduler and tab policy

Use the MV3 alarms API, not a 24-hour `setTimeout` or a polling loop.

Reconcile scheduling on:

- extension install/update;
- browser startup;
- alarm firing;
- successful vote confirmation;
- configuration changes.

When due:

1. verify the campaign is still open;
2. verify no active cycle already owns the due event;
3. create one cycle ID;
4. reuse an already-open exact target tab when possible;
5. otherwise open one foreground target tab.

Never open multiple tabs to compensate for time while the browser was closed. Never close a user-owned tab merely because it is duplicated.

## 9. UX

First run:

```text
Thủy Đình Rối Số Vote Assist

✓ Không lưu mật khẩu
✓ Không gửi cookie ra ngoài
✓ Không tự vượt CAPTCHA
✓ Bạn vẫn tự xác nhận lượt bình chọn cuối cùng

[ Bật hỗ trợ bình chọn ]
```

Due flow:

- activate/open target page;
- scroll to the needed next step;
- if Turnstile is required, show “Xác minh tại đây để tiếp tục” near but not over the challenge;
- once ready, show “Sẵn sàng bình chọn” and highlight the vote button;
- after confirmed success, show next eligible local time.

Toolbar badge states:

- `✓`: last vote confirmed;
- `24h`: waiting;
- `!`: due;
- `?`: needs user action or result confirmation;
- `×`: campaign closed.

Popup shows project name, state, next eligible time, **Mở trang**, and **Tạm dừng**.

## 10. Diagnostics and privacy

Keep a local ring buffer of at most 100 events, for example:

```text
alarm_due
page_opened
captcha_required
ready_to_vote
trusted_vote_click
vote_success
```

Events may contain timestamps, cycle IDs, page-state names, and error codes. They must not contain username, email, cookies, tokens, IP, fingerprint, or CAPTCHA data.

Provide local **Export diagnostics** and **Clear diagnostics** actions.

## 11. Safety invariants

1. No supporter credential ownership.
2. No cookies permission.
3. No production vote API calls.
4. Final vote comes from a user action.
5. Turnstile interaction is human-only.
6. No early voting.
7. No success record without evidence or explicit fallback confirmation.
8. Website ineligibility stops the flow.
9. DOM mismatch fails closed.
10. One active cycle at a time.
11. No supporter data leaves the browser.
12. Never target a submission other than `1012`.

## 12. Test requirements

### Unit

Cover:

- valid and invalid state transitions;
- timing boundaries;
- missed alarm/startup reconciliation;
- clock anomalies;
- campaign deadline;
- retry backoff;
- storage migration;
- diagnostic ring buffer.

### DOM fixtures

Keep minimal, sanitized fixtures for:

- logged out;
- waiting/not eligible;
- visible Turnstile;
- ready to vote;
- success;
- closed;
- changed/unknown DOM;
- another submission ID.

### Integration

Use an unpacked extension in Playwright Chromium. Intercept the exact target URL and fulfill it with local fixture HTML so integration tests never cast a production vote.

Test:

- content script runs only on target scope;
- Turnstile is highlighted but never interacted with;
- the submission-`1012` vote button is highlighted;
- a simulated user click produces VERIFYING;
- a fixture-generated success signal produces a persisted success and next schedule;
- service-worker/extension reload does not duplicate a cycle;
- popup and badge reflect durable state.

### Production verification

Real-site checks are observational except for a legitimate manual vote by a consenting supporter during pilot QA. Automated test code must never generate a production vote.

## 13. Release blockers

Do not release if any of these are true:

- official voting interval remains unresolved;
- official campaign deadline remains unresolved;
- production success handling is neither characterized nor safely covered by the explicit fallback flow;
- a vote can be sent without a user click;
- source or manifest uses cookies/network interception/extra hosts;
- source can interact inside Turnstile;
- the extension can act on a non-`1012` vote component;
- one due cycle can open multiple managed tabs or attempts;
- a rejected vote is recorded as success;
- a DOM mismatch still produces an action;
- release manifest has permissions beyond the reviewed allowlist;
- production source makes external network requests.

## 14. Compatibility and distribution

MVP:

- Chrome current stable;
- Microsoft Edge current stable;
- desktop Windows and macOS;
- one browser profile equals one independent installation.

Out of MVP:

- Firefox;
- Safari;
- Android/iOS;
- incognito support;
- syncing state across browser profiles;
- central supporter dashboards.

Pilot distribution may use an unpacked build or ZIP. Wider distribution should use an extension store when practical. First-time store listing/review remains a separate human-controlled release step.

## 15. Open questions to close before release

1. Exact voting interval semantics: rolling 24 hours after confirmed success or another backend rule?
2. Exact official campaign voting deadline.
3. Stable production success signal after a legitimate vote.
4. Stable login-required markers and session-expiry behavior.

The implementation may build independent domain/storage/test infrastructure while these are being characterized, but release configuration must not guess unresolved values.
