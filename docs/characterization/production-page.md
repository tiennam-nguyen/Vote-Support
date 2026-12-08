# Production characterization — BLOCKED at Task 10

Observation window: 2026-12-08, approximately 10:39–10:42 Asia/Bangkok (UTC+7).
Code inspected: branch `feat/vote-assist-extension`, Tasks 1–9 head `03da404`.
Local verification environment: Windows, Node 24.13.0, pnpm 11.25.0.
Live observation environment: visible-page-capable ChatGPT in-app browser, normal public browsing session. This is **not** a recorded Chrome/Edge unpacked pilot. Browser engine/version was not exposed by the available DOM-only inspection surface: UNKNOWN.

## Sources and timing

[READ] User-supplied [published voting rules](https://docs.google.com/document/d/e/2PACX-1vRIStw2BX_39fDOyJ1-7ZFlVl0WxSrsHd4hoHUM-RIRQacvxcio6wZ3hbE-wir4kOC2Bkqaqqa4GvmM/pub), fetched live with Firecrawl, HTTP 200, retrieval ID `01a253bb-61a6-7029-802b-7ed2bdc4a118`.

- Section 3 specifies closing at **23:59 on 17 December 2026**, Vietnam time UTC+7.
- Section 4 specifies at least **24 hours between successful recorded votes on the same project by the same account**.
- Derived timestamp: `2026-12-17T23:59:00+07:00`, equivalently `2026-12-17T16:59:00Z`. This uses the stated closing minute conservatively; no assumption about an inclusive last second.
- Requested extra delay: configured candidate margin **5 seconds**. This never establishes website eligibility. Any observed waiting state takes precedence.
- [UNKNOWN] The supplied document's publication/provenance link from the official website was not independently established. The observed official [general rules page](https://sinhvienthehemoi.com/cuoc-thi-online/the-le) had no top-level link or iframe to this document in this session; the public Top 30 retrieval did not supply one either. This does not disprove authenticity.
- Timing semantics and UTC+7 are verified from the published rule text supplied by the user. Source values have not yet been activated in code because Task 10 is incomplete; the safe inactive production configuration remains `null` until that task can close. The backlink limitation above is a source-provenance bound, not an additional request to the user.

## Top-level public DOM observed

[RAN / browser observation] Exact [target page](https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html) loaded with document title and one h1 equal to `Thủy Đình Rối Số`.

Read-only browser queries inspected only these top-level elements and allowlisted attributes:

- One `.svthm-detail-top30-info` containing the project h1.
- Two `button.vote_article_button[data-submission-id="1012"]` elements, in `.svthm-detail-cta--desktop` and `.svthm-detail-cta--mobile`.
- Desktop button had a layout rectangle; mobile button did not in this viewport. No viewport width/browser version was captured: UNKNOWN.
- Both target buttons had title `Bình chọn cho dự án Thủy Đình Rối Số`.
- The visible target's aria-label identifies the represented university. This label is public and is not an account identifier.
- Separate recommendation area contained other submission IDs, including `996`, `991`, and `754`. A global text search for BÌNH CHỌN is unsafe.
- Header contained `a.log_txt.myvne_login_button` labeled `Đăng nhập`.
- `#cf-turnstile-container` existed with computed `display: none`. No visible challenge was observed.
- No reads of iframe interiors, hidden response fields, cookies, account IDs, credentials, or network vote requests were performed. The production vote button was not clicked. No production vote was cast by automation.

[INFERRED] The header is consistent with a logged-out session. This alone does **not** prove the website's login-required, eligible, or session-expiry contract.

A minimal sanitized representation is retained in `tests/fixtures/production-public.html`. It omits vote counts, dynamic wrapper names, unrelated public content, and all session/challenge data.

## Contract mismatch and stop decision

[READ] Current domain fixtures explicitly use the provisional `data-contract="fixture-v1"` contract. Production does not expose that contract.

[RAN] `tests/unit/production-contract.test.ts` feeds the observed public markup to the real target guard, detector, vote selector, and controller. Expected safe behavior: `PAGE_UNKNOWN`, no target vote button, no guidance overlay.

Production flags remain `productionContractVerified: false` and `automaticSuccessVerified: false`. No selectors are guessed from an enabled-looking button: logged-out production already renders a button without the disabled attribute. Absence of disabled/Turnstile markers cannot establish readiness.

Task 10 is **incomplete**. Tasks 11–13 are **not executed** beyond the minimal popup harness required by Task 9. No release ZIP, checksum, release-ready claim, merge, or store publication is authorized by this evidence.

## Exact prerequisites to resume

1. Retain the supplied published rules as the timing evidence: rolling 24 hours, 17 December 2026 at 23:59 UTC+7. Apply those values together with the 5-second margin when Task 10 can close.
2. Use a consenting tester in a normal supported browser profile to observe login-required and authenticated page states, a visible challenge if the website presents one, and waiting/not-eligible behavior. Record Chrome/Edge versions and only minimal DOM attributes/text; never export secrets or challenge response fields.
3. Characterize an ordinary legitimate manual vote result only if the tester voluntarily votes and is eligible, or explicitly choose a fallback-only release. Automation must never press the production vote button or interact with Turnstile.
4. Implement the evidence-backed production contract and update sanitized fixtures/tests together, including unique visible responsive button selection and rejection of ambiguous/wrong projects. Re-run Task 10's exact detector command before closing the task.
5. Continue Tasks 11, 12, and 13 in order, then close all Final Release Gate items. `pnpm release:check` and packaging do not exist yet because their Task 12 has not been reached.

Release sequencing also needs an explicit review before packaging: the user's all-gates-before-release-ZIP rule includes the ZIP's own checksum and human review of that ZIP. Do not silently treat those self-dependent items as already passed.

## Verification

The final command outputs and task boundary commits are recorded in [implementation status](../implementation-status.md). A passing synthetic test suite does not establish working production guidance.
