import { campaign } from '../campaign/config';
export interface TabAdapter {
  query(query: { url: string }): Promise<{ id?: number; url?: string }[]>;
  update(id: number, properties: { active: boolean }): Promise<unknown>;
  create(properties: {
    url: string;
    active: boolean;
  }): Promise<{ id?: number }>;
}
export async function openOrReuseTargetTab(
  api: TabAdapter,
): Promise<{ id: number; managed: boolean }> {
  const tabs = await api.query({ url: campaign.projectUrl });
  const existing = tabs.find(
    (t) => t.url === campaign.projectUrl && t.id !== undefined,
  );
  if (existing?.id !== undefined) {
    await api.update(existing.id, { active: true });
    return { id: existing.id, managed: false };
  }
  const tab = await api.create({ url: campaign.projectUrl, active: true });
  if (tab.id === undefined) throw new Error('Missing tab ID');
  return { id: tab.id, managed: true };
}
