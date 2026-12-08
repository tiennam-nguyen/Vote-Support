import type { PageState } from '../domain/page-state';

export interface OverlayHandle {
  remove(): void;
}

const labels: Partial<Record<PageState, string>> = {
  READY_TO_VOTE: 'Sẵn sàng bình chọn — bạn tự bấm BÌNH CHỌN.',
  CAPTCHA_REQUIRED: 'Xác minh tại đây để tiếp tục.',
  LOGIN_REQUIRED: 'Đăng nhập bằng giao diện của website để tiếp tục.',
  NOT_YET_ELIGIBLE: 'Website báo chưa đến lượt bình chọn. Vui lòng chờ.',
  PAGE_UNKNOWN: 'Không nhận diện được trang. Vui lòng tiếp tục thủ công.',
  VERIFYING: 'Đang chờ kết quả từ website.',
  SUCCESS: 'Đã ghi nhận thành công.',
  CLOSED: 'Cổng bình chọn đã đóng.',
};

export function showGuidance(
  kind: PageState,
  anchor: HTMLElement,
): OverlayHandle {
  const doc = anchor.ownerDocument;
  const overlay = doc.createElement('aside');
  overlay.dataset.voteAssistOverlay = '';
  overlay.setAttribute('role', 'status');
  overlay.textContent =
    kind === 'READY_TO_VOTE' && anchor.id === 'btn-confirm-vote'
      ? 'Sẵn sàng bình chọn — bạn tự bấm XÁC NHẬN BÌNH CHỌN.'
      : (labels[kind] ?? 'Vui lòng kiểm tra website.');
  overlay.style.cssText =
    'display:block;position:static;pointer-events:none;padding:12px;margin:12px 0;background:#edf6ff;color:#142c49;border:2px solid #176eb0;border-radius:8px;font:16px system-ui';
  // A normal-flow sibling cannot obscure the website control.
  const modalFooter = anchor.closest<HTMLElement>('.svthm-modal-footer');
  if (modalFooter) {
    modalFooter.insertAdjacentElement('beforebegin', overlay);
  } else {
    anchor.insertAdjacentElement('beforebegin', overlay);
  }
  const oldOutline = anchor.style.outline,
    oldOffset = anchor.style.outlineOffset;
  anchor.style.outline = '3px solid #176eb0';
  anchor.style.outlineOffset = '4px';
  anchor.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  return {
    remove() {
      overlay.remove();
      anchor.style.outline = oldOutline;
      anchor.style.outlineOffset = oldOffset;
    },
  };
}
