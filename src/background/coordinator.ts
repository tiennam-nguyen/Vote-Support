import { campaign } from '../campaign/config';
import type { CampaignConfig } from '../campaign/types';
import type { StateRepository } from '../storage/repository';
import { appendDiagnostic, serializeDiagnostics } from '../storage/diagnostics';
import { computeNextEligibleAt, isCampaignClosed } from '../domain/timing';
import { transition } from '../domain/state-machine';
import {
  validateMessage,
  type Sender,
  type ContentSession,
  type Message,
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
  notify?(tabId: number, message: Message): Promise<unknown>;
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
      if (message && sender.kind === 'ui') return this.handleUi(message, now);
      if (
        !message ||
        sender.kind !== 'content' ||
        sender.url !== this.config.projectUrl ||
        sender.frameId !== 0 ||
        sender.tabId === undefined
      )
        return null;
      let state = await this.repo.load();
      if (isCampaignClosed(now, state.campaignEndAt)) {
        await this.reconcile(now);
        state = await this.repo.load();
      }
      if (message.kind === 'CONTENT_READY') {
        if (
          state.enabled &&
          this.config.productionContractVerified &&
          !state.activeCycleId &&
          (state.nextEligibleAt === null || now >= state.nextEligibleAt) &&
          state.lastKnownPageState !== 'CLOSED' &&
          !isCampaignClosed(now, state.campaignEndAt)
        ) {
          state = await this.repo.update((s) => {
            s.activeCycleId = this.api.id();
            s.cycleTabId = sender.tabId!;
            s.managedTab = false;
            s.lastKnownPageState = 'PAGE_LOADING';
            s.trustedIntentAt = null;
            s.unknownResult = false;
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
  private async notify(tabId: number, message: Message): Promise<void> {
    try {
      await this.api.notify?.(tabId, message);
    } catch {
      /* Closed/unloaded receivers are handled by a later handshake or explicit open. */
    }
  }
  private async handleUi(message: Message, now: number): Promise<unknown> {
    const before = await this.repo.load();
    if (message.kind === 'GET_SUMMARY')
      return {
        enabled: before.enabled,
        autoOpenEnabled: before.autoOpenEnabled,
        pageState: before.lastKnownPageState,
        nextEligibleAt: before.nextEligibleAt,
        timingVerified:
          before.votingIntervalMs !== null && before.campaignEndAt !== null,
        productionVerified: this.config.productionContractVerified,
        diagnosticCount: before.diagnostics.length,
      };
    if (message.kind === 'EXPORT_DIAGNOSTICS')
      return { json: serializeDiagnostics(before.diagnostics) };
    if (message.kind === 'CLEAR_DIAGNOSTICS') {
      await this.repo.update((s) => {
        s.diagnostics = [];
      });
      return { ok: true };
    }
    if (message.kind === 'SET_ENABLED' || message.kind === 'SET_AUTO_OPEN') {
      await this.repo.update((s) => {
        if (message.kind === 'SET_ENABLED') {
          s.enabled = message.value;
          if (!message.value) {
            s.activeCycleId = null;
            s.cycleTabId = null;
            s.trustedIntentAt = null;
            s.unknownResult = false;
          }
        } else s.autoOpenEnabled = message.value;
      });
      if (
        message.kind === 'SET_ENABLED' &&
        !message.value &&
        before.cycleTabId !== null &&
        before.activeCycleId
      )
        await this.notify(before.cycleTabId, {
          kind: 'CLEAR_GUIDANCE',
          schemaVersion: 1,
          cycleId: before.activeCycleId,
        });
      await this.reconcile(now);
      return { ok: true };
    }
    if (message.kind === 'OPEN_PAGE') {
      const tab = await this.api.tabs.openOrReuse();
      let s = await this.repo.load();
      const canInspect =
        s.enabled &&
        this.config.productionContractVerified &&
        s.lastKnownPageState !== 'CLOSED' &&
        !isCampaignClosed(now, s.campaignEndAt) &&
        (s.nextEligibleAt === null || now >= s.nextEligibleAt);
      if (
        canInspect &&
        (!s.activeCycleId ||
          s.cycleTabId !== tab.id ||
          s.lastKnownPageState === 'PAGE_UNKNOWN')
      ) {
        if (s.activeCycleId && s.cycleTabId !== null)
          await this.notify(s.cycleTabId, {
            kind: 'CLEAR_GUIDANCE',
            schemaVersion: 1,
            cycleId: s.activeCycleId,
          });
        s = await this.repo.update((state) => {
          state.activeCycleId = this.api.id();
          state.cycleTabId = tab.id;
          state.managedTab = tab.managed;
          state.lastKnownPageState = 'PAGE_LOADING';
          state.trustedIntentAt = null;
          state.unknownResult = false;
          state.lastOpenedAt = now;
        });
      }
      if (
        canInspect &&
        s.activeCycleId &&
        s.cycleTabId === tab.id &&
        s.lastKnownPageState !== 'VERIFYING'
      )
        await this.notify(tab.id, {
          kind: 'INSPECT_NOW',
          schemaVersion: 1,
          cycleId: s.activeCycleId,
        });
      await this.reconcile(now);
      return { ok: true };
    }
    return null;
  }
  private async reconcile(now: number): Promise<void> {
    const before = await this.repo.load();
    const decision = scheduleDecision(before, now);
    await this.api.alarms.clear(ALARM_NAME);
    if (decision.kind === 'closed') {
      await this.repo.update((s) => {
        s.lastKnownPageState = 'CLOSED';
        s.activeCycleId = null;
        s.cycleTabId = null;
        s.trustedIntentAt = null;
        s.unknownResult = false;
      });
      if (before.activeCycleId && before.cycleTabId !== null)
        await this.notify(before.cycleTabId, {
          kind: 'CLEAR_GUIDANCE',
          schemaVersion: 1,
          cycleId: before.activeCycleId,
        });
    }
    if (decision.kind === 'alarm')
      await this.api.alarms.set(ALARM_NAME, decision.when);
    if (
      decision.kind === 'due' &&
      (await beginDueCycle(this.repo, now, this.api.id()))
    ) {
      try {
        const tab = await this.api.tabs.openOrReuse();
        const owner = await this.repo.update((s) => {
          s.cycleTabId = tab.id;
          s.managedTab = tab.managed;
          s.lastOpenedAt = now;
          s.diagnostics = appendDiagnostic(s.diagnostics, {
            timestamp: now,
            event: 'page_opened',
            cycleId: s.activeCycleId!,
          });
        });
        await this.notify(tab.id, {
          kind: 'INSPECT_NOW',
          schemaVersion: 1,
          cycleId: owner.activeCycleId!,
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
      const active = await this.repo.load();
      if (active.campaignEndAt !== null)
        await this.api.alarms.set(ALARM_NAME, Date.parse(active.campaignEndAt));
    }
    await setBadgeForState(await this.repo.load(), this.api.badge);
  }
}
