# Vote Assist Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, test, package, and prepare a Chromium Manifest V3 extension that reduces voting friction for Thủy Đình Rối Số while preserving human-only Turnstile interaction and a deliberate final vote click.

**Architecture:** Use WXT + TypeScript for the MV3 extension. A background service worker owns durable state, scheduling, tab lifecycle, and badges; a target-scoped content script observes the production page DOM and renders guidance/highlights; popup/options expose local controls. All state is local. No backend, cookie access, network interception, vote API calls, CAPTCHA automation, or automatic final vote action.

**Tech Stack:** WXT, TypeScript, Vitest, Playwright, ESLint, Prettier, GitHub Actions, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-08-vote-assist-extension-design.md`

## Global Constraints

- Target Chrome and Microsoft Edge on desktop through Chromium Manifest V3.
- Target page: `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html`.
- Target submission ID: `1012`.
- Production code must not request `cookies`, `webRequest`, `webRequestBlocking`, `declarativeNetRequest`, `identity`, or `<all_urls>`.
- Production code must make no external network request of its own.
- Production code must not interact inside Cloudflare Turnstile or read/store Turnstile token data.
- The final vote action must remain a deliberate user action.
- Do not call the voting API directly and do not synthesize a vote button click.
- Browser-local storage is the only durable data store.
- Website state beats local schedule state when they disagree.
- DOM mismatches fail closed.
- Never act on a submission other than `1012`.
- Official voting interval and official campaign deadline must be verified before release; do not guess either value.
- Real-site automated tests must never cast a production vote.
- A legitimate production vote used to characterize the success signal requires a consenting tester and remains manual.

## Review Focus

1. **A stale or changed production DOM** must produce `PAGE_UNKNOWN` and no action; pin this in Task 5 fixture tests.
2. **A visible Turnstile challenge** must be brought into view without any iframe access or synthetic interaction; pin this in Task 6 tests.
3. **Browser restart after a missed alarm** must create at most one active due cycle; pin this in Task 4 tests.
4. **A click that the website rejects** must never advance durable state to success; pin this in Task 7 integration tests.
5. **A page containing another project/submission** must never receive vote guidance/highlighting; pin this in Task 5 and Task 9 tests.

---

## File Map

The repository is intentionally empty except for documentation/license. Create this structure unless a task below explicitly changes it:

```text
.github/
  workflows/
    ci.yml
    release-check.yml

docs/
  characterization/
    production-page.md
  release/
    release-checklist.md
  superpowers/
    specs/
      2026-12-08-vote-assist-extension-design.md
    plans/
      2026-12-08-vote-assist-extension-implementation.md

entrypoints/
  background.ts
  content.ts
  popup/
    index.html
    main.ts
    style.css
  options/
    index.html
    main.ts
    style.css

src/
  campaign/
    config.ts
    types.ts
  domain/
    page-state.ts
    state-machine.ts
    timing.ts
  storage/
    repository.ts
    migrations.ts
    diagnostics.ts
  background/
    scheduler.ts
    cycle-manager.ts
    tab-manager.ts
    badge.ts
    coordinator.ts
  content/
    target-guard.ts
    page-detector.ts
    turnstile-detector.ts
    vote-detector.ts
    success-detector.ts
    trusted-click.ts
    overlay.ts
    controller.ts
  protocol/
    messages.ts

tests/
  unit/
    state-machine.test.ts
    timing.test.ts
    storage.test.ts
    diagnostics.test.ts
    scheduler.test.ts
    cycle-manager.test.ts
    target-guard.test.ts
    page-detector.test.ts
    turnstile-detector.test.ts
    success-detector.test.ts
    trusted-click.test.ts
  fixtures/
    logged-out.html
    waiting.html
    captcha-visible.html
    captcha-hidden.html
    ready.html
    success.html
    rejected.html
    closed.html
    changed-dom.html
    wrong-submission.html
  integration/
    extension.spec.ts
    popup.spec.ts
    lifecycle.spec.ts
    safety.spec.ts
  helpers/
    extension-context.ts
    fixture-router.ts

scripts/
  audit-manifest.mjs
  audit-network.mjs
  package-release.mjs

