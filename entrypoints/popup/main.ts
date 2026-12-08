import { browser } from 'wxt/browser';
import './style.css';
interface Summary {
  enabled: boolean;
  pageState: string | null;
  nextEligibleAt: number | null;
  timingVerified: boolean;
  productionVerified: boolean;
}
const toggle = document.querySelector<HTMLButtonElement>('#toggle')!;
let enabled = false;
async function render() {
  const s = (await browser.runtime.sendMessage({
    kind: 'GET_SUMMARY',
    schemaVersion: 1,
  })) as Summary | null;
  if (!s) throw new Error('Không kết nối được nền hỗ trợ.');
  enabled = s.enabled;
  toggle.disabled = false;
  toggle.textContent = enabled ? 'Tạm dừng' : 'Bật hỗ trợ bình chọn';
  const labels: Record<string, string> = {
    PAGE_LOADING: 'Đang đọc trang',
    LOGIN_REQUIRED: 'Cần đăng nhập',
    NOT_YET_ELIGIBLE: 'Website báo chưa đến lượt',
    CAPTCHA_REQUIRED: 'Cần bạn xác minh',
    READY_TO_VOTE: 'Sẵn sàng — bạn tự bấm Bình chọn',
    VERIFYING: 'Đang chờ kết quả',
    SUCCESS: 'Đã ghi nhận thành công',
    CLOSED: 'Cổng bình chọn đã đóng',
    PAGE_UNKNOWN: 'Cần tiếp tục thủ công',
  };
  document.querySelector('#state')!.textContent = enabled
    ? (labels[s.pageState ?? ''] ?? 'Đã bật hỗ trợ')
    : 'Đang tạm dừng';
  document.querySelector('#schedule')!.textContent = !s.timingVerified
    ? 'Chưa xác minh lịch bình chọn'
    : s.nextEligibleAt === null
      ? 'Chưa ghi nhận lượt bình chọn'
      : 'Lượt tiếp theo: ' + new Date(s.nextEligibleAt).toLocaleString('vi-VN');
  document.querySelector('#contract')!.textContent = s.productionVerified
    ? ''
    : 'Chưa xác minh DOM production — hướng dẫn tự động đang khóa.';
}
function report() {
  document.querySelector('#error')!.textContent =
    'Không kết nối được nền hỗ trợ. Hãy mở lại tiện ích.';
}
toggle.addEventListener('click', () => {
  void browser.runtime
    .sendMessage({ kind: 'SET_ENABLED', schemaVersion: 1, value: !enabled })
    .then(render)
    .catch(report);
});
document.querySelector('#open')!.addEventListener('click', () => {
  void browser.runtime
    .sendMessage({ kind: 'OPEN_PAGE', schemaVersion: 1 })
    .catch(report);
});
void render().catch(report);
