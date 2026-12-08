# Thủy Đình Rối Số Vote Assist

Local Chromium Manifest V3 extension for desktop Chrome and Microsoft Edge that assists supporters voting for **Thủy Đình Rối Số** (submission `1012`) on [`sinhvienthehemoi.com`](https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html).

> **Current status:** Implementation, production DOM/script characterization, unit tests, manifest/network audits, and fixture-based Playwright E2E checks (Tasks 1–12) are complete on `feat/vote-assist-extension`. **Live Chrome/Edge manual voting QA (Task 13)** is the final active gate before packaging the release ZIP and merging to `main`.

---

## Explicit Non-Bot Boundary

This extension is a local workflow assistant, **not** an automated voting bot:

- **No auto-voting:** Never clicks **BÌNH CHỌN** or **XÁC NHẬN BÌNH CHỌN**, and never calls any voting HTTP API directly.
- **Human-only verification:** Never clicks inside Cloudflare Turnstile, never accesses `iframe.contentDocument` / `iframe.contentWindow`, and never reads or relays Turnstile tokens.
- **No credential or cookie handling:** Never asks for passwords, never accesses `cookies`, and relies strictly on your own existing browser session.
- **Fail closed:** Only activates on the exact project URL `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html` when the DOM matches **Thủy Đình Rối Số** / submission `1012`; otherwise stops with `PAGE_UNKNOWN` (`Cần tiếp tục thủ công`).
- **Website state wins:** Official contest rules specify a rolling **24-hour** interval between confirmed votes on the same project and a closing time of **2026-12-17 23:59 UTC+7** (with a 5-second local safety margin). If the website marks the vote ineligible (`ĐÃ BÌNH CHỌN`), the extension never overrides it.

---

## How the Assisted Workflow Works

1. Click **Bật hỗ trợ bình chọn** in the extension popup.
2. When a cycle is due (or when you click **Mở trang**), the extension opens or reuses the exact Thủy Đình Rối Số tab.
3. Depending on the page state, the extension scrolls to the next needed step without obscuring website controls:
   - **Logged out:** Shows a banner prompting you to log in normally on the website.
   - **Already voted (`ĐÃ BÌNH CHỌN`):** Shows waiting guidance and takes no vote action.
   - **Stage 1 (`BÌNH CHỌN` ready):** Highlights the visible submission-`1012` **BÌNH CHỌN** button. You click it manually to open the site's confirmation popup (`#modal-vote`).
   - **Stage 2 (Turnstile visible):** Highlights `#cf-turnstile-token` (`Xác minh tại đây để tiếp tục.`) while **XÁC NHẬN BÌNH CHỌN** is disabled. Complete Turnstile manually.
   - **Stage 3 (Confirm ready):** Once **XÁC NHẬN BÌNH CHỌN** enables, the extension highlights it. You click **XÁC NHẬN BÌNH CHỌN** manually.
   - **Result & cooldown:** Observes `ĐANG GỬI...` -> `#modal-vote-success` (`Bình chọn thành công`), persists the local timestamp, sets the toolbar badge to `✓`, and schedules the next reminder (`+24h 5s`, capped at the campaign deadline). If the page stays in an unknown state after a trusted click, a manual fallback confirmation button appears after 3 seconds.

Toolbar badges: `✓` (confirmed), `24h` (waiting), `!` (active due cycle), `?` (paused or needs manual action), `×` (campaign closed).

---

## Privacy & Permissions

- **Manifest permissions:** `storage`, `alarms`, `tabs` only.
- **Host permissions:** `https://sinhvienthehemoi.com/*` (content script runs only on the exact `thuy-dinh-roi-so-1012.html` URL).
- **No external network traffic:** Source and built bundle audits verify zero `fetch`, `XMLHttpRequest`, `WebSocket`, analytics, or backend endpoints.
- **Local storage only:** Stores cycle state, timestamps, and a rolling 100-entry diagnostic ring buffer (`timestamp`, `event`, `cycleId`, `pageState`, `errorCode`) in `chrome.storage.local`. Zero usernames, emails, cookies, or CAPTCHA tokens are stored.

---

## Install Unpacked Pilot (Chrome / Microsoft Edge)

For end-user instructions in Vietnamese, see [docs/pilot-guide.vi.md](docs/pilot-guide.vi.md).

1. Build locally (`pnpm build`, see below) or receive the built `.output/chrome-mv3` folder.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `.output/chrome-mv3` directory containing `manifest.json`.
5. Pin **Thủy Đình Rối Số Vote Assist** (`0.1.0`) from the browser extensions menu.

### Diagnostics, Pause, and Removal

- **Pause:** Open the extension popup and click **Tạm dừng**.
- **Export or clear diagnostics:** Open **Cài đặt và diagnostics** from the popup -> click **Chuẩn bị xuất diagnostics** -> **Tải diagnostics JSON** (or **Xóa diagnostics**).
- **Remove:** Click **Remove** on `chrome://extensions` or `edge://extensions`.

---

## Development & Release Verification

Requires **Node.js 24** (`>=24.0.0`) and **pnpm 11.25.0** (on Windows without `pnpm` on `PATH`, prefix commands with `npx --yes pnpm@11.25.0`).

```bash
pnpm install --frozen-lockfile
pnpm check          # lint + typecheck + unit tests + production build + manifest audit
pnpm test:e2e       # Playwright Chromium extension suite against hermetic local fixtures
pnpm release:check  # lint + typecheck + unit + build + manifest audit + network audit + E2E
pnpm run package:release  # runs release:check then produces release/vote-assist-<version>-chrome-mv3.zip + .sha256
```

All Playwright tests intercept HTTP/HTTPS traffic via browser-level CDP and serve sanitized local fixtures under `tests/fixtures/`—automated tests never send production votes. See [docs/release/release-checklist.md](docs/release/release-checklist.md) and [docs/characterization/production-page.md](docs/characterization/production-page.md) for gate tracking.
