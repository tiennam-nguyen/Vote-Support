import { campaign } from '../campaign/config';
import {
  assertTargetPage,
  findVisibleOverviewVoteButtons,
  inspectVoteModal,
} from './target-guard';
import { detectPageState } from './page-detector';

export function findTargetVoteButton(
  doc: Document,
  location = campaign.projectUrl,
): HTMLButtonElement | null {
  const target = assertTargetPage(doc, location);
  if (!target.ok || detectPageState(doc, location).state !== 'READY_TO_VOTE') {
    return null;
  }
  const modal = inspectVoteModal(doc);
  if (modal.status === 'valid') return modal.confirmButton;
  if (modal.status === 'invalid') return null;
  const visibleButtons = findVisibleOverviewVoteButtons(target.component);
  return visibleButtons.length === 1 ? (visibleButtons[0] ?? null) : null;
}

export function findFinalVoteButton(
  doc: Document,
  location = campaign.projectUrl,
): HTMLButtonElement | null {
  const target = assertTargetPage(doc, location);
  if (!target.ok || detectPageState(doc, location).state !== 'READY_TO_VOTE') {
    return null;
  }
  const modal = inspectVoteModal(doc);
  return modal.status === 'valid' ? modal.confirmButton : null;
}
