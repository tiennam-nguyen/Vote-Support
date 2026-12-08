# Release Checklist — Thủy Đình Rối Số Vote Assist (`0.1.0`)

Target: `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html` (submission `1012`)

## Characterized Rules & Production Contract

- [x] Official voting interval verified and documented: rolling 24 hours (`86_400_000` ms), confirmed by published rules Section 4 and `va.sinhvien.js` (`text_rule_online`).
- [x] Official campaign deadline verified and documented: `2026-12-17T23:59:00+07:00`, confirmed by published rules Section 3.
- [x] Production target selectors characterized (`section.svthm-detail-top30-overview`, `.svthm-detail-top30-info h1`, `button.vote_article_button[data-submission-id="1012"]`, `#modal-vote` / `#btn-confirm-vote`, `#cf-turnstile-token`, `#modal-vote-success`, `.mfp-wrap .white-popup`).
- [x] Production automatic success (`#modal-vote-success` + voted `1012` state) and explicit local fallback confirmation (`Trang đã báo bình chọn thành công`) implemented and tested.

## Safety & Automated Verification Gates

- [x] Generated MV3 manifest contains only `storage`, `alarms`, `tabs` and `https://sinhvienthehemoi.com/*`; content script matches only the exact `1012` URL (`node scripts/audit-manifest.mjs`).
- [x] Production source and built bundle contain zero direct vote API requests, analytics, `fetch`, `XHR`, `WebSocket`, or undeclared URLs (`node scripts/audit-network.mjs`).
- [x] No code path programmatically clicks any vote button or submits forms (`audit-manifest.mjs` + `safety.spec.ts`).
- [x] No code path accesses `contentDocument`, `contentWindow`, or `cf-turnstile-response` (`audit-manifest.mjs` + `turnstile-detector.test.ts`).
- [x] Wrong/ambiguous submission ID, wrong project modal, or changed DOM fails closed (`PAGE_UNKNOWN`, no overlay).
- [x] Rejected alert popup or unknown result without fallback confirmation never records success.
- [x] Scheduler, restart reconciliation, and single-active-cycle deduplication pass (`scheduler.test.ts`, `cycle-manager.test.ts`, `review-regressions.test.ts`, `lifecycle.spec.ts`).
- [x] ESLint and strict TypeScript typecheck pass (`pnpm lint`, `pnpm typecheck`).
- [x] Unit test suite passes (17 files, 89 tests via `pnpm test:unit`).
- [x] Fixture-based Playwright E2E suite passes via hermetic CDP routing (14 tests across `extension.spec.ts`, `lifecycle.spec.ts`, `popup.spec.ts`, `safety.spec.ts` via `pnpm test:e2e`).
- [x] Production WXT build passes (`pnpm build`).
- [x] Privacy disclosure and local-only diagnostics reviewed (`timestamp`, `event`, `cycleId`, `pageState`, `errorCode` only).

## Live Pilot & Release Packaging

- [x] Chrome unpacked live manual vote QA passed (`[USER-REPORTED]` 2026-12-08: full live workflow tested on `.output/chrome-mv3` build and approved for release).
- [ ] Microsoft Edge unpacked live smoke check recorded separately (compatible Chromium MV3 manifest; not separately tested in this session).
- [x] Clean release ZIP generated and SHA-256 checksum recorded (`pnpm run package:release` -> `release/vote-assist-0.1.0-chrome-mv3.zip`, SHA-256: `ad1121ae7f9eb332a838a58b968d0bcd1b4bf8c92b99021b89c9269c8fb25452`).
- [x] Project owner authorized packaging, merging to `main`, and pushing to `origin` (`2026-12-08`).
