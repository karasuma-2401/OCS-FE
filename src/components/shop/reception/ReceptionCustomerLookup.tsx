import { useEffect, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { buyoutsApi, type BuyoutCustomer } from '@/api/buyouts';
import { Button, Input } from '@/components/shared';

interface Props {
  label: string; value: string; onChange: (value: string) => void;
  onSelect: (customer: BuyoutCustomer) => void; onCreate?: () => void;
  placeholder?: string; error?: ReactNode; loading?: boolean; disabled?: boolean;
  showSearch?: boolean; selected?: boolean;
}
export function ReceptionCustomerLookup({ label, value, onChange, onSelect, onCreate, placeholder, error, loading = false, disabled = false, showSearch = true, selected = false }: Props) {
  const [results, setResults] = useState<BuyoutCustomer[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [failure, setFailure] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const query = value.trim();
    if (!showSearch || disabled || loading || selected || query.length < 2) { setResults([]); setSearched(false); setSearching(false); setFailure(false); return; }
    let active = true;
    setSearching(true); setSearched(false); setFailure(false); setResults([]);
    const timer = setTimeout(() => {
      buyoutsApi.customers(query).then(items => { if (active) { setResults(items); setSearched(true); } }).catch(() => { if (active) setFailure(true); }).finally(() => { if (active) setSearching(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [value, disabled, loading, showSearch, selected, revision]);
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <Input variant="filter" label={label} value={value} placeholder={placeholder} error={error} disabled={disabled || loading} onChange={event => onChange(event.target.value)} startAdornment={<Search size={16} aria-hidden="true" />} />
      {showSearch && <div className="sm:pt-[22px]"><Button className="!h-[42px] !min-h-[42px] w-full !py-0 sm:w-auto" loading={loading || searching} disabled={disabled || value.trim().length < 2} onClick={() => setRevision(x => x + 1)}>Tra cứu khách hàng</Button></div>}
    </div>
    {!selected && showSearch && <div aria-live="polite">
      {searching && <p className="text-sm text-muted">Đang tìm khách hàng…</p>}
      {failure && <p className="text-sm text-state-danger">Không thể tìm khách hàng. Vui lòng thử lại.</p>}
      {searched && <div className="space-y-2">{results.length > 0 ? <div className="divide-y divide-border rounded-xl border border-border bg-white">{results.map(customer => <button type="button" key={customer.id} disabled={loading || disabled} onClick={() => onSelect(customer)} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left text-sm hover:bg-surface-dashboard focus-visible:outline-2 focus-visible:outline-brand-pink-focus"><span className="font-semibold text-ink">{customer.fullName}</span><span className="text-text-secondary">{customer.phoneNumber}</span></button>)}</div> : <p className="text-sm text-muted">Không tìm thấy khách hàng phù hợp.</p>}{onCreate && <Button size="sm" variant="outline" disabled={loading || disabled} onClick={onCreate}>Thêm khách hàng mới</Button>}</div>}
    </div>}
  </div>;
}
