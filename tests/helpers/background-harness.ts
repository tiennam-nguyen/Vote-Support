import { campaign } from '../../src/campaign/config';
import { StateRepository } from '../../src/storage/repository';
import { memoryStorage } from './memory-storage';
import { Coordinator } from '../../src/background/coordinator';
export async function harness(known = true) {
  const config = {
    ...campaign,
    productionContractVerified: true,
    votingIntervalMs: known ? 86400000 : null,
    campaignEndAt: known ? '2030-01-01T00:00:00Z' : null,
  };
  const repo = new StateRepository(memoryStorage().adapter, config);
  const alarms = new Map<string, number>();
  const opened: string[] = [];
  const badges: string[] = [];
  const coordinator = new Coordinator(
    repo,
    {
      alarms: {
        async set(name, when) {
          alarms.set(name, when);
        },
        async clear(name) {
          alarms.delete(name);
        },
      },
      tabs: {
        async openOrReuse() {
          opened.push('target');
          return { id: 17, managed: true };
        },
      },
      async badge(text) {
        badges.push(text);
      },
      id: () => 'cycle-1',
    },
    config,
  );
  return { repo, coordinator, alarms, opened, badges };
}