package.json
pnpm-lock.yaml
tsconfig.json
vitest.config.ts
playwright.config.ts
eslint.config.js
.prettierrc
wxt.config.ts
README.md
```

---

### Task 1: Bootstrap a Minimal WXT + TypeScript Extension

**Files:**
- Create: `package.json`
- Create: `pnpm-lock.yaml`
- Create: `tsconfig.json`
- Create: `wxt.config.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `eslint.config.js`
- Create: `.prettierrc`
- Create: `entrypoints/background.ts`
- Create: `entrypoints/content.ts`
- Create: `entrypoints/popup/index.html`
- Create: `entrypoints/popup/main.ts`
- Create: `entrypoints/popup/style.css`
- Create: `entrypoints/options/index.html`
- Create: `entrypoints/options/main.ts`
- Create: `entrypoints/options/style.css`
- Create: `README.md`
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Produces: a buildable MV3 extension with entrypoints but no voting behavior.
- Produces package scripts: `lint`, `typecheck`, `test:unit`, `test:e2e`, `build`, `zip`, `check`.
- Host permissions must be limited to `https://sinhvienthehemoi.com/*`.

- [ ] **Step 1: Resolve and record toolchain versions**

Use the current stable releases supported by WXT at implementation time. Record exact versions in `package.json` and lock them with pnpm. Do not use `latest` ranges in committed dependencies.

Required development dependencies:
- `wxt`
- `typescript`
- `vitest`
- `@playwright/test`
- `eslint`
- `@eslint/js`
- `typescript-eslint`
- `prettier`

- [ ] **Step 2: Create the minimal MV3 manifest configuration**

Configure name `Thủy Đình Rối Số Vote Assist`, version `0.1.0`, target host only, and requested permissions no broader than:
- `storage`
- `alarms`
- `notifications`
- `tabs`

Do not add `scripting` unless implementation proves it is required. Prefer WXT-declared content scripts over runtime injection.

- [ ] **Step 3: Add a manifest-permission regression test/audit**

Create `scripts/audit-manifest.mjs` that fails if generated manifest permissions/host permissions exceed the approved allowlist or contain forbidden permissions from Global Constraints.

- [ ] **Step 4: Build and run the manifest audit**

Run:

```bash
pnpm install --frozen-lockfile=false
pnpm build
node scripts/audit-manifest.mjs
```

Expected:
- build exits 0;
- generated Chrome MV3 manifest exists;
- audit exits 0;
- no forbidden permission appears.

- [ ] **Step 5: Add CI baseline**

GitHub Actions must run on push and pull request:
`pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm build`, manifest audit.

Do not run production-site voting tests in CI.

- [ ] **Step 6: Verify baseline**

Run:

```bash
pnpm check
```

Expected: all configured local baseline checks exit 0.

- [ ] **Step 7: Commit**

```bash
git add .
git commit -m "chore: bootstrap vote assist extension"
```

---

### Task 2: Domain Types, State Machine, and Timing Rules

**Files:**
- Create: `src/campaign/types.ts`
- Create: `src/campaign/config.ts`
- Create: `src/domain/page-state.ts`
- Create: `src/domain/state-machine.ts`
- Create: `src/domain/timing.ts`
- Test: `tests/unit/state-machine.test.ts`
- Test: `tests/unit/timing.test.ts`

**Interfaces:**
- Produces: `PageState`, `CampaignConfig`, `ExtensionState`, `CycleState`.
- Produces: `transition(current, event): CycleState`.
- Produces: `computeNextEligibleAt(lastConfirmedVoteAt, votingIntervalMs, safetyMarginMinutes): number`.
- Produces: `isCampaignClosed(now, campaignEndAt): boolean`.
- The campaign config must allow `votingIntervalMs` and `campaignEndAt` to remain `null` until characterized.

- [ ] **Step 1: Write failing state-machine tests**

Cover:
- happy path from uninitialized -> waiting -> due -> opening -> inspecting -> ready -> waiting-for-user -> verifying -> success -> cooldown;
- login/captcha/not-eligible loops back to inspecting only through allowed events;
- `PAGE_UNKNOWN` stops automatic progress;
- `CLOSED` is terminal for automatic activity;
- invalid transitions throw or return an explicit rejected result rather than silently mutating.

- [ ] **Step 2: Run state-machine test and verify red**

Run:

```bash
pnpm vitest run tests/unit/state-machine.test.ts
```

Expected: FAIL because implementation does not exist.

- [ ] **Step 3: Implement the minimal typed state machine**

Do not embed browser APIs or DOM code.

- [ ] **Step 4: Write failing timing tests**

Assert:
- exact boundary behavior;
- 5-minute default safety margin;
- null official interval yields no computed next time;
- null campaign deadline is not treated as closed;
- deadline equal to `now` is closed;
- clock moving backward never produces a time earlier than the previously persisted safe eligibility time when reconciled.

