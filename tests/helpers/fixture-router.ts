import { readFile } from 'node:fs/promises';
import type { BrowserContext } from '@playwright/test';

export const TARGET_URL =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
export const NON_TARGET_URL =
  'https://sinhvienthehemoi.com/cuoc-thi-online/other-project-999.html';

export interface ExternalRequestRecord {
  url: string;
  method: string;
  resourceType: string;
}

export interface FixtureRouter {
  setFixture(name: string): Promise<void>;
  setHtml(html: string): Promise<void>;
  dispose(): Promise<void>;
  readonly externalRequests: ExternalRequestRecord[];
}

async function readFixtureHtml(name: string): Promise<string> {
  return readFile(
    new URL('../fixtures/' + name + '.html', import.meta.url),
    'utf8',
  );
}

export async function createFixtureRouter(
  context: BrowserContext,
  initialFixture = 'ready',
): Promise<FixtureRouter> {
  let currentHtml = await readFixtureHtml(initialFixture);
  const externalRequests: ExternalRequestRecord[] = [];
  const browser = context.browser();
  if (!browser) throw new Error('Persistent context browser unavailable');
  const cdp = await browser.newBrowserCDPSession();

  cdp.on('Fetch.requestPaused', async (ev) => {
    try {
      const { requestId, request, resourceType } = ev;
      const url = request.url;
      if (
        url === TARGET_URL &&
        request.method === 'GET' &&
        resourceType === 'Document'
      ) {
        const body =
          '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Thủy Đình Rối Số</title></head><body>' +
          currentHtml +
          '</body></html>';
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'content-type', value: 'text/html; charset=utf-8' },
          ],
          body: Buffer.from(body, 'utf8').toString('base64'),
        });
      } else if (
        url === NON_TARGET_URL &&
        request.method === 'GET' &&
        resourceType === 'Document'
      ) {
        const body =
          '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Other</title></head><body><section class="svthm-detail-top30-overview"><div class="svthm-detail-top30-info"><h1>Other Project</h1><button class="vote_article_button" data-submission-id="999">BÌNH CHỌN</button></div></section></body></html>';
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'content-type', value: 'text/html; charset=utf-8' },
          ],
          body: Buffer.from(body, 'utf8').toString('base64'),
        });
      } else {
        if (!/\/favicon\.ico$/i.test(url)) {
          externalRequests.push({
            url,
            method: request.method,
            resourceType,
          });
        }
        await cdp.send('Fetch.failRequest', {
          requestId,
          errorReason: 'BlockedByClient',
        });
      }
    } catch {
      // Ignore races during browser/context teardown.
    }
  });

  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: 'http://*' }, { urlPattern: 'https://*' }],
  });

  return {
    async setFixture(name: string) {
      currentHtml = await readFixtureHtml(name);
    },
    async setHtml(html: string) {
      currentHtml = html;
    },
    async dispose() {
      await cdp.detach().catch(() => {});
    },
    externalRequests,
  };
}

export async function routeFixtures(context: BrowserContext, name: string) {
  return createFixtureRouter(context, name);
}
