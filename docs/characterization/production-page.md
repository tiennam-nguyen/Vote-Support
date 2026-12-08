# Production characterization — Task 10 Complete (Pending Task 13 Live Pilot)

Observation windows:
- 2026-12-08, approximately 10:39–10:42 Asia/Bangkok (UTC+7): public logged-out & signed-in waiting DOM.
- 2026-12-08, approximately 11:27–11:38 Asia/Bangkok (UTC+7): live signed-in eligible DOM (`1036x740` viewport) + static page & public CDN script characterization (`usi.js`, `va.js`, `va.sinhvien.js`).

Local verification environment: Windows, Node 24.13.0, pnpm 11.25.0.
No automated vote button click, Turnstile interaction, iframe interior read, or cookie/token extraction was performed.

## Sources and timing

1. [READ] User-supplied [published voting rules](https://docs.google.com/document/d/e/2PACX-1vRIStw2BX_39fDOyJ1-7ZFlVl0WxSrsHd4hoHUM-RIRQacvxcio6wZ3hbE-wir4kOC2Bkqaqqa4GvmM/pub), fetched live, HTTP 200:
   - Section 3 specifies closing at **23:59 on 17 December 2026**, Vietnam time UTC+7 (`2026-12-17T23:59:00+07:00`).
   - Section 4 specifies at least **24 hours between successful recorded votes on the same project by the same account**.
2. [READ] Official production `va.sinhvien.js` (`https://s1.vnecdn.net/vnexpress/restruct/j/v9598/v3/helper/interactions/va/va.sinhvien.js`), fetched live, HTTP 200:
   - `text_rule_online`: `"Mỗi tài khoản được bình chọn cho một hoặc nhiều dự án, tối đa cả 30 dự án. Đối với từng dự án, hai lượt bình chọn liên tiếp từ cùng tài khoản phải cách nhau ít nhất 24 giờ, tính từ thời điểm lượt trước được ghi nhận thành công."`
   - Independently confirms the rolling **24-hour (`86_400_000` ms)** interval from confirmed vote success.
3. Requested safety margin: **5 seconds** (`5 / 60` minutes). Website eligibility always takes precedence over local scheduling.

## Characterized production DOM contract

Target URL: `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html`

- **Target guard (`assertTargetPage`):**
  - Exact URL match (`https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html`).
  - Exactly one `section.svthm-detail-top30-overview`.
  - Inside it: one `.svthm-detail-top30-info` containing one `h1` (`h1.svthm-detail-project-name`) whose normalized trimmed text equals `Thủy Đình Rối Số`.
  - Every `button.vote_article_button` inside `section.svthm-detail-top30-overview` has `data-submission-id="1012"`, every `[data-vote-article]` starts with `1012-`, every `[data-vote-article-week]` equals `1012`, and every `[data-vote-article-name]` equals `sinhvienthehemoi`.
  - Responsive CTAs inside `section.svthm-detail-top30-overview`: `.svthm-detail-cta--desktop` and `.svthm-detail-cta--mobile` (`display: none` when inactive). Exactly one visible target button must exist; dual-visible or zero-visible fails closed to `PAGE_UNKNOWN`.
  - Recommendation cards for other submissions (`974`, `840`, `754`, `996`, etc.) sit in separate `<section>` blocks outside `section.svthm-detail-top30-overview` and are ignored.

- **Auth & loading markers (presence and visibility only; no PII/account text read):**
  - Logged out: visible `a.log_txt.myvne_login_button`.
  - Logged in: visible `#myvne_avatar_taskbar` or `#myvne_user_logged`.
  - Contradiction (both visible): `PAGE_UNKNOWN`.
  - Loading: `#myvne_taskbar` present before either auth marker is visible, or target widget still carries `[data-vote-loading]` / `[data-component-type="vote_article"]` prior to `va.js` initialization -> `PAGE_LOADING`.

- **Two-step voting flow (observed in `va.sinhvien.js` + `va.js` + live eligible DOM):**
  1. **Closed:** target wrapper inside `section.svthm-detail-top30-overview` has `.event-ended` -> `CLOSED`.
  2. **Stage 1 (`READY_TO_VOTE`):** logged in, no `#modal-vote`, single visible enabled `button.vote_article_button[data-submission-id="1012"]` with normalized uppercase text `BÌNH CHỌN`. Clicking it opens `#modal-vote` via `VaSinhVien.openConfirm`; it does **not** record `TRUSTED_VOTE_INTENT`.
  3. **Stage 2 (`CAPTCHA_REQUIRED`):** visible `#modal-vote` with `.svthm-modal-project-name` equal to `Thủy Đình Rối Số` or `Dự án: Thủy Đình Rối Số`, `button#btn-confirm-vote` disabled, and visible `#cf-turnstile-token` container -> Turnstile anchor is `#cf-turnstile-token` (no iframe interior or token reads). Wrong-project `#modal-vote` fails closed to `PAGE_UNKNOWN`.
  4. **Stage 3 (`READY_TO_VOTE` final action):** verified `#modal-vote` with visible, enabled `button#btn-confirm-vote` -> highlights `#btn-confirm-vote` and attaches the `{ capture: true }` trusted-click listener (`findFinalVoteButton`).
  5. **Stage 4 (`VERIFYING`):** upon clicking `#btn-confirm-vote`, `va.sinhvien.js` closes `#modal-vote`, sets the target `1012` button to `disabled` with text `ĐANG GỬI...` -> `VERIFYING`.
  6. **Success (`SUCCESS`):** `Va.addVoteArticle` + `VaSinhVien.showSuccess` mark `data-svthm-voted="1"` / `.success.disabled` / `ĐÃ BÌNH CHỌN` and open visible `#modal-vote-success` with `#modal-success-title` equal to `Bình chọn thành công`. Requires prior trusted click on `#btn-confirm-vote` (`attempted && !hadSuccess`).
  7. **Rejection (`rejected`):** `Va.showAlertBox` opens visible `.mfp-wrap .white-popup .content-popup` -> `detectVoteResult` returns `rejected`, `detectPageState` returns `PAGE_UNKNOWN`.
  8. **Already voted (`NOT_YET_ELIGIBLE`):** logged in, no `#modal-vote` / `#modal-vote-success`, visible target `1012` button is `disabled` / `aria-disabled="true"` / `.is-disabled` / `ĐÃ BÌNH CHỌN` or wrapper has `[data-svthm-voted="1"]` / `.success` / `.disabled`.

## Remaining verification gate

- [tests/fixtures/production-public.html](../../tests/fixtures/production-public.html), [tests/fixtures/production-waiting.html](../../tests/fixtures/production-waiting.html), and [tests/fixtures/production-eligible.html](../../tests/fixtures/production-eligible.html) preserve the sanitized observed production snapshots.
- Live manual vote QA in Chrome/Edge (Task 13) remains required to observe the live post-vote transition in a supported browser before final release packaging, `main` merge, and push.