- [ ] **Step 5: Run timing tests and verify red**

```bash
pnpm vitest run tests/unit/timing.test.ts
```

Expected: FAIL before implementation.

- [ ] **Step 6: Implement timing helpers**

Keep interval/deadline values in campaign config, not scattered literals.

- [ ] **Step 7: Run domain tests**

```bash
pnpm vitest run tests/unit/state-machine.test.ts tests/unit/timing.test.ts
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/campaign src/domain tests/unit/state-machine.test.ts tests/unit/timing.test.ts
git commit -m "feat: add vote assist domain model"
```

---

### Task 3: Local Storage Repository, Migration, and Diagnostics

**Files:**
- Create: `src/storage/repository.ts`
- Create: `src/storage/migrations.ts`
- Create: `src/storage/diagnostics.ts`
- Test: `tests/unit/storage.test.ts`
- Test: `tests/unit/diagnostics.test.ts`

**Interfaces:**
- Produces: `StateRepository.load(): Promise<ExtensionState>`
- Produces: `StateRepository.update(mutator): Promise<ExtensionState>`
- Produces: `StateRepository.reset(): Promise<ExtensionState>`
- Produces: `appendDiagnostic(event): DiagnosticEvent[]`
- The background coordinator will be the only runtime writer to durable state.

- [ ] **Step 1: Write failing storage tests**

Cover:
- first-run defaults;
- schema version 1;
- atomic logical update of `lastConfirmedVoteAt` and `nextEligibleAt`;
- migration from missing/partial legacy keys;
- malformed state fails safely to defaults while recording a local diagnostic;
- reset preserves no credential-like data because none exists in schema.

- [ ] **Step 2: Verify red**

```bash
pnpm vitest run tests/unit/storage.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement repository and migrations**

Wrap WXT/browser storage behind an adapter so unit tests use an in-memory implementation.

- [ ] **Step 4: Write diagnostics tests**

Assert:
- ring buffer max length 100;
- oldest entries drop first;
- event shape contains no free-form page HTML;
- serializer rejects keys named like `cookie`, `token`, `password`, `email`, `ip`, `fingerprint`.

- [ ] **Step 5: Implement diagnostics**

Diagnostics fields should be structured: timestamp, event name, cycle ID, page state, error code, optional safe metadata allowlist.

- [ ] **Step 6: Verify**

```bash
pnpm vitest run tests/unit/storage.test.ts tests/unit/diagnostics.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/storage tests/unit/storage.test.ts tests/unit/diagnostics.test.ts
git commit -m "feat: add local state persistence"
```

---

### Task 4: Scheduler, Cycle Deduplication, Tabs, and Badge

**Files:**
- Create: `src/background/scheduler.ts`
- Create: `src/background/cycle-manager.ts`
- Create: `src/background/tab-manager.ts`
- Create: `src/background/badge.ts`
- Create: `src/background/coordinator.ts`
- Modify: `entrypoints/background.ts`
- Test: `tests/unit/scheduler.test.ts`
- Test: `tests/unit/cycle-manager.test.ts`

**Interfaces:**
- Consumes: domain timing/state and `StateRepository`.
- Produces: `reconcileSchedule(now): Promise<void>`.
- Produces: `beginDueCycle(now): Promise<CycleStartResult>`.
- Produces: `openOrReuseTargetTab(): Promise<number>`.
- Produces: `setBadgeForState(state): Promise<void>`.

- [ ] **Step 1: Write scheduler/cycle failing tests**

Cover:
- first install with unresolved interval/deadline does not invent a schedule;
- confirmed next eligibility creates exactly one alarm;
- startup after a missed alarm begins one cycle;
- alarm + startup race still produces one active cycle;
- repeated alarm delivery while active is ignored;
- campaign closed cancels alarm and prevents opening;
- local due state never overrides a website-reported not-eligible state;
- clock rollback preserves conservative timing;
- no compensation loop opens multiple tabs after long browser downtime.

- [ ] **Step 2: Verify red**

```bash
pnpm vitest run tests/unit/scheduler.test.ts tests/unit/cycle-manager.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement scheduler and cycle manager with injected browser adapters**

Use alarms, not long `setTimeout`.

- [ ] **Step 4: Implement tab manager**

Query exact target URL. Reuse/activate an existing exact target tab. When opening a new one, mark it as extension-managed in cycle state. Never close a pre-existing user tab.

- [ ] **Step 5: Implement badge mapping**

Use only the five documented states `✓`, `24h`, `!`, `?`, `×`. Keep badge behavior nonessential: failures must not affect scheduling.

