import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { StateRepository } from '../src/storage/repository';
import { Coordinator } from '../src/background/coordinator';
import { openOrReuseTargetTab } from '../src/background/tab-manager';
import { ALARM_NAME } from '../src/background/scheduler';
export default defineBackground(() => {
  const repo = new StateRepository({
    async get() {
      return (await browser.storage.local.get('state')).state;
    },
    async set(state) {
      await browser.storage.local.set({ state });
    },
  });
  const coordinator = new Coordinator(repo, {
    alarms: {
      async set(name, when) {
        await browser.alarms.create(name, { when });
      },
      clear: (name) => browser.alarms.clear(name),
    },
    tabs: { openOrReuse: () => openOrReuseTargetTab(browser.tabs) },
    badge: (text) => browser.action.setBadgeText({ text }),
    id: () => crypto.randomUUID(),
    notify: (tabId, message) =>
      browser.tabs.sendMessage(tabId, message).catch(() => null),
  });
  const reconcile = () => {
    void coordinator.reconcileSchedule().catch(() => {});
  };
  browser.runtime.onInstalled.addListener(reconcile);
  browser.runtime.onStartup.addListener(reconcile);
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) reconcile();
  });
  browser.runtime.onMessage.addListener((raw, sender) => {
    if (sender.id !== browser.runtime.id) return Promise.resolve(null);
    const ui = [
      browser.runtime.getURL('/popup.html'),
      browser.runtime.getURL('/options.html'),
    ].includes(sender.url ?? '');
    return coordinator
      .handleMessage(raw, {
        kind: ui ? 'ui' : 'content',
        url: sender.url ?? '',
        tabId: sender.tab?.id,
        frameId: sender.frameId,
      })
      .catch(() => null);
  });
  reconcile();
});
