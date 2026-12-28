import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Search, Tags } from 'lucide-react';
import { parseProblemDetails } from '@/api/auth';
import { catalogApi, type CatalogItem, type CatalogType } from '@/api/catalogs';
import { AlertBanner, Badge, Button, Card, Combobox, ErrorState, FolderTabs, Input, Modal, PageHeaderCard, Pagination, SkeletonLoading, Table, type TableColumn } from '@/components/shared';
import { brandTierLabels, catalogNameLimits, catalogNouns, compareSizes, isNumberSize } from '@/components/shop/catalog/catalogHelpers';
import { ListFilterChips, type ListFilterChip } from '@/components/shop/ListFilterChips';
import { useToast } from '@/context/ToastContext';
import { useSearchQuery } from '@/hooks/useAutoSearch';
import type { BrandTierType } from '@/types';

const PAGE_SIZE = 10;
const tabs: { id: CatalogType; label: string }[] = [
  { id: 'categories', label: 'Danh mục sản phẩm' }, { id: 'brands', label: 'Thương hiệu' },
  { id: 'sizes', label: 'Kích thước' }, { id: 'materials', label: 'Chất liệu' },
];
const statusOptions = [
  { value: 'all', label: 'Tất cả trạng thái' }, { value: 'active', label: 'Đang dùng' }, { value: 'inactive', label: 'Ngưng dùng' },
];
const tierOptions = Object.entries(brandTierLabels).map(([value, label]) => ({ value, label }));
export const actionColors = {
  edit: 'border-state-info-border bg-state-info-soft text-state-info enabled:hover:border-state-info-icon enabled:hover:bg-state-info-muted',
  stop: 'border-state-danger-border bg-state-danger-soft text-state-danger enabled:hover:border-state-danger-icon enabled:hover:bg-state-danger-border/50',
  reuse: 'border-state-success-border bg-state-success-soft text-state-success enabled:hover:border-state-success-icon enabled:hover:bg-state-success-muted',
};
const fold = (text: string) => text.trim().toLocaleLowerCase('vi-VN');
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('vi-VN') + text.slice(1);
const errorText = (error: unknown) => {
  const problem = parseProblemDetails(error);
  return problem.status === 403 ? 'Tài khoản không có quyền Quản lý danh mục.' : problem.title || 'Không thể hoàn tất thao tác. Vui lòng thử lại.';
};