- [ ] **Step 6: Wire background entrypoint**

Handle install/update/startup/alarm/runtime messages through the coordinator. Content scripts do not write durable storage directly.

- [ ] **Step 7: Verify**

```bash
pnpm vitest run tests/unit/scheduler.test.ts tests/unit/cycle-manager.test.ts
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/background entrypoints/background.ts tests/unit/scheduler.test.ts tests/unit/cycle-manager.test.ts
git commit -m "feat: add scheduling and cycle coordination"
```

---

### Task 5: Target Guard and Fail-Closed Page Detection

**Files:**
- Create: `src/content/target-guard.ts`
- Create: `src/content/page-detector.ts`
- Create fixtures under: `tests/fixtures/`
- Test: `tests/unit/target-guard.test.ts`
- Test: `tests/unit/page-detector.test.ts`

**Interfaces:**
- Produces: `assertTargetPage(document, location): TargetCheck`.
- Produces: `detectPageState(document): PageObservation`.
- `TargetCheck` must require exact project path and submission `1012`.
- A nonmatching or ambiguous page produces a non-actionable result.

- [ ] **Step 1: Create sanitized fixture HTML**

Create minimal fixtures for logged-out, waiting, captcha visible/hidden, ready, success, rejected, closed, changed DOM, wrong submission.

Fixtures must contain only the minimum markup/attributes needed by the tests; do not save session data, cookies, Turnstile tokens, or private page data.

- [ ] **Step 2: Write failing target-guard tests**

Assert:
- exact target path + submission 1012 passes;
- wrong path fails;
- wrong submission fails;
- missing submission fails;
- duplicate ambiguous voting components fail;
- project-name mismatch fails.

- [ ] **Step 3: Write failing detector tests**

Assert each fixture maps to one state. `changed-dom.html` and any ambiguous combination map to `PAGE_UNKNOWN`.

- [ ] **Step 4: Verify red**

```bash
pnpm vitest run tests/unit/target-guard.test.ts tests/unit/page-detector.test.ts
```

Expected: FAIL.

- [ ] **Step 5: Implement target guard and detector**

Selector priority:
1. stable semantic/data attributes;
2. stable voting component classes;
3. labels/ARIA/text;
4. never positional nth-child as a trust signal.

Do not implement selectors that require reaching into cross-origin iframes.

- [ ] **Step 6: Verify**

```bash
pnpm vitest run tests/unit/target-guard.test.ts tests/unit/page-detector.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/content/target-guard.ts src/content/page-detector.ts tests/fixtures tests/unit/target-guard.test.ts tests/unit/page-detector.test.ts
git commit -m "feat: add fail-closed page detection"
```

---

### Task 6: Turnstile Boundary, Vote Highlighting, and Overlay UX

**Files:**
- Create: `src/content/turnstile-detector.ts`
- Create: `src/content/vote-detector.ts`
- Create: `src/content/overlay.ts`
- Test: `tests/unit/turnstile-detector.test.ts`
- Extend: `tests/unit/page-detector.test.ts`

**Interfaces:**
- Produces: `detectTurnstile(document): TurnstileObservation`.
- Produces: `findTargetVoteButton(document): HTMLElement | null`.
- Produces: `showGuidance(kind, anchor): OverlayHandle`.
- Overlay must not cover the Turnstile or vote button hit target.

- [ ] **Step 1: Write failing Turnstile tests**

Assert:
- visible challenge/container => CAPTCHA_REQUIRED;
- hidden container alone is not CAPTCHA_REQUIRED;
- no access to `iframe.contentDocument`, `iframe.contentWindow`, hidden response fields, or Turnstile token values exists in implementation;
- detector only reports top-level presence/visibility metadata.

- [ ] **Step 2: Write failing vote-detector tests**

Assert:
- only submission `1012` is returned;
- wrong-submission fixture returns null;
- ambiguous buttons return null;
- disabled/not-eligible button is not treated as ready.

- [ ] **Step 3: Verify red**

