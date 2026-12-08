import { campaign } from '../campaign/config';
export type TargetCheck = { ok: true; component: HTMLElement } | { ok: false };
export function assertTargetPage(doc: Document, location: string): TargetCheck {
  if (location !== campaign.projectUrl) return { ok: false };
  const components = doc.querySelectorAll<HTMLElement>('[data-vote-component]');
  const component = components[0];
  if (
    components.length !== 1 ||
    !component ||
    component.dataset.contract !== 'fixture-v1' ||
    component.dataset.submissionId !== campaign.submissionId ||
    component.querySelectorAll('h2').length !== 1 ||
    component.querySelector('h2')?.textContent?.trim().normalize('NFC') !==
      campaign.projectName
  )
    return { ok: false };
  const buttons = component.querySelectorAll('button[data-action="vote"]');
  if (
    buttons.length !== 1 ||
    buttons[0]?.getAttribute('data-submission-id') !== campaign.submissionId
  )
    return { ok: false };
  return { ok: true, component };
}
