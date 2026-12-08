import type { StateRepository } from '../storage/repository';
import { appendDiagnostic } from '../storage/diagnostics';
import { beginDueCycle } from './cycle-manager';
import { ALARM_NAME, scheduleDecision } from './scheduler';
import { setBadgeForState } from './badge';
export interface BackgroundAdapters {
  alarms: {
    set(name: string, when: number): Promise<void>;
    clear(name: string): Promise<unknown>;
  };
  tabs: { openOrReuse(): Promise<{ id: number; managed: boolean }> };
  badge(text: string): Promise<unknown>;
  id(): string;
}
export class Coordinator {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(
    readonly repo: StateRepository,
    private readonly api: BackgroundAdapters,
  ) {}
  serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => {});
    return next;
  }
  reconcileSchedule(now = Date.now()): Promise<void> {
    return this.serialize(() => this.reconcile(now));
  }
  private async reconcile(now: number): Promise<void> {
    const decision = scheduleDecision(await this.repo.load(), now);
    await this.api.alarms.clear(ALARM_NAME);
    if (decision.kind === 'closed')
      await this.repo.update((s) => {
        s.lastKnownPageState = 'CLOSED';
        s.activeCycleId = null;
        s.trustedIntentAt = null;
      });
    if (decision.kind === 'alarm')
      await this.api.alarms.set(ALARM_NAME, decision.when);
    if (decision.kind === 'due') {
      if (await beginDueCycle(this.repo, now, this.api.id())) {
        try {
          const tab = await this.api.tabs.openOrReuse();
          await this.repo.update((s) => {
            s.cycleTabId = tab.id;
            s.managedTab = tab.managed;
            s.lastOpenedAt = now;
            s.diagnostics = appendDiagnostic(s.diagnostics, {
              timestamp: now,
              event: 'page_opened',
              cycleId: s.activeCycleId!,
            });
          });
        } catch {
          await this.repo.update((s) => {
            s.lastKnownPageState = 'PAGE_UNKNOWN';
            s.diagnostics = appendDiagnostic(s.diagnostics, {
              timestamp: now,
              event: 'operation_failed',
              errorCode: 'BROWSER_ERROR',
            });
          });
        }
      }
    }
    await setBadgeForState(await this.repo.load(), this.api.badge);
  }
}
