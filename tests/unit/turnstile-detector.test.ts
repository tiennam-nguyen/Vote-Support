import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { detectTurnstile } from '../../src/content/turnstile-detector';
import { showGuidance } from '../../src/content/overlay';
test('visible top-level challenge only; iframe internals inaccessible', () => {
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
  expect(Object.keys(result).sort()).toEqual(['anchor', 'present', 'visible']);
});
test('hidden ancestor/container does not require captcha', () => {
  expect(detectTurnstile(fixture('captcha-hidden')).visible).toBe(false);
  const d = fixture('captcha-visible');
  d.querySelector('main')!.hidden = true;
  expect(detectTurnstile(d).visible).toBe(false);
});
test('guidance is removable and does not intercept anchor', () => {
  const d = fixture('ready');
  const anchor = d.querySelector('button')!;
  const original = anchor.style.outline;
  const guidance = showGuidance('READY_TO_VOTE', anchor);
  expect(anchor.style.outline).not.toBe(original);
  expect(d.querySelector('[data-vote-assist-overlay]')?.textContent).toContain(
    'Sẵn sàng',
  );
  expect(
    (d.querySelector('[data-vote-assist-overlay]') as HTMLElement).style
      .pointerEvents,
  ).toBe('none');
  guidance.remove();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  expect(anchor.style.outline).toBe(original);
});
