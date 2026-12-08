import { expect, test } from 'vitest';
import { campaign } from '../../src/campaign/config';
import { StateRepository } from '../../src/storage/repository';
import {
  Coordinator,
  type BackgroundAdapters,
} from '../../src/background/coordinator';
import { memoryStorage } from '../helpers/memory-storage';
import { fixture } from '../helpers/dom';
import { startController } from '../../src/content/controller';
import { detectPageState } from '../../src/content/page-detector';
import { detectVoteResult } from '../../src/content/success-detector';
import type { Message } from '../../src/protocol/messages';

const url = campaign.projectUrl;

async function setup(end = '2030-01-01T00:00:00Z', failFirst = false) {
  const config = {
    ...campaign,
    productionContractVerified: true,
    votingIntervalMs: 86400000,
    campaignEndAt: end,
  };
  const repo = new StateRepository(memoryStorage().adapter, config);
  const notifications: { tabId: number; message: Message }[] = [];
  const alarms = new Map<string, number>();
  let opens = 0,
    ids = 0;
  const api: BackgroundAdapters = {
    alarms: {
      async set(name, when) {
        alarms.set(name, when);
      },
      async clear(name) {
        alarms.delete(name);
      },
    },
    tabs: {
      async openOrReuse() {
        opens++;
        if (failFirst && opens === 1) throw new Error('Browser error');
        return { id: 17, managed: false };
      },
    },
    async badge() {},
    id: () => 'cycle-' + ++ids,
    async notify(tabId, message) {
      notifications.push({ tabId, message });
    },
  };
  const coordinator = new Coordinator(repo, api, config);
  return { repo, coordinator, notifications, alarms, opens: () => opens };
}

const ui = { kind: 'ui' as const, url: 'chrome-extension://test/popup.html' };
const content = { kind: 'content' as const, url, tabId: 17, frameId: 0 };

test('DOM identity change during deferred acknowledgement removes guidance', async () => {
  const doc = fixture('ready');
  const sent: Message[] = [];
  let release: () => void = () => {};
  const pending = new Promise<void>((r) => {
    release = r;
  });
  const c = startController({
    doc,
    url: () => url,
    cycleId: 'abc',
    contractVerified: true,
    automaticSuccessVerified: true,
    send: async (m) => {
      sent.push(m);
      if (m.kind === 'PAGE_OBSERVED' && m.state === 'READY_TO_VOTE') {
        await pending;
      }
    },
  });
  const inspection = c.inspect();
  await new Promise((r) => setTimeout(r, 0));
  doc
    .querySelector('button.vote_article_button')!
    .setAttribute('data-submission-id', '999');
  release();
  await inspection;
  await new Promise((r) => setTimeout(r, 180));
  expect(doc.querySelector('[data-vote-assist-overlay]')).toBeNull();
  expect(sent).toContainEqual({
    kind: 'PAGE_OBSERVED',
    schemaVersion: 1,
    cycleId: 'abc',
    state: 'PAGE_UNKNOWN',
  });
  c.dispose();
});

test('automatic tab reuse notifies content after durable ownership', async () => {
  const h = await setup();
  await h.repo.update((s) => {
    s.enabled = true;
  });
  await h.coordinator.reconcileSchedule(1000);
  expect(h.notifications).toContainEqual({
    tabId: 17,
    message: { kind: 'INSPECT_NOW', schemaVersion: 1, cycleId: 'cycle-1' },
  });
  expect(await h.repo.load()).toMatchObject({
    cycleTabId: 17,
    activeCycleId: 'cycle-1',
  });
});

test('explicit open recovers an orphan from a browser error without repeated automatic opens', async () => {
  const h = await setup(undefined, true);
  await h.repo.update((s) => {
    s.enabled = true;
  });
  await h.coordinator.reconcileSchedule(1000);
  await h.coordinator.reconcileSchedule(1001);
  expect(h.opens()).toBe(1);
  await h.coordinator.handleMessage(
    { kind: 'OPEN_PAGE', schemaVersion: 1 },
    ui,
    1002,
  );
  expect(
    await h.coordinator.handleMessage(
      { kind: 'CONTENT_READY', schemaVersion: 1 },
      content,
      1003,
    ),
  ).toMatchObject({ cycleId: 'cycle-2' });
  expect(await h.repo.load()).toMatchObject({
    cycleTabId: 17,
    trustedIntentAt: null,
    unknownResult: false,
  });
});