```bash
pnpm vitest run tests/unit/turnstile-detector.test.ts tests/unit/page-detector.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement detectors and overlay**

Overlay responsibilities:
- short Vietnamese instruction;
- scroll anchor into view;
- apply a removable visual highlight;
- never intercept pointer events destined for website controls;
- automatically remove stale overlay when page state changes.

- [ ] **Step 5: Add a static safety grep/audit**

Extend `scripts/audit-manifest.mjs` or add a small source audit to fail on:
- `.contentDocument` used against Turnstile-related code;
- `.contentWindow` used against Turnstile-related code;
- reading `cf-turnstile-response`;
- `.click()` in vote-flow production code.

The audit is a defense-in-depth check, not the only verification.

- [ ] **Step 6: Verify**

```bash
pnpm vitest run tests/unit/turnstile-detector.test.ts tests/unit/page-detector.test.ts
pnpm build
node scripts/audit-manifest.mjs
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/content tests/unit/turnstile-detector.test.ts tests/unit/page-detector.test.ts scripts
git commit -m "feat: add safe voting guidance"
```

---

### Task 7: Trusted Vote Intent and Success Detection

**Files:**
- Create: `src/content/trusted-click.ts`
- Create: `src/content/success-detector.ts`
- Test: `tests/unit/trusted-click.test.ts`
- Test: `tests/unit/success-detector.test.ts`

**Interfaces:**
- Produces: `attachTrustedVoteIntent(button, callback): () => void`.
- Produces: `detectVoteResult(document, previousObservation): VoteResultObservation`.
- Trusted intent callback fires only for an actual trusted user event on the already-characterized target button.
- A trusted click transitions to VERIFYING, not SUCCESS.

- [ ] **Step 1: Write trusted-click failing tests**

Assert:
- browser-generated `MouseEvent` with `isTrusted === false` does not count as deliberate vote intent;
- a test adapter representing a trusted user action produces VERIFYING;
- listener never invokes `button.click()`, form submission, or API request;
- wrong button/submission never attaches.

Because unit environments cannot manufacture `isTrusted === true`, isolate trust classification behind a tiny predicate/adaptor and cover real behavior in Playwright integration later.

- [ ] **Step 2: Write success-detector failing tests**

Assert:
- explicit success fixture => success;
- rejected fixture => rejected/unknown, never success;
- vote-count-only change is insufficient;
- missing characterized signal => unknown;
- success requires exact target context.

- [ ] **Step 3: Verify red**

```bash
pnpm vitest run tests/unit/trusted-click.test.ts tests/unit/success-detector.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement trusted intent and provisional success detector**

At this stage, use fixture-backed success markers only. Mark production selectors as unverified until Task 10 characterization closes them.

- [ ] **Step 5: Add explicit fallback result confirmation contract**

The fallback confirmation UI may appear only after:
- the extension observed a trusted user vote intent;
- automatic success detection remained unknown;
- the page is still exact target context.

The fallback button must be clearly labeled as a local record action such as `Trang đã báo bình chọn thành công`, not as another vote action.

- [ ] **Step 6: Verify**

```bash
pnpm vitest run tests/unit/trusted-click.test.ts tests/unit/success-detector.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/content/trusted-click.ts src/content/success-detector.ts tests/unit/trusted-click.test.ts tests/unit/success-detector.test.ts
git commit -m "feat: track trusted vote intent and results"
```

---

### Task 8: Typed Runtime Protocol and Content Controller

**Files:**
- Create: `src/protocol/messages.ts`
- Create: `src/content/controller.ts`
- Modify: `entrypoints/content.ts`
- Modify: `src/background/coordinator.ts`
- Test: add protocol/controller coverage to relevant unit tests

**Interfaces:**
- Content -> background messages:
  - `PAGE_OBSERVED`
  - `TRUSTED_VOTE_INTENT`
  - `VOTE_RESULT_OBSERVED`
  - `FALLBACK_SUCCESS_CONFIRMED`
  - `CONTENT_READY`
- Background -> content messages:
  - `INSPECT_NOW`
  - `SHOW_GUIDANCE`
  - `CLEAR_GUIDANCE`
- Every message carries schema version and cycle ID where applicable.

- [ ] **Step 1: Write failing protocol validation tests**

Reject unknown message kinds, missing cycle IDs for cycle-scoped messages, wrong schema version, and unexpected free-form payloads.

- [ ] **Step 2: Implement message types and validators**

No arbitrary HTML or DOM content crosses runtime messages.

- [ ] **Step 3: Implement content controller**

Behavior:
1. target guard;
2. MutationObserver/debounced inspection;
3. detect page state;
4. render guidance only after target guard passes;
5. report observation to background;
6. attach trusted vote listener only in READY_TO_VOTE;
7. observe result after trusted intent;
8. clean up listeners/overlays on state change/navigation.

Do not poll rapidly.

- [ ] **Step 4: Wire coordinator**

Coordinator is the sole writer of durable state. It consumes content observations and decides schedule/cycle transitions.

