import type { CampaignConfig } from './types';
export const campaign: CampaignConfig = Object.freeze({
  projectUrl:
    'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
  projectName: 'Thủy Đình Rối Số',
  submissionId: '1012',
  // Verified from official contest rules (Sections 3–4) and production va.sinhvien.js (text_rule_online, showSuccess).
  votingIntervalMs: 86_400_000,
  campaignEndAt: '2026-12-17T23:59:00+07:00',
  safetyMarginMinutes: 5 / 60,
  productionContractVerified: true,
  automaticSuccessVerified: true,
});