test('explicit open can recover an owner whose old tab was closed', async () => {
  const h = await setup();
  await h.repo.update((s) => {
    s.enabled = true;
    s.activeCycleId = 'old';
    s.cycleTabId = 88;
    s.trustedIntentAt = 100;
    s.unknownResult = true;
  });
  await h.coordinator.handleMessage(
    { kind: 'OPEN_PAGE', schemaVersion: 1 },
    ui,
    1000,
  );
  expect(
    await h.coordinator.handleMessage(
      { kind: 'CONTENT_READY', schemaVersion: 1 },
      content,
      1001,
    ),
  ).toMatchObject({ cycleId: 'cycle-1' });
  expect(await h.repo.load()).toMatchObject({
    cycleTabId: 17,
    trustedIntentAt: null,
    unknownResult: false,
  });
});

test('cooldown visit cannot consume scheduled future reminder', async () => {
  const h = await setup();
  await h.repo.update((s) => {
    s.enabled = true;
    s.lastConfirmedVoteAt = 1;
    s.nextEligibleAt = 5000;
  });
  await h.coordinator.reconcileSchedule(1000);
  expect(
    await h.coordinator.handleMessage(
      { kind: 'CONTENT_READY', schemaVersion: 1 },
      content,
      1001,
    ),
  ).toMatchObject({ cycleId: null });
  await h.coordinator.handleMessage(
    {
      kind: 'PAGE_OBSERVED',
      schemaVersion: 1,
      cycleId: 'cycle-1',
      state: 'NOT_YET_ELIGIBLE',
    },
    content,
    1002,
  );
  expect([...h.alarms.values()]).toContain(5000);
  await h.coordinator.reconcileSchedule(5001);
  expect(h.opens()).toBe(1);
});

test('active guidance has deadline alarm and receives cleanup when closed', async () => {
  const h = await setup('1970-01-01T00:00:05.000Z');
  await h.repo.update((s) => {
    s.enabled = true;
  });
  await h.coordinator.reconcileSchedule(1000);
  await h.coordinator.reconcileSchedule(1001);
  expect([...h.alarms.values()]).toContain(5000);
  await h.coordinator.reconcileSchedule(5000);
  expect(await h.repo.load()).toMatchObject({
    lastKnownPageState: 'CLOSED',
    activeCycleId: null,
    cycleTabId: null,
  });
  expect(h.notifications).toContainEqual({
    tabId: 17,
    message: { kind: 'CLEAR_GUIDANCE', schemaVersion: 1, cycleId: 'cycle-1' },
  });
  expect(h.alarms.size).toBe(0);
});

test('explicit rejection contradicting a ready phase fails closed', () => {
  const doc = fixture('ready');
  doc.body.insertAdjacentHTML(
    'beforeend',
    '<div class="mfp-wrap"><div class="white-popup"><div class="content-popup">Bình chọn không thành công</div></div></div>',
  );
  expect(detectPageState(doc).state).toBe('PAGE_UNKNOWN');
});

test('existing success page never claims a local confirmation without intent', async () => {
  const doc = fixture('success');
  const c = startController({
    doc,
    url: () => url,
    cycleId: 'abc',
    contractVerified: true,
    automaticSuccessVerified: false,
    send: async () => null,
  });
  await c.inspect();
  expect(
    doc.querySelector('[data-vote-assist-overlay]')?.textContent ?? '',
  ).not.toContain('Đã ghi nhận thành công');
  c.dispose();
});

test('hidden success status is insufficient for automatic success', () => {
  const doc = fixture('success');
  (doc.querySelector('#modal-vote-success') as HTMLElement).hidden = true;
  expect(detectVoteResult(doc, { attempted: true, hadSuccess: false })).toBe(
    'unknown',
  );
});