- [ ] **Step 5: Verify**

```bash
pnpm test:unit
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/protocol src/content/controller.ts entrypoints/content.ts src/background/coordinator.ts tests
git commit -m "feat: coordinate page observations and cycles"
```

---

### Task 9: Popup, Options, Diagnostics Export, and Local Controls

**Files:**
- Modify: `entrypoints/popup/index.html`
- Modify: `entrypoints/popup/main.ts`
- Modify: `entrypoints/popup/style.css`
- Modify: `entrypoints/options/index.html`
- Modify: `entrypoints/options/main.ts`
- Modify: `entrypoints/options/style.css`
- Test: `tests/integration/popup.spec.ts`

**Interfaces:**
- Popup reads safe summary state through background messages.
- Controls: `Bật/Tạm dừng`, `Mở trang`.
- Options: auto-open toggle, diagnostics export/clear.
- Do not expose a control that changes official interval/deadline in normal supporter UI.

- [ ] **Step 1: Implement first-run disclosure**

Exact meaning must remain:
- no password storage;
- no cookie exfiltration;
- no CAPTCHA bypass;
- supporter still confirms the final vote.

- [ ] **Step 2: Implement popup state view**

Show project name, current state, next eligible time only when known, and explicit `Chưa xác minh lịch bình chọn` when official timing config is unresolved.

- [ ] **Step 3: Implement diagnostics export/clear**

Export a JSON file created locally from the safe diagnostics ring buffer. No network upload.

- [ ] **Step 4: Write Playwright popup tests**

Assert:
- pause prevents due auto-open;
- open-page action targets exact project URL;
- unknown timing is rendered as unknown rather than guessed;
- diagnostics export contains no forbidden sensitive keys.

- [ ] **Step 5: Verify**

```bash
pnpm test:e2e --grep "popup"
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add entrypoints/popup entrypoints/options tests/integration/popup.spec.ts
git commit -m "feat: add supporter controls and diagnostics"
```

---

### Task 10: Characterize the Live Production Page Without Automated Voting

**Files:**
- Create/Update: `docs/characterization/production-page.md`
- Modify only after evidence: `src/campaign/config.ts`
- Modify only after evidence: selectors in `src/content/*-detector.ts`
- Update sanitized fixtures under `tests/fixtures/`

**Interfaces:**
- Produces a dated characterization record containing observed selectors, states, environment, and unresolved bounds.
- Does not produce an automated production vote.

- [ ] **Step 1: Record page identity and current public DOM**

Using a normal browser, inspect the exact target page. Record:
- date/time/timezone;
- Chrome/Edge version;
- project URL;
- project/submission identifiers;
- stable voting component attributes;
- login-required markers if observable;
- top-level Turnstile container/iframe markers;
- disabled/not-eligible markers if observable;
- closed-voting marker if observable.

Do not copy cookies, tokens, account identifiers, or Turnstile response fields into docs.

- [ ] **Step 2: Verify target guard against production observation**

Compare production stable attributes with the fixture contract. If selectors differ, update selectors + sanitized fixture + tests together.

- [ ] **Step 3: Verify official voting interval semantics**

Use an official contest statement or an explicit website/server-visible eligibility message. Record the exact source/evidence and set `votingIntervalMs` only when verified.

If not verified: leave null and mark release blocked.

- [ ] **Step 4: Verify official campaign deadline**

Use an official contest statement/page. Record exact timestamp and timezone. Set `campaignEndAt` only when verified.

If not verified: leave null and mark release blocked.

- [ ] **Step 5: Characterize a legitimate manual vote success signal**

With a consenting tester who is legitimately eligible:
1. open the normal page;
2. complete Turnstile manually if required;
3. manually click the normal vote button once;
4. observe only the resulting DOM/UI state;
5. record the minimal stable success marker;
6. sanitize that marker into `success.html`.

No automated action may click the production vote button.

If the website provides no stable success marker, keep automatic result as UNKNOWN and retain the explicit local fallback confirmation from Task 7.

- [ ] **Step 6: Re-run detector tests after selector updates**

