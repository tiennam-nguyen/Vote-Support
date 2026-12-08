import type { CampaignConfig } from './types';
export const campaign: CampaignConfig = Object.freeze({
  projectUrl:
    'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
  projectName: 'Thủy Đình Rối Số',
  submissionId: '1012',
  // User reports 24h and 2026-12-17 23:59; official sources/timezone still required.
  votingIntervalMs: null,
  campaignEndAt: null,
  safetyMarginMinutes: 5 / 60,
  productionContractVerified: false,
  automaticSuccessVerified: false,
});
