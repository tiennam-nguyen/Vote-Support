import {
  test as base,
  chromium,
  type BrowserContext,
  type Worker,
} from '@playwright/test';
import { resolve } from 'node:path';
import {
  createFixtureRouter,
  type FixtureRouter,
} from './fixture-router';

export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
  worker: Worker;
  router: FixtureRouter;
}>({
  context: async ({ browserName }, use) => {
    if (browserName !== 'chromium') {
      throw new Error('Extension fixtures require Chromium');
    }
    const extension = resolve('.output/chrome-mv3');
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: [
        '--disable-extensions-except=' + extension,
        '--load-extension=' + extension,
        '--host-resolver-rules=MAP * ~NOTFOUND',
        '--no-proxy-server',
      ],
    });
    await use(context);
    await context.close();
  },
  router: async ({ context }, use) => {
    const router = await createFixtureRouter(context, 'ready');
    await use(router);
    await router.dispose();
  },
  worker: async ({ context, router }, use) => {
    void router;
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent('serviceworker'));
    await use(worker);
  },
  extensionId: async ({ worker }, use) => {
    await use(new URL(worker.url()).host);
  },
});

export { expect } from '@playwright/test';
