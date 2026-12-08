import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { startController } from '../src/content/controller';
import { validateMessage, type ContentSession } from '../src/protocol/messages';
export default defineContentScript({
  matches: [
    'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
  ],
  main(ctx) {
    let controller: ReturnType<typeof startController> | undefined;
    const begin = async () => {
      controller?.dispose();
      const session = (await browser.runtime.sendMessage({
        kind: 'CONTENT_READY',
        schemaVersion: 1,
      })) as ContentSession | undefined;
      if (
        !session ||
        session.kind !== 'SESSION' ||
        !session.enabled ||
        !session.cycleId
      )
        return;
      controller = startController({
        doc: document,
        url: () => location.href,
        cycleId: session.cycleId,
        contractVerified: session.contractVerified,
        automaticSuccessVerified: session.automaticSuccessVerified,
        send: (message) => browser.runtime.sendMessage(message),
      });
      await controller.inspect();
    };
    browser.runtime.onMessage.addListener((raw) => {
      const message = validateMessage(raw);
      if (message?.kind === 'CLEAR_GUIDANCE') controller?.dispose();
      if (message?.kind === 'INSPECT_NOW' || message?.kind === 'SHOW_GUIDANCE')
        void begin().catch(() => controller?.dispose());
    });
    ctx.addEventListener(window, 'pagehide', () => controller?.dispose());
    ctx.addEventListener(window, 'popstate', () => {
      void controller?.inspect();
    });
    ctx.onInvalidated(() => controller?.dispose());
    void begin().catch(() => controller?.dispose());
  },
});
