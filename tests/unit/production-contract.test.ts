import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { campaign } from '../../src/campaign/config';
import { assertTargetPage } from '../../src/content/target-guard';
import { detectPageState } from '../../src/content/page-detector';
import {
  findFinalVoteButton,
  findTargetVoteButton,
} from '../../src/content/vote-detector';
import { startController } from '../../src/content/controller';
import type { PageState } from '../../src/domain/page-state';

test.each<[string, PageState]>([
  ['production-public', 'LOGIN_REQUIRED'],
  ['production-waiting', 'NOT_YET_ELIGIBLE'],
  ['production-eligible', 'READY_TO_VOTE'],
])(
  'observed %s markup maps to %s safely',
  async (name, expectedState) => {
    const doc = fixture(name);
    expect(assertTargetPage(doc, campaign.projectUrl).ok).toBe(true);
    expect(detectPageState(doc).state).toBe(expectedState);

    const button = findTargetVoteButton(doc);
    if (expectedState === 'READY_TO_VOTE') {
      expect(button).not.toBeNull();
      expect(button?.dataset.submissionId).toBe('1012');
      expect(button?.closest('.svthm-detail-cta--desktop')).not.toBeNull();
      // Other recommendation buttons (974, 840, 754) and hidden mobile button must never be selected.
      expect(findFinalVoteButton(doc)).toBeNull();
    } else {
      expect(button).toBeNull();
    }

    const sent: unknown[] = [];
    const controller = startController({
      doc,
      url: () => campaign.projectUrl,
      cycleId: 'characterization',
      contractVerified: campaign.productionContractVerified,
      automaticSuccessVerified: campaign.automaticSuccessVerified,
      send: async (m) => {
        sent.push(m);
      },
    });
    await controller.inspect();
    expect(doc.querySelector('[data-vote-assist-overlay]')).not.toBeNull();
    expect(sent).toContainEqual({
      kind: 'PAGE_OBSERVED',
      schemaVersion: 1,
      cycleId: 'characterization',
      state: expectedState,
    });
    controller.dispose();
  },
);
