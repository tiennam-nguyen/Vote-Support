# Thủy Đình Rối Số Vote Assist

Local Chromium Manifest V3 extension for desktop Chrome and Microsoft Edge that assists supporters voting for **Thủy Đình Rối Số** (submission `1012`) on [`sinhvienthehemoi.com`](https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html).

> **Status:** Ready for supporter use on desktop Chrome (live single-vote workflow confirmed by project owner; automated unit, audit, and fixture-based Playwright E2E checks pass). Note: Microsoft Edge shares the Chromium MV3 manifest (`storage`, `alarms`, `tabs`) and passes unpacked instructions, though a separate live Edge smoke run has not yet been recorded.

---

## Explicit Non-Bot Boundary

This extension is a local workflow assistant, **not** an automated voting bot:

- **No auto-voting:** Never clicks **BÌNH CHỌN** or **XÁC NHẬN BÌNH CHỌN**, and never calls any voting HTTP API directly.
- **Human-only verification:** Never clicks inside Cloudflare Turnstile, never accesses `iframe.contentDocument` / `iframe.contentWindow`, and never reads or relays Turnstile tokens.
- **No credential or cookie handling:** Never asks for passwords, never accesses `cookies`, and relies strictly on your own existing browser session.
- **Fail closed:** Only activates on the exact project URL `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html` when the DOM matches **Thủy Đình Rối Số** / submission `1012`; otherwise stops with `PAGE_UNKNOWN` (`Cần tiếp tục thủ công`).
- **Website state wins:** Official contest rules specify a rolling **24-hour** interval between confirmed votes on the same project and a closing time of **2026-12-17 23:59 UTC+7** (with a 5-second local safety margin). If the website marks the vote ineligible (`ĐÃ BÌNH CHỌN`), the extension never overrides it.

---

## Quick Start for Supporters (Unpacked Install)

For a full Vietnamese guide, see [docs/pilot-guide.vi.md](docs/pilot-guide.vi.md).

1. Obtain the release extension folder:
   - Either extract `vote-assist-0.1.0-chrome-mv3.zip` to a permanent folder (for example `Documents\vote-assist-0.1.0`), **or** build from source (`pnpm build`) and use `.output/chrome-mv3`.
   - Make sure `manifest.json` is directly inside the folder you select, and keep the folder in place while using the extension.
2. Open `chrome://extensions` in Chrome (or `edge://extensions` in Microsoft Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select that folder.
5. Pin **Thủy Đình Rối Số Vote Assist** (`0.1.0`) to your browser toolbar.

---

## How the Assisted Workflow Works

1. Click the extension icon and click **Bật hỗ trợ bình chọn**.
2. When eligible (or when you click **Mở trang**), the extension opens or focuses the exact Thủy Đình Rối Số tab.
3. Depending on the page state, the extension scrolls to the next required step without obscuring website controls:
   - **Logged out:** Shows a banner reminding you to sign in normally on the website.
   - **Already voted (`ĐÃ BÌNH CHỌN`):** Shows waiting guidance and takes no vote action.
   - **Stage 1 (`BÌNH CHỌN` ready):** Highlights the visible submission-`1012` **BÌNH CHỌN** button. Click it manually to open the website's confirmation modal (`#modal-vote`).
   - **Stage 2 (Turnstile visible):** Highlights `#cf-turnstile-token` (`Xác minh tại đây để tiếp tục.`) while **XÁC NHẬN BÌNH CHỌN** is disabled. Complete Turnstile manually.
   - **Stage 3 (Confirm ready):** Once **XÁC NHẬN BÌNH CHỌN** enables, the extension highlights it. Click **XÁC NHẬN BÌNH CHỌN** manually.
   - **Result & 24h scheduling:** Observes `ĐANG GỬI...` -> `#modal-vote-success` (`Bình chọn thành công`), persists the local timestamp, sets the toolbar badge to `✓`, and schedules the next cycle (`+24h 5s`, capped at `2026-12-17T23:59:00+07:00`). If the site stays in an unknown state for 3 seconds after your trusted click without an error alert, a manual fallback confirmation button (`Trang đã báo bình chọn thành công`) appears.

### Toolbar Badges

- `✓`: Latest vote confirmed
- `24h`: Waiting for next eligible time
- `!`: Due / active voting cycle
- `?`: Paused or waiting on user action (login, Turnstile, manual check)
- `×`: Campaign closed

---

## Privacy, Diagnostics, Pause & Removal

- **Permissions:** `storage`, `alarms`, `tabs` only. Host access is limited to `https://sinhvienthehemoi.com/*` (content script runs only on the exact `thuy-dinh-roi-so-1012.html` URL).
- **Zero external traffic:** Static source and bundle audits verify no `fetch`, `XMLHttpRequest`, `WebSocket`, analytics, or backend servers.
- **Local storage only:** Stores schedule timestamps and at most 100 local diagnostic events (`timestamp`, `event`, `cycleId`, `pageState`, `errorCode`) in `chrome.storage.local`.
- **Pause or toggle auto-open:** Click **Tạm dừng** in the popup, or open **Cài đặt và diagnostics** (`options.html`) to toggle *Tự mở trang khi đến lượt đã xác minh*.
- **Export / clear diagnostics:** In **Cài đặt và diagnostics**, click **Chuẩn bị xuất diagnostics** -> **Tải diagnostics JSON** (downloads `vote-assist-diagnostics.json`) or **Xóa diagnostics**.
- **Remove:** Click **Remove** on `chrome://extensions` or `edge://extensions`.

---

## Compatibility Scope

- **Supported:** Desktop Chrome and Microsoft Edge (Chromium Manifest V3, Windows / macOS), one browser profile per installation.
- **Not supported:** Mobile browsers (Android/iOS), Firefox, Safari, Incognito mode, or cross-profile syncing.

---

## Development, Audits, and Packaging

Requires **Node.js 24** (`>=24.0.0`) and **pnpm 11.25.0** (on Windows when `pnpm` is not on `PATH`, run via `npx --yes pnpm@11.25.0`).

```bash
pnpm install --frozen-lockfile
pnpm check                # lint + typecheck + unit tests + production build + manifest audit
pnpm test:e2e             # Playwright Chromium extension tests against hermetic CDP fixtures
pnpm release:check        # lint + typecheck + unit + build + manifest audit + network audit + E2E
pnpm run package:release  # runs release:check then writes release/vote-assist-<version>-chrome-mv3.zip + .sha256
```

Automated Playwright tests intercept HTTP/HTTPS traffic via browser-level CDP `Fetch.enable` and serve sanitized fixtures under `tests/fixtures/`—automated tests never send production votes. See [docs/release/release-checklist.md](docs/release/release-checklist.md), [docs/characterization/production-page.md](docs/characterization/production-page.md), and [docs/implementation-status.md](docs/implementation-status.md).