```bash
pnpm vitest run tests/unit/target-guard.test.ts tests/unit/page-detector.test.ts tests/unit/turnstile-detector.test.ts tests/unit/success-detector.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit characterization separately**

```bash
git add docs/characterization src/campaign/config.ts src/content tests/fixtures tests/unit
git commit -m "docs: characterize production voting flow"
```

The commit message may remain `docs:` even when selector/config evidence changes are included only if those changes are purely characterization data; otherwise use `fix:`.

---

### Task 11: End-to-End Extension Tests Against Local Fixtures

**Files:**
- Create: `tests/helpers/extension-context.ts`
- Create: `tests/helpers/fixture-router.ts`
- Create: `tests/integration/extension.spec.ts`
- Create: `tests/integration/lifecycle.spec.ts`
- Create: `tests/integration/safety.spec.ts`

**Interfaces:**
- Playwright launches Chromium with the built unpacked extension through a persistent context.
- The exact production target URL is intercepted and fulfilled with local fixture HTML.
- E2E tests never reach the production voting backend.

- [ ] **Step 1: Implement extension test harness**

Build extension before tests. Launch a persistent Chromium context with only the test extension loaded.

- [ ] **Step 2: Implement fixture routing**

Intercept `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html` and fulfill local fixtures.

No fixture test may make a vote-related production network request.

- [ ] **Step 3: Add main-flow E2E**

Test:
- due state opens/reuses one target tab;
- CAPTCHA fixture scrolls/highlights Turnstile area;
- replacing fixture state with ready highlights exact target button;
- Playwright user click on fixture button transitions to VERIFYING;
- success fixture causes persisted success and next schedule;
- extension reload preserves schedule.

- [ ] **Step 4: Add failure-flow E2E**

Test:
- logged out => instruction only;
- not eligible => no vote highlight;
- rejected result => no success persistence;
- changed DOM => PAGE_UNKNOWN + no action;
- wrong submission => no action;
- closed => alarms disabled;
- duplicate due event => one managed tab/cycle.

- [ ] **Step 5: Add safety E2E**

Instrument page listeners to assert:
- extension does not programmatically click the vote button before Playwright human-like click step;
- extension does not access Turnstile iframe internals;
- no extension-originated fetch/XHR to voting or external endpoints;
- target-page mismatch receives no overlay.

- [ ] **Step 6: Verify**

```bash
pnpm build
pnpm test:e2e
```

Expected: all fixture-based E2E tests PASS.

- [ ] **Step 7: Commit**

```bash
git add tests/helpers tests/integration playwright.config.ts
git commit -m "test: add extension integration coverage"
```

---

### Task 12: Release Audits, Packaging, and CI Gates

**Files:**
- Create: `scripts/audit-network.mjs`
- Create: `scripts/package-release.mjs`
- Create: `.github/workflows/release-check.yml`
- Create: `docs/release/release-checklist.md`
- Modify: `README.md`
- Modify: `package.json`

**Interfaces:**
- Produces `pnpm release:check`.
- Produces a reproducible ZIP artifact from a clean build only after all release gates pass.

- [ ] **Step 1: Implement production-source network audit**

Fail if production source contains direct `fetch`, `XMLHttpRequest`, WebSocket, external analytics SDK, or undeclared remote endpoint usage, except browser navigation to the configured target URL through tab APIs.

Avoid false confidence: audit the generated bundle too for unexpected remote URLs.

- [ ] **Step 2: Implement release manifest audit**

From the actual generated release manifest assert:
- MV3;
- exact host allowlist;
- exact permission allowlist;
- no forbidden permission;
- no externally connectable configuration unless explicitly required and reviewed.

- [ ] **Step 3: Create full release-check command**

`pnpm release:check` must run, in this order:

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
node scripts/audit-manifest.mjs
node scripts/audit-network.mjs
pnpm test:e2e
```

Do not package if any command fails.

- [ ] **Step 4: Implement package script**

`scripts/package-release.mjs` invokes the WXT zip/package step only after `release:check` succeeds and prints:
- version;
- artifact path;
- SHA-256 checksum.

Do not publish to Chrome Web Store or Edge Add-ons automatically.

- [ ] **Step 5: Add release GitHub Action**

Manual workflow dispatch only. It:
1. installs from lockfile;
2. runs `release:check`;
3. packages the ZIP;
4. uploads ZIP + checksum as workflow artifacts.

It must not have store credentials or deployment secrets.

- [ ] **Step 6: Write release checklist**

Checklist must include:
- interval verified;
- deadline verified;
- production selectors characterized;
- legitimate manual success signal characterized or fallback chosen;
- permission audit clean;
- network audit clean;
- unit/E2E/build clean;
- unpacked smoke test on current Chrome;
- unpacked smoke test on current Edge;
- privacy disclosure reviewed;
- no automatic vote;
- no Turnstile interaction;
- ZIP checksum recorded;
- human approval before any store submission.

- [ ] **Step 7: Update README**

