import { campaign } from '../campaign/config';
import {
  assertTargetPage,
  findVisibleSuccessModal,
  hasVisibleAlertPopup,
} from './target-guard';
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
  if (hasVisibleAlertPopup(doc)) return 'rejected';
  if (
    automaticSuccessVerified &&
    !previous.hadSuccess &&
    findVisibleSuccessModal(doc) !== null &&
    detectPageState(doc).state === 'SUCCESS'
  ) {
    return 'success';
  }
  return 'unknown';
}

export function canConfirmFallback(
  doc: Document,
  attempted: boolean,
  result: VoteResultObservation,
): boolean {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok || !attempted || result !== 'unknown') return false;
  if (hasVisibleAlertPopup(doc)) return false;
  return ['READY_TO_VOTE', 'VERIFYING', 'SUCCESS'].includes(
    detectPageState(doc).state,
  );
}
