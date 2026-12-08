import { findFinalVoteButton } from './vote-detector';

export function classifyVoteIntent(
  event: Pick<Event, 'isTrusted'>,
): 'VERIFYING' | null {
  return event.isTrusted ? 'VERIFYING' : null;
}

export function attachTrustedVoteIntent(
  button: HTMLElement,
  callback: () => void,
): () => void {
  const doc = button.ownerDocument;
  if (findFinalVoteButton(doc) !== button) return () => {};
  const listener = (event: Event) => {
    if (
      event.target instanceof Element &&
      button.contains(event.target) &&
      classifyVoteIntent(event) === 'VERIFYING' &&
      findFinalVoteButton(doc) === button
    ) {
      callback();
    }
  };
  button.addEventListener('click', listener, { capture: true });
  return () => button.removeEventListener('click', listener, { capture: true });
}
