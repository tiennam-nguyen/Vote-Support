import { campaign } from '../campaign/config';
import type { CampaignConfig } from '../campaign/types';
import type { StateRepository } from '../storage/repository';
import { appendDiagnostic } from '../storage/diagnostics';
import { computeNextEligibleAt, isCampaignClosed } from '../domain/timing';
import { transition } from '../domain/state-machine';
import {
  validateMessage,
  type Sender,
  type ContentSession,
} from '../protocol/messages';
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
    private readonly config: CampaignConfig = campaign,
  ) {}
  serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => {});
    return next;
  }
  reconcileSchedule(now = Date.now()): Promise<void> {
    return this.serialize(() => this.reconcile(now));
  }
  handleMessage(
    raw: unknown,
    sender: Sender,
    now = Date.now(),
  ): Promise<unknown> {
    return this.serialize(async () => {
      const message = validateMessage(raw);
      if (
        !message ||
        sender.kind !== 'content' ||
        sender.url !== this.config.projectUrl ||
        sender.frameId !== 0 ||
        sender.tabId === undefined
      )
        return null;
      let state = await this.repo.load();
      if (message.kind === 'CONTENT_READY') {
        if (
          state.enabled &&
          this.config.productionContractVerified &&
          !state.activeCycleId &&
          state.lastKnownPageState !== 'CLOSED' &&
          !isCampaignClosed(now, state.campaignEndAt)
        ) {
          state = await this.repo.update((s) => {
            s.activeCycleId = this.api.id();
            s.cycleTabId = sender.tabId!;
            s.managedTab = false;
            s.lastKnownPageState = 'PAGE_LOADING';
          });
        }
        return {
          kind: 'SESSION',
          cycleId:
            state.cycleTabId === sender.tabId ? state.activeCycleId : null,
          enabled: state.enabled,
          contractVerified: this.config.productionContractVerified,
          automaticSuccessVerified: this.config.automaticSuccessVerified,
        } satisfies ContentSession;
      }
      if (
        !state.enabled ||
        !this.config.productionContractVerified ||
        !('cycleId' in message) ||
        message.cycleId !== state.activeCycleId ||
        sender.tabId !== state.cycleTabId ||
        state.lastKnownPageState === 'CLOSED' ||
        isCampaignClosed(now, state.campaignEndAt)
      )
        return null;
      let confirmed = false;
      await this.repo.update((s) => {
        if (message.kind === 'PAGE_OBSERVED') {
          const reported = message.state;
          if (reported === 'SUCCESS') return; // A page observation alone never establishes a vote result.
          if (
            s.trustedIntentAt !== null &&
            [
              'PAGE_UNKNOWN',
              'NOT_YET_ELIGIBLE',
              'LOGIN_REQUIRED',
              'CLOSED',
            ].includes(reported)
          ) {
            s.trustedIntentAt = null;
            s.unknownResult = false;
          }
          if (s.trustedIntentAt === null || reported === 'VERIFYING')
            s.lastKnownPageState = reported;
          if (reported === 'CLOSED') s.activeCycleId = null;
          s.diagnostics = appendDiagnostic(s.diagnostics, {
            timestamp: now,
            event: 'page_observed',
            cycleId: message.cycleId,
            pageState: reported,
          });
        }
        if (
          message.kind === 'TRUSTED_VOTE_INTENT' &&
          s.lastKnownPageState === 'READY_TO_VOTE' &&
          s.trustedIntentAt === null
        ) {
          s.lastKnownPageState = transition(
            transition('READY_TO_VOTE', 'GUIDE'),
            'INTENT',
          ) as 'VERIFYING';
          s.trustedIntentAt = now;
          s.unknownResult = false;
          s.diagnostics = appendDiagnostic(s.diagnostics, {
            timestamp: now,
            event: 'trusted_vote_click',
            cycleId: message.cycleId,
          });
        }
        if (
          message.kind === 'VOTE_RESULT_OBSERVED' &&
          s.trustedIntentAt !== null &&
          s.lastKnownPageState === 'VERIFYING'
        ) {
          if (message.result === 'rejected') {
            s.trustedIntentAt = null;
            s.unknownResult = false;
            s.lastKnownPageState = 'PAGE_UNKNOWN';
          } else if (message.result === 'unknown') {
            s.unknownResult = true;
          } else if (this.config.automaticSuccessVerified) confirmed = true;
        }
        if (
          message.kind === 'FALLBACK_SUCCESS_CONFIRMED' &&
          s.trustedIntentAt !== null &&
          s.unknownResult &&
          s.lastKnownPageState === 'VERIFYING'
        )
          confirmed = true;
        if (confirmed) {
          s.lastConfirmedVoteAt = Math.max(now, s.trustedIntentAt!);
          s.nextEligibleAt = computeNextEligibleAt(
            s.lastConfirmedVoteAt,
            s.votingIntervalMs,
            s.safetyMarginMinutes,
          );
          s.lastKnownPageState = 'SUCCESS';
          s.activeCycleId = null;
          s.cycleTabId = null;
          s.trustedIntentAt = null;
          s.unknownResult = false;
          s.diagnostics = appendDiagnostic(s.diagnostics, {
            timestamp: now,
            event: 'vote_success',
            cycleId: message.cycleId,
          });
        }
      });
      await this.reconcile(now);
      return { ok: true };
    });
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
    if (
      decision.kind === 'due' &&
      (await beginDueCycle(this.repo, now, this.api.id()))
    ) {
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
    await setBadgeForState(await this.repo.load(), this.api.badge);
  }
}
