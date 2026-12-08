import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { campaign } from '../../src/campaign/config';
import { assertTargetPage } from '../../src/content/target-guard';
import { detectPageState } from '../../src/content/page-detector';
import { findTargetVoteButton } from '../../src/content/vote-detector';
import { startController } from '../../src/content/controller';
test('observed public production markup fails closed until characterized contract replaces fixture-v1', async () => {
  const doc = fixture('production-public');
  expect(assertTargetPage(doc, campaign.projectUrl).ok).toBe(false);
  expect(detectPageState(doc).state).toBe('PAGE_UNKNOWN');
  expect(findTargetVoteButton(doc)).toBeNull();
  const controller = startController({
    doc,
    url: () => campaign.projectUrl,
    cycleId: 'characterization',
    contractVerified: campaign.productionContractVerified,
    automaticSuccessVerified: campaign.automaticSuccessVerified,
    send: async () => null,
  });
  await controller.inspect();
  expect(doc.querySelector('[data-vote-assist-overlay]')).toBeNull();
  controller.dispose();
});
