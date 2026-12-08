import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { startController } from '../../src/content/controller';
import type { Message } from '../../src/protocol/messages';

const url =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';

test('unverified production contract never creates guidance', async () => {
  const d = fixture('ready');
  const sent: unknown[] = [];
  const c = startController({
    doc: d,
    url: () => url,
    cycleId: 'abc',
    contractVerified: false,
    automaticSuccessVerified: false,
    send: async (m) => {
      sent.push(m);
    },
  });
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  c.dispose();
});

test('changed target cleans existing guidance', async () => {
  const d = fixture('ready');
  const sent: unknown[] = [];
  const c = startController({
    doc: d,
    url: () => url,
    cycleId: 'abc',
    contractVerified: true,
    automaticSuccessVerified: true,
    send: async (m) => {
      sent.push(m);
    },
  });
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).not.toBeNull();
  d.querySelector('button.vote_article_button')!.setAttribute(
    'data-submission-id',
    '9999',
  );
  await c.inspect();
  expect(d.querySelector('[data-vote-assist-overlay]')).toBeNull();
  expect(sent).toContainEqual({
    kind: 'PAGE_OBSERVED',
    schemaVersion: 1,
    cycleId: 'abc',
    state: 'PAGE_UNKNOWN',
  });
  c.dispose();
});

test('two-step guidance transitions cleanly across Stage 1 -> Turnstile -> Modal Confirm', async () => {
  const d = fixture('ready');
  const sent: Message[] = [];
  const c = startController({
    doc: d,
    url: () => url,
    cycleId: 'abc',
    contractVerified: true,
    automaticSuccessVerified: true,
    send: async (m) => {
      sent.push(m);
    },
  });

  await c.inspect();
  expect(
    d.querySelector('[data-vote-assist-overlay]')?.textContent,
  ).toContain('BÌNH CHỌN');

  const captchaModal = fixture('captcha-visible').querySelector('#modal-vote')!;
  d.body.append(d.importNode(captchaModal, true));
  await c.inspect();
  expect(
    d.querySelector('[data-vote-assist-overlay]')?.textContent,
  ).toContain('Xác minh tại đây');
  expect(
    d.querySelector<HTMLElement>('#cf-turnstile-token')?.style.outline,
  ).not.toBe('');

  const confirm = d.querySelector<HTMLButtonElement>('#btn-confirm-vote')!;
  confirm.disabled = false;
  confirm.style.opacity = '';
  await c.inspect();
  expect(
    d.querySelector('[data-vote-assist-overlay]')?.textContent,
  ).toContain('XÁC NHẬN BÌNH CHỌN');
  expect(confirm.style.outline).not.toBe('');

  expect(sent.map((m) => (m.kind === 'PAGE_OBSERVED' ? m.state : m.kind))).toEqual([
    'READY_TO_VOTE',
    'CAPTCHA_REQUIRED',
    'READY_TO_VOTE',
  ]);
  c.dispose();
});
