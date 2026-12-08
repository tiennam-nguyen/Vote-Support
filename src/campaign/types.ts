import type { PageState } from '../domain/page-state';
export type { PageState } from '../domain/page-state';
export type { CycleState } from '../domain/state-machine';
export interface CampaignConfig {
  projectUrl: string;
  projectName: string;
  submissionId: string;
  votingIntervalMs: number | null;
  campaignEndAt: string | null;
  safetyMarginMinutes: number;
  productionContractVerified: boolean;
  automaticSuccessVerified: boolean;
}
export interface DiagnosticEvent {
  timestamp: number;
  event:
    | 'alarm_due'
    | 'page_opened'
    | 'page_observed'
    | 'trusted_vote_click'
    | 'vote_success'
    | 'state_invalid'
    | 'operation_failed';
  cycleId?: string;
  pageState?: PageState;
  errorCode?: 'INVALID_STATE' | 'BROWSER_ERROR' | 'STALE_MESSAGE';
}
export interface ExtensionState {
  schemaVersion: 1;
  enabled: boolean;
  projectUrl: string;
  campaignEndAt: string | null;
  votingIntervalMs: number | null;
  safetyMarginMinutes: number;
  lastConfirmedVoteAt: number | null;
  nextEligibleAt: number | null;
  lastOpenedAt: number | null;
  activeCycleId: string | null;
  lastKnownPageState: PageState | null;
  autoOpenEnabled: boolean;
  diagnostics: DiagnosticEvent[];
  cycleTabId: number | null;
  managedTab: boolean;
  trustedIntentAt: number | null;
  unknownResult: boolean;
  retryNotBefore: number | null;
  retryAttempt: number;
}