Include:
- purpose;
- explicit non-bot boundary;
- install for unpacked pilot;
- privacy statement;
- build/test commands;
- how to export diagnostics;
- how to disable/remove extension;
- development/release process.

- [ ] **Step 8: Verify full release gate**

Run:

```bash
pnpm install --frozen-lockfile
pnpm release:check
pnpm run package:release
```

Expected:
- every check exits 0;
- one release ZIP is produced;
- checksum is printed.

- [ ] **Step 9: Commit**

```bash
git add scripts .github/workflows/release-check.yml docs/release README.md package.json
git commit -m "chore: add release verification pipeline"
```

---

### Task 13: Manual Pilot QA on Chrome and Edge

**Files:**
- Update: `docs/release/release-checklist.md`
- Optional: `docs/release/pilot-notes.md`

**Interfaces:**
- Produces evidence for release decision, not code behavior changes.

- [ ] **Step 1: Install clean unpacked build in Chrome**

Use a fresh test browser profile when practical. Verify requested permissions shown by browser match the approved list.

- [ ] **Step 2: Run non-voting production smoke path**

Verify:
- exact project page detection;
- overlay placement;
- login-required handling if observable;
- Turnstile area is only highlighted/scrolled;
- no automatic vote occurs;
- popup/pause/open-page controls work.

Do not cast extra votes just to test.

- [ ] **Step 3: Repeat on Edge**

Record browser version and observations.

- [ ] **Step 4: Validate scheduler with accelerated local fixture configuration**

Do not shorten the production interval. For QA, inject/test scheduling against a development fixture/config path that cannot ship in production. Confirm:
- alarm fires;
- one tab opens;
- restart reconciliation works;
- duplicate cycles do not occur.

- [ ] **Step 5: Inspect extension DevTools**

Confirm:
- no unexpected network traffic from extension context;
- no uncaught exceptions;
- no credential/token logs;
- diagnostics contain only approved fields.

- [ ] **Step 6: Re-run release gate after any pilot fix**

```bash
pnpm release:check
pnpm run package:release
```

Expected: PASS and new checksum.

- [ ] **Step 7: Commit pilot record**

```bash
git add docs/release
git commit -m "docs: record pilot release verification"
```

---

## Final Release Gate

The agent must stop and report **BLOCKED** instead of calling the extension release-ready if any item below is unresolved:

- [ ] Official voting interval semantics are verified and documented.
- [ ] Official campaign deadline is verified and documented.
- [ ] Production target selectors are characterized.
- [ ] Production success behavior is characterized, or the implementation deliberately ships only the explicit local fallback confirmation.
- [ ] Generated manifest contains only approved permissions/host permissions.
- [ ] No production source/bundle contains vote API requests or external analytics/network calls.
- [ ] No code path programmatically clicks the production vote button.
- [ ] No code path accesses/interacts with Turnstile internals or response token.
- [ ] Wrong/ambiguous submission fails closed.
- [ ] Rejected/unknown vote result does not persist success.
- [ ] Scheduler/cycle dedup tests pass.
- [ ] Unit tests pass.
- [ ] Fixture-based Playwright tests pass.
- [ ] Production build passes.
- [ ] Chrome pilot smoke check is recorded.
- [ ] Edge pilot smoke check is recorded.
- [ ] Release ZIP checksum is recorded.
- [ ] Human release owner has reviewed the final ZIP/checklist.

## Agent Execution Protocol

1. Work on a feature branch or isolated worktree; do not develop directly on `main`.
2. Read the design spec and this plan before editing.
3. Execute tasks in order unless a failed assumption explicitly forces a return to the relevant earlier task.
4. Use TDD red -> green for each task that specifies it.
5. Commit at every task boundary using the listed commit intent.
6. Never weaken a safety invariant to make a test pass.
7. If production behavior contradicts the spec, stop dependent work, document the observation, and update the design/plan through review rather than silently adapting.
8. Before any claim that a task is complete, run the task's stated verification commands and record exact results.
9. Before opening the release PR, run `pnpm release:check` from a clean checkout/worktree.
10. Open a PR to `main` with:
   - task/commit summary;
   - exact verification commands and results;
   - characterization evidence;
   - unresolved risks;
   - release ZIP checksum if produced.
11. Do not merge or publish to an extension store without explicit human approval.

## Definition of Done

Implementation work is done only when the Final Release Gate is fully satisfied or the agent clearly returns a blocked report naming the exact missing prerequisite. Passing tests alone is not sufficient evidence of release readiness.
