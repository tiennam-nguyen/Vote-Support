import { campaign } from '../campaign/config';
import { assertTargetPage, inspectVoteModal } from './target-guard';
import { isVisible } from './visibility';

export interface TurnstileObservation {
  present: boolean;
  visible: boolean;
  anchor: HTMLElement | null;
}

export function detectTurnstile(doc: Document): TurnstileObservation {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok) return { present: false, visible: false, anchor: null };

  const modal = inspectVoteModal(doc);
  if (modal.status === 'invalid') {
    return { present: false, visible: false, anchor: null };
  }
  if (modal.status === 'valid') {
    const tokenContainers = [
      ...modal.modal.querySelectorAll<HTMLElement>('#cf-turnstile-token'),
    ];
    const visibleToken = tokenContainers.find(isVisible) ?? null;
    if (visibleToken) {
      return { present: true, visible: true, anchor: visibleToken };
    }
    if (tokenContainers.length > 0) {
      return { present: true, visible: false, anchor: null };
    }
  }

  const pageContainers = [
    ...doc.querySelectorAll<HTMLElement>('#cf-turnstile-container'),
  ];
  const visiblePage = pageContainers.find(isVisible) ?? null;
  return {
    present: pageContainers.length > 0,
    visible: visiblePage !== null,
    anchor: visiblePage,
  };
}
