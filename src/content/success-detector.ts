import { isVisible } from './visibility';
import { campaign } from '../campaign/config';
import { assertTargetPage } from './target-guard';
import { detectPageState } from './page-detector';
export type VoteResultObservation = 'success' | 'rejected' | 'unknown';
export interface PreviousObservation {
  attempted: boolean;
  hadSuccess: boolean;
}
export function detectVoteResult(
  doc: Document,
  previous: PreviousObservation,
  automaticSuccessVerified = true,
): VoteResultObservation {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok || !previous.attempted) return 'unknown';
  const results = target.component.querySelectorAll('[data-result]');
  if (results.length !== 1) return 'unknown';
  const marker = results[0];
  if (marker?.getAttribute('data-result') === 'rejected') return 'rejected';
  if (
    automaticSuccessVerified &&
    !previous.hadSuccess &&
    marker instanceof HTMLElement &&
    isVisible(marker) &&
    marker?.getAttribute('data-result') === 'success' &&
    marker.getAttribute('role') === 'status' &&
    marker.textContent?.trim() === 'Bình chọn thành công' &&
    detectPageState(doc).state === 'SUCCESS'
  )
    return 'success';
  return 'unknown';
}
export function canConfirmFallback(
  doc: Document,
  attempted: boolean,
  result: VoteResultObservation,
): boolean {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok || !attempted || result !== 'unknown') return false;
  return (
    ['READY_TO_VOTE', 'VERIFYING', 'SUCCESS'].includes(
      detectPageState(doc).state,
    ) && !target.component.querySelector('[data-result="rejected"]')
  );
}
