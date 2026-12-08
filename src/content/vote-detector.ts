import { campaign } from '../campaign/config';
import { assertTargetPage } from './target-guard';
import { detectPageState } from './page-detector';
export function findTargetVoteButton(doc: Document): HTMLButtonElement | null {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok || detectPageState(doc).state !== 'READY_TO_VOTE') return null;
  return target.component.querySelector<HTMLButtonElement>(
    'button[data-action="vote"]',
  );
}