/** Sửa giữ nguyên trạng thái dùng/ngưng dùng của mục. */
function CatalogItemModal({ type, item, onClose, onSaved }: { type: CatalogType; item: CatalogItem | null; onClose: () => void; onSaved: (item: CatalogItem) => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [tier, setTier] = useState<BrandTierType>(item?.tier ?? 'NoBrand');
  const [rate, setRate] = useState(item?.commissionRate ? String(item.commissionRate) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const nameId = useId();
  useEffect(() => document.getElementById(nameId)?.focus(), [nameId]);
  const noun = catalogNouns[type];
  const renamesOnlySuggestion = Boolean(item?.productCount) && (type === 'sizes' || type === 'materials');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    setError('');
    const input = { name, isActive: item?.isActive ?? true, ...(type === 'brands' && { tier, commissionRate: Number(rate || 0) }) };
    try { onSaved(item ? await catalogApi.update(type, item.id, input) : await catalogApi.create(type, input)); }
    catch (err) { setError(errorText(err)); setSaving(false); }
  }

  return <Modal open title={item ? `Sửa ${noun}` : `Thêm ${noun}`} onClose={onClose} disabled={saving} error={error || undefined} className="max-w-lg">
    <form onSubmit={event => void save(event)} className="space-y-4">
      <Input id={nameId} label={`Tên ${noun}`} required maxLength={catalogNameLimits[type]} value={name} onChange={event => setName(event.target.value)}
        helperText={renamesOnlySuggestion ? `${item!.productCount} sản phẩm đang có vẫn giữ tên cũ; tên mới áp dụng cho lần nhập sau.` : undefined} />
      {type === 'brands' && <>
        <Combobox label="Hạng thương hiệu" value={tier} onChange={value => setTier(value as BrandTierType)} options={tierOptions} />
        <Input type="number" label="Hoa hồng riêng (%)" min={0} max={100} step="0.01" value={rate} onChange={event => setRate(event.target.value)}
          placeholder="Theo hạng" helperText="Để trống hoặc 0 để dùng tỷ lệ theo hạng trong Cấu hình." />
      </>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={saving} onClick={onClose}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!name.trim()}>{item ? 'Lưu thay đổi' : `Thêm ${noun}`}</Button>
      </div>
    </form>
  </Modal>;
}

export function CatalogManagement() {
  const toast = useToast();
  const [type, setType] = useState<CatalogType>('categories');
  const [lists, setLists] = useState<Partial<Record<CatalogType, CatalogItem[]>>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null);
  const [stopping, setStopping] = useState<CatalogItem | null>(null);
  const [busyId, setBusyId] = useState('');
  const [stopError, setStopError] = useState('');
  const noun = catalogNouns[type];
  const items = lists[type];

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    catalogApi.list(type, controller.signal)
      .then(data => setLists(current => ({ ...current, [type]: data })))
      .catch(error => { if (!controller.signal.aborted) setLoadError(errorText(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [type, refresh]);

  const appliedQuery = useSearchQuery(query);
  const filtered = useMemo(() => {
    const matches = (items ?? []).filter(item => fold(item.name).includes(fold(appliedQuery))
      && (status === 'all' || item.isActive === (status === 'active')));
    return type === 'sizes' ? matches.sort((a, b) => compareSizes(a.name, b.name)) : matches;
  }, [items, appliedQuery, status, type]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const changeQuery = (text: string) => { setQuery(text); setPage(1); };
  const changeStatus = (value: string) => { setStatus(value || 'all'); setPage(1); };
  const changeType = (next: CatalogType) => { setType(next); setLoadError(''); setQuery(''); setStatus('all'); setPage(1); };
  const filterChips: ListFilterChip[] = [
    ...(appliedQuery ? [{ id: 'query', label: `Tìm: ${appliedQuery}`, onRemove: () => changeQuery('') }] : []),
    ...(status !== 'all' ? [{ id: 'status', label: `Trạng thái: ${statusOptions.find(option => option.value === status)?.label}`, onRemove: () => changeStatus('all') }] : []),
  ];

  async function setActive(item: CatalogItem, isActive: boolean) {
    setBusyId(item.id);
    setStopError('');
    try {
      await catalogApi.update(type, item.id, { name: item.name, isActive });
      toast.success(`${isActive ? 'Đã dùng lại' : 'Đã ngưng dùng'} ${noun} "${item.name}".`);
      setStopping(null);
      setRefresh(count => count + 1);
    } catch (error) {
      if (isActive) toast.error(errorText(error)); else setStopError(errorText(error));
    } finally { setBusyId(''); }
  }

  const columns: TableColumn<CatalogItem>[] = [
    { key: 'name', header: `Tên ${noun}`, headerClassName: 'text-left', cellClassName: 'break-words', render: item => <strong className="text-sm text-brand-ink">{item.name}</strong> },
    ...(type === 'sizes' ? [{ key: 'kind', header: 'Loại', headerClassName: 'text-left xl:w-[16%]', render: (item: CatalogItem) => isNumberSize(item.name) ? 'Cỡ số' : 'Cỡ chữ' }] : []),
    ...(type === 'brands' ? [
      { key: 'tier', header: 'Hạng & hoa hồng', headerClassName: 'text-left xl:w-[22%]', render: (item: CatalogItem) => <>
        <p>{item.tier ? brandTierLabels[item.tier] : '—'}</p>
        <p className="text-xs text-muted">{item.commissionRate ? `Hoa hồng ${item.commissionRate.toLocaleString('vi-VN')}%` : 'Hoa hồng theo hạng'}</p>
      </> },
    ] : []),
    { key: 'productCount', header: 'Số sản phẩm', headerClassName: 'text-left xl:w-[13%]', cellClassName: 'tabular-nums', render: item => item.productCount.toLocaleString('vi-VN') },
    { key: 'status', header: 'Trạng thái', headerClassName: 'text-left xl:w-[13%]', render: item => <Badge variant={item.isActive ? 'success' : 'neutral'}>{item.isActive ? 'Đang dùng' : 'Ngưng dùng'}</Badge> },
    {
      key: 'action', header: 'Thao tác', headerClassName: 'text-left xl:w-[19%]',
      render: item => <div className="flex gap-2">
        <Button size="sm" variant="outline" className={actionColors.edit} aria-label={`Sửa ${item.name}`} onClick={() => setEditing(item)}>Sửa</Button>
        <Button size="sm" variant="outline" className={item.isActive ? actionColors.stop : actionColors.reuse} loading={busyId === item.id && !stopping} disabled={Boolean(busyId)} aria-label={`${item.isActive ? 'Ngưng dùng' : 'Dùng lại'} ${item.name}`}
          onClick={() => { if (item.isActive) { setStopError(''); setStopping(item); } else void setActive(item, true); }}>{item.isActive ? 'Ngưng dùng' : 'Dùng lại'}</Button>
      </div>,
    },
  ];

  return <section className="space-y-5" aria-labelledby="catalogs-heading">
    <PageHeaderCard icon={<Tags size={24} />} title="Quản lý danh mục" titleId="catalogs-heading"
      description="Danh mục sản phẩm, thương hiệu, kích thước và chất liệu dùng khi nhập sản phẩm." />
    <div>
      <FolderTabs tabs={tabs} value={type} onChange={changeType} ariaLabel="Loại danh mục" />
      <Card className="shop-list-card !rounded-tl-none !bg-surface-default">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-brand-ink">Danh sách {noun}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={loading} onClick={() => setRefresh(count => count + 1)}
              startIcon={<RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />}>Làm mới</Button>
            <Button size="sm" onClick={() => setEditing('new')} startIcon={<Plus size={14} aria-hidden="true" />}>Thêm {noun}</Button>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1"><Input variant="filter" label={`Tìm ${noun}`} placeholder={`Nhập tên ${noun}…`} value={query}
              onChange={event => changeQuery(event.target.value)} startAdornment={<Search size={17} aria-hidden="true" />} /></div>
            <div className="w-full sm:w-52"><Combobox label="Trạng thái" value={status} onChange={changeStatus} options={statusOptions} /></div>
          </div>
          <ListFilterChips filters={filterChips} onReset={() => { changeQuery(''); changeStatus('all'); }} />
          {loadError ? <ErrorState title={`Không thể tải danh sách ${noun}`} description={loadError} onRetry={() => setRefresh(count => count + 1)} />
            : !items ? <SkeletonLoading variant="table" columns={columns.length} count={6} className="-mx-4 -mb-4 overflow-hidden rounded-b-card sm:-mx-6 sm:-mb-6" label={`Đang tải danh sách ${noun}…`} />
            : <>
              <Table
                className={`-mx-4 !rounded-t-none !border-x-0 !border-b-0 !bg-surface-default sm:-mx-6 [&_td:first-child]:!pl-5 [&_th:first-child]:!pl-5 xl:[&_table]:!min-w-0 xl:[&_table]:table-fixed ${totalPages > 1 ? '!rounded-b-none' : '-mb-4 !rounded-b-card sm:-mb-6'}`}
                columns={columns} data={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)} rowKey="id"
                emptyTitle={`Không có ${noun} phù hợp`} emptyMessage={filterChips.length ? 'Thử xóa bộ lọc hoặc đổi từ khóa.' : `Bấm Thêm ${noun} để tạo mục đầu tiên.`} />
              {totalPages > 1 && <div className="-mx-4 -mb-4 !mt-0 border-t border-border p-4 sm:-mx-6 sm:-mb-6"><Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} aria-label={`Phân trang ${noun}`} /></div>}
            </>}
        </div>
      </Card>
    </div>

    {editing && <CatalogItemModal type={type} item={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
      onSaved={saved => {
        toast.success(`${editing === 'new' ? 'Đã thêm' : 'Đã lưu'} ${noun} "${saved.name}".`);
        setEditing(null);
        setRefresh(count => count + 1);
      }} />}
    {stopping && <Modal open title={`Ngưng dùng ${noun}?`} onClose={() => setStopping(null)} disabled={Boolean(busyId)} error={stopError || undefined} className="max-w-lg"
      footer={<><Button variant="outline" disabled={Boolean(busyId)} onClick={() => setStopping(null)}>Quay lại</Button>
        <Button variant="danger" loading={Boolean(busyId)} onClick={() => void setActive(stopping, false)}>Ngưng dùng</Button></>}>
      <div className="space-y-3 text-sm text-ink">
        <p>{capitalize(noun)} <strong>{stopping.name}</strong> sẽ không còn trong danh sách chọn khi nhập sản phẩm. Bạn có thể dùng lại bất cứ lúc nào.</p>
        {type === 'categories' || type === 'brands'
          ? <AlertBanner variant="warning" message={`${stopping.productCount} sản phẩm đang thuộc ${noun} này. Món chưa lên kệ sẽ không đưa lên bán được, và phiếu mua đứt chưa chi tiền sẽ không thanh toán được, cho đến khi dùng lại.`} />
          : <p className="text-muted">{stopping.productCount} sản phẩm đang có không bị ảnh hưởng.</p>}
      </div>
    </Modal>}
  </section>;
}
