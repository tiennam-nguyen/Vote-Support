import { assertTargetPage } from './target-guard';
import { isVisible } from './visibility';
import { campaign } from '../campaign/config';
export interface TurnstileObservation {
  present: boolean;
  visible: boolean;
  anchor: HTMLElement | null;
}
export function detectTurnstile(doc: Document): TurnstileObservation {
  const target = assertTargetPage(doc, campaign.projectUrl);
  if (!target.ok) return { present: false, visible: false, anchor: null };
  const containers = [
    ...target.component.querySelectorAll<HTMLElement>(
      '[data-challenge="turnstile"]',
    ),
  ];
  const anchor = containers.find(isVisible) ?? null;
  return { present: containers.length > 0, visible: anchor !== null, anchor };
}
