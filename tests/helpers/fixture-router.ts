import { readFile } from 'node:fs/promises';
import type { BrowserContext } from '@playwright/test';
export const TARGET_URL =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
export async function routeFixtures(context: BrowserContext, name: string) {
  const html = await readFile(
    new URL('../fixtures/' + name + '.html', import.meta.url),
    'utf8',
  );
  await context.route('**/*', async (route) => {
    if (
      route.request().url() === TARGET_URL &&
      route.request().method() === 'GET' &&
      route.request().isNavigationRequest()
    ) {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body:
          '<!doctype html><html lang="vi"><head><meta charset="utf-8"></head><body>' +
          html +
          '</body></html>',
      });
    } else if (route.request().url().startsWith('chrome-extension://'))
      await route.continue();
    else await route.abort('blockedbyclient');
  });
}
