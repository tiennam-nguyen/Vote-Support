import { campaign } from '../campaign/config';
import { isVisible } from './visibility';

export type TargetCheck = { ok: true; component: HTMLElement } | { ok: false };

export type VoteModalInspection =
  | { status: 'absent' }
  | { status: 'invalid' }
  | { status: 'valid'; modal: HTMLElement; confirmButton: HTMLButtonElement };

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().normalize('NFC');
}

export function assertTargetPage(doc: Document, location: string): TargetCheck {
  if (location !== campaign.projectUrl) return { ok: false };
  const overviews = doc.querySelectorAll<HTMLElement>(
    'section.svthm-detail-top30-overview',
  );
  const component = overviews[0];
  if (overviews.length !== 1 || !component) return { ok: false };

  const infos = component.querySelectorAll<HTMLElement>(
    '.svthm-detail-top30-info',
  );
  const info = infos[0];
  if (infos.length !== 1 || !info) return { ok: false };

  const headings = info.querySelectorAll('h1');
  if (
    headings.length !== 1 ||
    normalizeText(headings[0]?.textContent) !== campaign.projectName
  ) {
    return { ok: false };
  }

  const buttons = component.querySelectorAll<HTMLButtonElement>(
    'button.vote_article_button',
  );
  if (buttons.length === 0) return { ok: false };
  for (const button of buttons) {
    if (button.getAttribute('data-submission-id') !== campaign.submissionId) {
      return { ok: false };
    }
  }

  const voteArticles = component.querySelectorAll('[data-vote-article]');
  for (const el of voteArticles) {
    const attr = el.getAttribute('data-vote-article') ?? '';
    if (!attr.startsWith(campaign.submissionId + '-')) return { ok: false };
  }

  const weekArticles = component.querySelectorAll('[data-vote-article-week]');
  for (const el of weekArticles) {
    if (el.getAttribute('data-vote-article-week') !== campaign.submissionId) {
      return { ok: false };
    }
  }

  const eventArticles = component.querySelectorAll('[data-vote-article-name]');
  for (const el of eventArticles) {
    if (el.getAttribute('data-vote-article-name') !== 'sinhvienthehemoi') {
      return { ok: false };
    }
  }

  return { ok: true, component };
}

export function findVisibleOverviewVoteButtons(
  component: HTMLElement,
): HTMLButtonElement[] {
  return [
    ...component.querySelectorAll<HTMLButtonElement>(
      `button.vote_article_button[data-submission-id="${campaign.submissionId}"]`,
    ),
  ].filter(isVisible);
}

export function inspectVoteModal(doc: Document): VoteModalInspection {
  const modals = doc.querySelectorAll<HTMLElement>('#modal-vote');
  if (modals.length === 0) return { status: 'absent' };
  if (modals.length > 1) return { status: 'invalid' };
  const modal = modals[0]!;
  if (!isVisible(modal)) return { status: 'absent' };

  const names = modal.querySelectorAll('.svthm-modal-project-name');
  if (names.length !== 1) return { status: 'invalid' };
  const projectLabel = normalizeText(names[0]?.textContent);
  if (
    projectLabel !== campaign.projectName &&
    projectLabel !== 'Dự án: ' + campaign.projectName
  ) {
    return { status: 'invalid' };
  }

  const buttons = modal.querySelectorAll<HTMLButtonElement>(
    'button#btn-confirm-vote',
  );
  if (buttons.length !== 1 || !buttons[0]) return { status: 'invalid' };

  return { status: 'valid', modal, confirmButton: buttons[0] };
}

export function findVisibleSuccessModal(doc: Document): HTMLElement | null {
  const modals = doc.querySelectorAll<HTMLElement>('#modal-vote-success');
  if (modals.length !== 1) return null;
  const modal = modals[0]!;
  if (!isVisible(modal)) return null;
  const title = modal.querySelector('#modal-success-title');
  if (normalizeText(title?.textContent) !== 'Bình chọn thành công') {
    return null;
  }
  return modal;
}

export function hasVisibleAlertPopup(doc: Document): boolean {
  const alerts = doc.querySelectorAll<HTMLElement>(
    '.mfp-wrap .white-popup .content-popup',
  );
  return [...alerts].some(isVisible);
}
