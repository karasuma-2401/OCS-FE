import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronRight, ImageOff, PackageSearch, ScanBarcode, Search, X } from 'lucide-react';
import { incidentsApi, type IncidentProduct } from '@/api/incidents';
import { parseProblemDetails } from '@/api/auth';
import { formatVndPrice } from '@/api/products';
import { Button, EmptyState, ErrorState, Input, SkeletonLoading } from '@/components/shared';
import { PosBarcodeScannerModal } from '@/components/shop/pos/PosBarcodeScannerModal';
import { useAutoSearch } from '@/hooks/useAutoSearch';

export function IncidentProductThumb({ product, className = 'size-12' }: { product: IncidentProduct; className?: string }) {
  const [failed, setFailed] = useState(false);
  const url = product.images[0];
  return <span className={`grid shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-surface-dashboard text-text-muted ${className}`}>
    {url && !failed
      ? <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      : <ImageOff size={18} aria-hidden="true" />}
  </span>;
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const index = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (index < 0) return <>{text}</>;
  return <>{text.slice(0, index)}<mark className="rounded-sm bg-brand-pink-light text-brand-ink">{text.slice(index, index + query.length)}</mark>{text.slice(index + query.length)}</>;
}

/** Ô tìm và danh sách kết quả để chọn sản phẩm cần lập biên bản. */
export function IncidentProductPicker({ initialQuery = '', onSelect }: { initialQuery?: string; onSelect: (product: IncidentProduct) => void }) {
  const inputId = useId();
  const listId = useId();
  const [text, setText] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [results, setResults] = useState<{ query: string; items: IncidentProduct[] } | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState(-1);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Máy quét gõ mã rồi nhấn Enter trước khi có kết quả: nhớ mã để chọn ngay khi tải xong.
  const submitted = useRef('');
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  useAutoSearch(text, query, setQuery);

  useEffect(() => { document.getElementById(inputId)?.focus(); }, [inputId]);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    void incidentsApi.searchProducts(query, controller.signal).then(items => {
      if (controller.signal.aborted) return;
      setResults({ query, items });
      setActive(-1);
      const code = submitted.current;
      submitted.current = '';
      if (code && code === query) chooseSubmitted(items, code);
    }).catch(cause => {
      if (controller.signal.aborted) return;
      submitted.current = '';
      const problem = parseProblemDetails(cause);
      setError(problem.detail || problem.title || 'Vui lòng thử lại.');
    });
    return () => controller.abort();
  }, [query, retry]);

  const chooseSubmitted = (items: IncidentProduct[], code: string) => {
    const exact = items.find(item => item.barcode.toLowerCase() === code.toLowerCase());
    const reportable = items.filter(item => item.canReport);
    const match = exact ?? (reportable.length === 1 ? reportable[0] : undefined);
    if (match?.canReport) onSelectRef.current(match);
  };
  const submit = (code: string) => {
    if (!code) return;
    if (results?.query === code && !error) { chooseSubmitted(results.items, code); return; }
    submitted.current = code;
    if (code === query) { if (error) setRetry(current => current + 1); } else setQuery(code);
  };
  const change = (value: string) => { submitted.current = ''; setText(value); setActive(-1); };

  const items = results?.items ?? [];
  const loading = !error && results?.query !== query;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const highlighted = items[active];
      if (highlighted && !loading) onSelect(highlighted);
      else submit(text.trim());
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    let next = active;
    for (let count = 0; count < items.length; count++) {
      next = next < 0 && step < 0 ? items.length - 1 : (next + step + items.length) % items.length;
      if (items[next].canReport) {
        setActive(next);
        document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
  };

  return <div className="space-y-4">
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1"><Input
        id={inputId}
        label="Tìm sản phẩm"
        value={text}
        maxLength={100}
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={event => change(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Mã sản phẩm, tên, số hợp đồng, khách hàng…"
        startAdornment={<Search size={17} aria-hidden="true" />}
        endAdornment={text ? <button type="button" aria-label="Xóa từ khóa" onClick={() => { change(''); document.getElementById(inputId)?.focus(); }} className="rounded-md p-1 text-muted hover:bg-surface-dashboard hover:text-brand-ink"><X size={15} aria-hidden="true" /></button> : undefined}
      /></div>
      <Button variant="outline" className="h-11" aria-label="Quét mã bằng camera" title="Quét mã bằng camera" onClick={() => setScannerOpen(true)} startIcon={<ScanBarcode size={17} />}><span className="hidden sm:inline">Quét mã</span></Button>
    </div>

    <div className="min-h-72">
      {error ? <ErrorState title="Không tìm được sản phẩm" description={error} onRetry={() => setRetry(current => current + 1)} />
        : !results ? <SkeletonLoading variant="list" count={3} label="Đang tải sản phẩm..." />
        : <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={loading || undefined}>
          <p role="status" className="mb-2 text-xs font-semibold text-text-secondary">
            {loading ? 'Đang tìm…' : query ? `${items.length === 8 ? '8 kết quả đầu tiên' : `${items.length} kết quả`}` : 'Hàng ký gửi đang bán gần đây'}
          </p>
          {items.length ? <ul id={listId} role="listbox" aria-label="Sản phẩm tìm được" className="max-h-[22rem] divide-y divide-border overflow-y-auto rounded-card border border-border">
            {items.map((item, index) => <li
              key={item.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              aria-disabled={!item.canReport || undefined}
              onMouseDown={event => event.preventDefault()}
              onClick={() => { if (item.canReport) onSelect(item); }}
              className={`flex items-center gap-3 px-3 py-2.5 ${item.canReport ? 'cursor-pointer hover:bg-brand-pink-surface' : 'cursor-not-allowed bg-surface-dashboard/60'} ${index === active ? 'bg-brand-pink-surface outline-2 -outline-offset-2 outline-brand-pink-focus' : ''}`}
            >
              <IncidentProductThumb product={item} className={item.canReport ? 'size-12' : 'size-12 opacity-60'} />
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-bold ${item.canReport ? 'text-brand-ink' : 'text-text-secondary'}`}><Highlighted text={item.name} query={query} /></p>
                <p className="mt-0.5 truncate text-xs text-text-secondary"><span className="font-mono font-semibold"><Highlighted text={item.barcode} query={query} /></span>{item.contractNumber && <> · <Highlighted text={item.contractNumber} query={query} /></>}{item.customerName && <> · <Highlighted text={item.customerName} query={query} /></>}</p>
                {!item.canReport && <p className="mt-0.5 text-xs font-medium text-state-warning-strong">{item.blockReason}</p>}
              </div>
              {item.canReport && <>
                <span className="shrink-0 text-sm font-bold tabular-nums text-brand-ink">{formatVndPrice(item.listedPrice)}</span>
                <ChevronRight size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
              </>}
            </li>)}
          </ul> : !loading && <EmptyState icon={<PackageSearch size={22} />} title={query ? 'Không tìm thấy sản phẩm' : 'Chưa có hàng ký gửi đang bán'} description={query ? `Không có sản phẩm nào khớp “${query}”. Kiểm tra lại mã trên tem.` : 'Nhập mã để tra cứu sản phẩm khác.'} />}
        </div>}
    </div>
    <PosBarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} onScanSuccess={code => { setText(code); submit(code); }} />
  </div>;
}
