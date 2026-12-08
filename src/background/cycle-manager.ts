import type { StateRepository } from '../storage/repository';
import { scheduleDecision } from './scheduler';
export async function beginDueCycle(
  repo: StateRepository,
  now: number,
  id: string,
): Promise<boolean> {
  let claimed = false;
  await repo.update((s) => {
    if (scheduleDecision(s, now).kind !== 'due') return;
    s.activeCycleId = id;
    s.cycleTabId = null;
    s.managedTab = false;
    s.trustedIntentAt = null;
    s.unknownResult = false;
    s.lastKnownPageState = 'PAGE_LOADING';
    claimed = true;
  });
  return claimed;
}
