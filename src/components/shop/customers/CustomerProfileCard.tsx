import { useState } from 'react';
import { updateContractCustomer, type ContractCustomer } from '@/api/contracts';
import type { CustomerOverview } from '@/api/customerWorkspace';
import { Card } from '@/components/shared';
import { CustomerFields, type CustomerValues } from './CustomerFields';

export function CustomerProfileCard({ overview, profile, onSaved }: { overview: CustomerOverview; profile: ContractCustomer | null; onSaved: (updated: ContractCustomer) => void }) {
  // Only fields the user typed in are kept here; the rest follow the saved profile.
  const [drafts, setDrafts] = useState<Partial<Record<keyof CustomerValues, string>>>({});
  const saved = profile ?? overview;
  async function save() {
    if (!profile) return;
    const updated = await updateContractCustomer({ ...profile, ...drafts });
    setDrafts({}); onSaved(updated);
  }
  return <Card title="Thông tin hồ sơ" className="!bg-white !shadow-none">
    <CustomerFields value={{ ...saved, ...drafts }} saved={saved} canEdit={Boolean(profile)} createdAt={overview.createdAt} onSave={save} onCancel={() => setDrafts({})}
      onChange={(field, value) => setDrafts(current => ({ ...current, [field]: value }))} />
  </Card>;
}
