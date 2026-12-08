import { assertTargetPage, findVisibleSuccessModal } from './target-guard';
import { detectPageState } from './page-detector';
import { detectTurnstile } from './turnstile-detector';
import { findFinalVoteButton, findTargetVoteButton } from './vote-detector';
import { attachTrustedVoteIntent } from './trusted-click';
import { detectVoteResult, canConfirmFallback } from './success-detector';
import { showGuidance, type OverlayHandle } from './overlay';
import type { Message } from '../protocol/messages';

export interface ControllerOptions {
  doc: Document;
  url: () => string;
  cycleId: string;
  contractVerified: boolean;
  automaticSuccessVerified: boolean;
  send(message: Message): Promise<unknown>;
}

export function startController(o: ControllerOptions) {
  let stopped = false,
    attempted = false,
    settled = false,
    unknownReady = false,
    hadSuccess = false;
  let overlay: OverlayHandle | null = null,
    detach = () => {},
    fallback: HTMLElement | null = null;
  let lastSignature = '',
    anchor: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined,
    resultTimer: ReturnType<typeof setTimeout> | undefined;
  let messages: Promise<unknown> = Promise.resolve();

  const send = (message: Message) => {
    messages = messages
      .then(() => o.send(message))
      .catch(() => {
        dispose();
      });
    return messages;
  };

  const scoped = { schemaVersion: 1 as const, cycleId: o.cycleId };
  const clear = () => {
    detach();
    detach = () => {};
    overlay?.remove();
    overlay = null;
    fallback?.remove();
    fallback = null;
    anchor = null;
  };

  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void inspect();
    }, 100);
  });

  function observe() {
    if (!stopped) {
      observer.observe(o.doc.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    }
  }

  function dispose() {
    stopped = true;
    observer.disconnect();
    clearTimeout(timer);
    clearTimeout(resultTimer);
    clear();
  }

  async function inspect() {
    if (stopped) return;
    observer.disconnect();
    try {
      const target = assertTargetPage(o.doc, o.url());
      if (!o.contractVerified || !target.ok) {
        clear();
        lastSignature = '';
        void send({ ...scoped, kind: 'PAGE_OBSERVED', state: 'PAGE_UNKNOWN' });
        return messages.then(() => {});
      }
      const observation = detectPageState(o.doc, o.url());
      const result = attempted
        ? detectVoteResult(
            o.doc,
            { attempted, hadSuccess },
            o.automaticSuccessVerified,
          )
        : 'unknown';
      if (attempted && !settled && result === 'rejected') {
        settled = true;
        clear();
        void send({
          ...scoped,
          kind: 'VOTE_RESULT_OBSERVED',
          result: 'rejected',
        });
        return messages.then(() => {});
      }
      if (
        attempted &&
        !settled &&
        result === 'success' &&
        o.automaticSuccessVerified
      ) {
        settled = true;
        clear();
        void send({
          ...scoped,
          kind: 'VOTE_RESULT_OBSERVED',
          result: 'success',
        });
        return messages.then(() => {});
      }
      const current =
        attempted &&
        !settled &&
        ['READY_TO_VOTE', 'SUCCESS'].includes(observation.state)
          ? 'VERIFYING'
          : observation.state === 'SUCCESS' && !attempted
            ? 'PAGE_UNKNOWN'
            : observation.state;
      const nextAnchor =
        current === 'CAPTCHA_REQUIRED'
          ? detectTurnstile(o.doc).anchor
          : current === 'READY_TO_VOTE'
            ? findTargetVoteButton(o.doc, o.url())
            : target.component;
      const signature = current + ':' + String(unknownReady);
      if (signature !== lastSignature || nextAnchor !== anchor) {
        clear();
        lastSignature = signature;
        anchor = nextAnchor;
        if (
          current !== 'PAGE_UNKNOWN' &&
          current !== 'PAGE_LOADING' &&
          nextAnchor
        ) {
          overlay = showGuidance(current, nextAnchor);
        }
        void send({ ...scoped, kind: 'PAGE_OBSERVED', state: current });
        if (
          current === 'READY_TO_VOTE' &&
          nextAnchor &&
          findFinalVoteButton(o.doc, o.url()) === nextAnchor
        ) {
          detach = attachTrustedVoteIntent(nextAnchor, () => {
            if (attempted || stopped || !assertTargetPage(o.doc, o.url()).ok) {
              return;
            }
            attempted = true;
            hadSuccess = findVisibleSuccessModal(o.doc) !== null;
            void send({ ...scoped, kind: 'TRUSTED_VOTE_INTENT' });
            resultTimer = setTimeout(() => {
              unknownReady = true;
              void inspect();
            }, 3000);
            void inspect();
          });
        }
      }
      if (
        attempted &&
        !settled &&
        unknownReady &&
        canConfirmFallback(
          o.doc,
          attempted,
          o.automaticSuccessVerified ? result : 'unknown',
        )
      ) {
        void send({
          ...scoped,
          kind: 'VOTE_RESULT_OBSERVED',
          result: 'unknown',
        });
        if (!fallback) {
          fallback = o.doc.createElement('div');
          fallback.dataset.voteAssistFallback = '';
          fallback.style.cssText =
            'display:block;padding:12px;margin:12px 0;background:#fff8e6;color:#3d2b00;border:2px solid #c77c00;border-radius:8px;font:15px system-ui';
          const button = o.doc.createElement('button');
          button.type = 'button';
          button.textContent = 'Trang đã báo bình chọn thành công';
          button.style.cssText =
            'margin-top:8px;padding:8px 14px;background:#176eb0;color:#fff;border:none;border-radius:6px;font:600 14px system-ui;cursor:pointer';
          const note = o.doc.createElement('p');
          note.style.margin = '0';
          note.textContent =
            'Chỉ ghi nhận cục bộ sau khi bạn thấy website báo thành công.';
          fallback.append(note, button);
          target.component.insertAdjacentElement('beforebegin', fallback);
          button.addEventListener('click', (event) => {
            if (
              !event.isTrusted ||
              stopped ||
              !assertTargetPage(o.doc, o.url()).ok ||
              !canConfirmFallback(
                o.doc,
                attempted,
                detectVoteResult(
                  o.doc,
                  { attempted, hadSuccess },
                  o.automaticSuccessVerified,
                ),
              )
            ) {
              return;
            }
            settled = true;
            void send({ ...scoped, kind: 'FALLBACK_SUCCESS_CONFIRMED' });
            dispose();
          });
        }
      } else {
        fallback?.remove();
        fallback = null;
      }
    } finally {
      observe();
    }
    return messages.then(() => {});
  }

  observe();
  return { inspect, dispose };
}
