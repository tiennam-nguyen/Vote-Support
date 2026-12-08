import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { detectTurnstile } from '../../src/content/turnstile-detector';
import { showGuidance } from '../../src/content/overlay';

test('visible modal Turnstile container only; iframe internals inaccessible', () => {
  const d = fixture('captcha-visible');
  const iframe = d.querySelector('iframe')!;
  Object.defineProperty(iframe, 'contentDocument', {
    get() {
      throw new Error('Forbidden iframe access');
    },
  });
  Object.defineProperty(iframe, 'contentWindow', {
    get() {
      throw new Error('Forbidden iframe access');
    },
  });
  const result = detectTurnstile(d);
  expect(result.present).toBe(true);
  expect(result.visible).toBe(true);
  expect(result.anchor?.id).toBe('cf-turnstile-token');
  expect(Object.keys(result).sort()).toEqual(['anchor', 'present', 'visible']);
});

test('hidden container or wrong-project modal does not require captcha', () => {
  expect(detectTurnstile(fixture('captcha-hidden')).visible).toBe(false);
  const d = fixture('captcha-visible');
  (d.querySelector('#modal-vote') as HTMLElement).hidden = true;
  expect(detectTurnstile(d).visible).toBe(false);
  expect(detectTurnstile(fixture('modal-wrong-project')).visible).toBe(false);
});

test('guidance is removable, avoids covering controls, and formats modal footer cleanly', () => {
  const d = fixture('modal-ready');
  const anchor = d.querySelector<HTMLButtonElement>('#btn-confirm-vote')!;
  const original = anchor.style.outline;
  const guidance = showGuidance('READY_TO_VOTE', anchor);
  expect(anchor.style.outline).not.toBe(original);
  const overlay = d.querySelector<HTMLElement>('[data-vote-assist-overlay]')!;
  expect(overlay.textContent).toContain('XÁC NHẬN BÌNH CHỌN');
  expect(overlay.style.pointerEvents).toBe('none');
  expect(overlay.nextElementSibling?.classList.contains('svthm-modal-footer')).toBe(
    true,
  );
  guidance.remove();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  expect(anchor.style.outline).toBe(original);
});
