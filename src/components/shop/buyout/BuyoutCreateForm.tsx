import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, ClipboardCheck } from 'lucide-react';
import { buyoutsApi, type Buyout, type BuyoutApprovalConfig, type BuyoutInspection } from '@/api/buyouts';
import type { BrandOption, CategoryOption } from '@/api/consignmentApi';
import { parseProblemDetails } from '@/api/auth';
import { getContractCustomer, updateContractCustomer, type ContractCustomer, type GuestCustomer } from '@/api/contracts';
import { useAuth } from '@/context/AuthContext';
import { ReceptionCustomerFields } from '@/components/shop/reception/ReceptionCustomerFields';
import type { BuyoutCustomer } from '@/api/buyouts';
import { ReceptionTimeline } from '@/components/shop/reception/ReceptionTimeline';
import { ReceptionCustomerLookup } from '@/components/shop/reception/ReceptionCustomerLookup';
import { Badge, Button, Card, Combobox, ErrorState, Input, SkeletonLoading } from '@/components/shared';
import { CatalogCombobox, CatalogTextCombobox } from '@/components/shop/catalog/CatalogCombobox';
import { dispatchGlobalToast } from '@/context/ToastContext';

interface Props { canInspect: boolean; initialInspection?: boolean; onBusyChange: (busy: boolean) => void; onCreated: (buyout: Buyout) => void; switchAction?: ReactNode }
const errorText = (error: unknown) => { const problem = parseProblemDetails(error); return problem.detail || problem.title || 'Không thể hoàn tất thao tác.'; };
const moneyAmount = (value: string) => Number(value.replace(',', '.'));
const validMoney = (value: string) => /^\d+(?:,\d{1,2})?$/.test(value) && moneyAmount(value) > 0 && Number.isSafeInteger(Math.round(moneyAmount(value) * 100));
const normalizeMoney = (value: string) => {
  const [whole, ...fraction] = value.replace(/\./g, '').replace(/[^\d,]/g, '').split(',');
  const integer = whole.replace(/^0+(?=\d)/, '');
  return fraction.length ? `${integer},${fraction.join('').slice(0, 2)}` : integer;
};
const displayMoney = (value: string) => {
  const [integer, fraction] = value.split(',');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
};
const formatCurrency = (value: number) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value)} ₫`;

function MoneyInput({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string }) {
  const changeBy = (delta: number) => {
    const current = validMoney(value) ? moneyAmount(value) : 0;
    onChange(String(Math.round(Math.max(1000, current + delta) * 100) / 100).replace('.', ','));
  };
  return <Input variant="filter"
    label={label}
    error={error}
    type="text"
    inputMode="decimal"
    autoComplete="off"
    value={displayMoney(value)}
    onChange={event => onChange(normalizeMoney(event.target.value))}
    onKeyDown={event => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        changeBy(event.key === 'ArrowUp' ? 1000 : -1000);
      }
    }}
    endAdornment={<span className="flex flex-col">
      <button type="button" aria-label={`Tăng ${label} thêm 1.000 đồng`} onClick={() => changeBy(1000)} className="rounded text-muted hover:text-brand-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-pink"><ChevronUp size={16} /></button>
      <button type="button" aria-label={`Giảm ${label} đi 1.000 đồng`} disabled={!validMoney(value) || moneyAmount(value) <= 1000} onClick={() => changeBy(-1000)} className="rounded text-muted hover:text-brand-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-pink disabled:opacity-40"><ChevronDown size={16} /></button>
    </span>}
  />;
}

export function BuyoutCreateForm({ canInspect, initialInspection = false, onBusyChange, onCreated, switchAction }: Props) {
  const [inspections, setInspections] = useState<BuyoutInspection[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvalConfig, setApprovalConfig] = useState<BuyoutApprovalConfig | null>(null);
  const [configUnavailable, setConfigUnavailable] = useState(false);
  const [loadError, setLoadError] = useState('');
  const setError = (message: string) => { if (message) dispatchGlobalToast({ variant: 'error', message }); };
  const setMessage = (message: string) => { if (message) dispatchGlobalToast({ variant: 'success', message }); };
  const [busy, setBusy] = useState(false);
  const [inspectionId, setInspectionId] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [listedPrice, setListedPrice] = useState('');
  const [showInspection, setShowInspection] = useState(initialInspection && canInspect);
  const [activeStep, setActiveStep] = useState(initialInspection && canInspect ? 0 : 1);
  const [customerId, setCustomerId] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const { hasPermission, hasRole } = useAuth();
  const canReadCustomer = hasRole('Admin') || hasPermission('customers.read');
  const canUpdateCustomer = hasRole('Admin') || hasPermission('customers.update');
  const [customerProfile, setCustomerProfile] = useState<ContractCustomer | null>(null);
  const [savedCustomer, setSavedCustomer] = useState<ContractCustomer | null>(null);
  const [newCustomer, setNewCustomer] = useState<GuestCustomer | null>(null);
  const [name, setName] = useState('');
  const [size, setSize] = useState('');
  const [material, setMaterial] = useState('');
  const [description, setDescription] = useState('');
  const [condition, setCondition] = useState('100');
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [notes, setNotes] = useState('');
  const [passed, setPassed] = useState(false);
  const [confirmationError, setConfirmationError] = useState(false);
  const setWorking = (value: boolean) => { setBusy(value); onBusyChange(value); };

  const load = async () => {
    setLoading(true); setLoadError('');
    try {
      const [records, brandOptions, categoryOptions] = await Promise.all([
        buyoutsApi.inspections(), canInspect ? buyoutsApi.brands() : Promise.resolve([]), canInspect ? buyoutsApi.categories() : Promise.resolve([]),
      ]);
      setInspections(records); setBrands(brandOptions); setCategories(categoryOptions);
    } catch (err) { setLoadError(errorText(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [canInspect]);
  useEffect(() => { let active = true; buyoutsApi.approvalConfig().then(value => { if (active) setApprovalConfig(value); }).catch(() => { if (active) setConfigUnavailable(true); }); return () => { active = false; }; }, []);
  const available = inspections.filter(item => item.available);
  const selected = available.find(item => item.id === inspectionId);
  const hasValidPrices = validMoney(purchasePrice) && validMoney(listedPrice);
  const priceBelowCost = hasValidPrices && moneyAmount(listedPrice) < moneyAmount(purchasePrice);
  const canSubmitPrices = hasValidPrices && !priceBelowCost;
  const expectedMargin = hasValidPrices ? moneyAmount(listedPrice) - moneyAmount(purchasePrice) : null;
  const progressStep = activeStep;
  const goToStep = (step: number) => {
    setError('');
    if (step === 0) {
      if (!canInspect) return;
      setShowInspection(true);
      setActiveStep(0);
      return;
    }
    if (step === 1) {
      setShowInspection(false);
      setActiveStep(1);
      return;
    }
    if (priceBelowCost) { setError('Giá bán dự kiến phải lớn hơn hoặc bằng giá mua.'); return; }
    if (!selected || !canSubmitPrices) {
      setError('Hãy chọn sản phẩm đã kiểm định và nhập đủ giá mua, giá bán dự kiến trước khi xem lại phiếu.');
      return;
    }
    setShowInspection(false);
    setActiveStep(2);
    setError('');
  };
  const selectCustomer = async (candidate: BuyoutCustomer) => {
    if (!canReadCustomer) { setCustomerId(candidate.id); setCustomerQuery(candidate.fullName + ' · ' + candidate.phoneNumber); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(null); return; }
    setWorking(true); setCustomerId(''); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(null);
    try {
      const found = await getContractCustomer(candidate.id);
      setCustomerProfile(found); setSavedCustomer(found); setCustomerId(found.id); setCustomerQuery(found.fullName + ' · ' + found.phoneNumber);
    } catch (error) { setError(errorText(error)); } finally { setWorking(false); }
  };
  const customerDirty = Boolean(customerProfile && savedCustomer && (['email', 'identityNumber', 'address', 'bankCode', 'bankAccountNumber', 'bankAccountHolderName'] as const).some(field => (customerProfile[field] || '') !== (savedCustomer[field] || '')));
  const saveCustomer = async () => {
    if (busy) return;
    setWorking(true);
    try {
      if (newCustomer) {
        if (!newCustomer.fullName.trim() || !/^0\d{9}$/.test(newCustomer.phoneNumber.trim())) { setError('Vui lòng nhập họ tên và số điện thoại hợp lệ.'); return; }
        const found = await buyoutsApi.createCustomer(newCustomer);
        setCustomerProfile(found); setSavedCustomer(found); setNewCustomer(null); setCustomerId(found.id); setCustomerQuery(found.fullName + ' · ' + found.phoneNumber);
        setMessage('Đã thêm hồ sơ khách hàng.');
      } else if (customerProfile && customerDirty) {
        const updated = await updateContractCustomer(customerProfile);
        setCustomerProfile(updated); setSavedCustomer(updated); setMessage('Đã cập nhật hồ sơ khách hàng.');
      }
    } catch (error) { setError(errorText(error)); } finally { setWorking(false); }
  };
  const saveInspection = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const missing: string[] = [];
    if (!customerId.trim()) missing.push('khách hàng');
    if (customerDirty) missing.push('lưu thông tin khách hàng đã thay đổi');
    if (!name.trim()) missing.push('tên sản phẩm');
    if (!size.trim()) missing.push('kích cỡ');
    if (!brandId) missing.push('thương hiệu');
    if (!categoryId) missing.push('danh mục sản phẩm');
    if (condition.trim() === '' || !Number.isInteger(Number(condition)) || Number(condition) < 0 || Number(condition) > 100) missing.push('tình trạng hợp lệ từ 0–100%');
    if (!notes.trim()) missing.push('ghi chú kiểm định');
    if (!passed) missing.push('xác nhận sản phẩm đạt yêu cầu');
    setConfirmationError(!passed);
    if (missing.length) { setError(`Vui lòng bổ sung: ${missing.join(', ')}.`); return; }
    setWorking(true); setError('');
    try {
      const item = await buyoutsApi.inspect({ customerId: customerId.trim(), name: name.trim(), size: size.trim(), material: material.trim() || null, description: description.trim() || null, conditionPercentage: Number(condition), brandId, categoryId, inspectionNotes: notes.trim(), passed: true });
      setInspections(current => [item, ...current.filter(record => record.id !== item.id)]); setInspectionId(item.id); setShowInspection(false); setActiveStep(1); setMessage('Đã ghi nhận kiểm định. Nhập giá để lập phiếu.');
    } catch (err) {
      const problem = parseProblemDetails(err);
      if (problem.status === 0) {
        setError('Chưa xác định được kết quả lưu kiểm định. Hãy quay lại và kiểm tra danh sách kiểm định trước khi thử lại.');
        try { setInspections(await buyoutsApi.inspections()); } catch { /* Có thể tải lại sau khi kết nối phục hồi. */ }
      } else setError(errorText(err));
    }
    finally { setWorking(false); }
  };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (priceBelowCost) { setError('Giá bán dự kiến phải lớn hơn hoặc bằng giá mua.'); return; }
    if (!selected || !validMoney(purchasePrice) || !validMoney(listedPrice)) { setError('Chọn bản kiểm định khả dụng và nhập giá lớn hơn 0, tối đa hai chữ số thập phân.'); return; }
    setWorking(true); setError('');
    try { onCreated(await buyoutsApi.create(selected.id, moneyAmount(purchasePrice), moneyAmount(listedPrice))); }
    catch (err) {
      const problem = parseProblemDetails(err);
      setError(problem.status === 0 || problem.status === 409 ? 'Không thể xác nhận kết quả lập phiếu hoặc bản kiểm định đã được sử dụng. Hãy kiểm tra lịch sử thu mua và tải lại danh sách kiểm định trước khi thử lại.' : errorText(err));
      try { setInspections(await buyoutsApi.inspections()); } catch { /* Giữ dữ liệu đang xem. */ }
    } finally { setWorking(false); }
  };

  if (loading) return <SkeletonLoading variant="cards" count={2} label="Đang tải thông tin tiếp nhận mua đứt..." />;
  if (loadError) return <ErrorState title="Không thể tải dữ liệu tiếp nhận" description={loadError} onRetry={() => void load()} />;

  return <div className="space-y-5">
    <ReceptionTimeline steps={['Khách hàng và kiểm định', 'Giá mua và đề nghị', 'Xem lại và gửi']} current={progressStep} onBack={goToStep} disabled={busy} canReturn={step => step !== 0 || canInspect} />
    {progressStep === 0 && showInspection ? <form noValidate onSubmit={event => void saveInspection(event)}>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <Card className="!bg-white" title="Thông tin khách hàng">
          <ReceptionCustomerLookup label="Tên hoặc số điện thoại" placeholder="Nhập tên hoặc số điện thoại để tìm khách hàng" value={customerQuery} loading={busy} selected={Boolean(customerId || customerProfile || newCustomer)}
            onChange={value => { setCustomerQuery(value); setCustomerId(''); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(null); }}
            onSelect={candidate => void selectCustomer(candidate)}
            onCreate={canReadCustomer ? () => { setCustomerId(''); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer({ fullName: '', phoneNumber: /^0\d{9}$/.test(customerQuery.trim()) ? customerQuery.trim() : '', email: '', identityNumber: '', address: '', bankCode: '', bankAccountNumber: '', bankAccountHolderName: '' }); } : undefined} />
          {(customerProfile || newCustomer) && <ReceptionCustomerFields value={(customerProfile || newCustomer)!} isNew={Boolean(newCustomer)} canEdit={canUpdateCustomer} dirty={customerDirty} saving={busy} onSave={() => void saveCustomer()} onChange={(field, value) => { if (newCustomer) setNewCustomer(current => current ? { ...current, [field]: value } : null); else setCustomerProfile(current => current ? { ...current, [field]: value } : null); }} />}
        </Card>
        <Card className="!bg-white" title="Sản phẩm tiếp nhận" actions={<div className="flex flex-wrap items-center gap-3"><Badge variant="info">1 sản phẩm</Badge>{switchAction}</div>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input variant="filter" label="Tên sản phẩm" value={name} onChange={event => setName(event.target.value)} maxLength={200} required />
            <CatalogTextCombobox type="sizes" label="Kích cỡ" value={size} onChange={setSize} />
            <CatalogCombobox type="brands" label="Thương hiệu" value={brandId} onChange={setBrandId} items={brands}
              onCreated={item => { setBrands(current => [...current, { id: item.id, name: item.name, tier: item.tier ?? 'NoBrand', defaultCommissionRate: item.commissionRate ?? 0 }]); setBrandId(item.id); }} />
            <CatalogCombobox type="categories" label="Danh mục sản phẩm" value={categoryId} onChange={setCategoryId} items={categories}
              onCreated={item => { setCategories(current => [...current, item]); setCategoryId(item.id); }} />
            <CatalogTextCombobox type="materials" label="Chất liệu" value={material} onChange={setMaterial} />
            <Input variant="filter" label="Tình trạng (%)" type="number" min="0" max="100" step="1" value={condition} onChange={event => setCondition(event.target.value)} required />
            <div className="sm:col-span-2"><Input variant="filter" label="Mô tả sản phẩm" value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} /></div>
          </div>
          <div className="mt-4"><Input variant="filter" label="Ghi chú kiểm định" placeholder="Dấu hiệu sử dụng, lỗi đã kiểm tra…" value={notes} onChange={event => setNotes(event.target.value)} maxLength={1000} required /></div>
          <label className={`mt-4 flex items-start gap-2 rounded-xl border p-4 text-sm text-ink ${confirmationError ? 'border-state-danger-border bg-state-danger-soft' : 'border-transparent bg-brand-pink-surface'}`}><input type="checkbox" checked={passed} aria-invalid={confirmationError || undefined} onChange={event => { setPassed(event.target.checked); if (event.target.checked) { setConfirmationError(false); setError(''); } }} className="mt-1 accent-brand-highlight" />Tôi đã kiểm tra và xác nhận sản phẩm đạt yêu cầu thu mua. <span className="text-state-danger" aria-hidden="true">*</span></label>
        </Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5">
          <Button variant="outline" onClick={() => { setShowInspection(false); setActiveStep(1); setError(''); }}>Dùng bản kiểm định đã lưu</Button>
          <Button type="submit" loading={busy} startIcon={<ClipboardCheck size={16} />}>Lưu kiểm định và nhập giá</Button>
        </div>
      </fieldset>
    </form> : <form noValidate onSubmit={event => { event.preventDefault(); void create(event); }}>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        {progressStep === 1 ? <>
        <Card className="!bg-white" title="Thông tin đề nghị thu mua" actions={canInspect && <Button variant="outline" size="sm" onClick={() => { setShowInspection(true); setActiveStep(0); setMessage(''); setError(''); }}>Kiểm định món mới</Button>}>
          <Combobox label="Sản phẩm đã kiểm định" value={inspectionId} onChange={value => { setInspectionId(value); setPurchasePrice(''); setListedPrice(''); }} placeholder="Chọn bản kiểm định khả dụng" options={available.map(item => ({ value: item.id, label: `${item.name} · ${item.size} · ${item.customerName} · ${new Date(item.createdAt).toLocaleDateString('vi-VN')}` }))} />
          {available.length === 0 && <p className="mt-3 text-sm text-muted">Chưa có bản kiểm định khả dụng.{canInspect ? ' Chọn Kiểm định món mới để bắt đầu tiếp nhận.' : ' Nhờ nhân viên có quyền tiếp nhận ghi nhận kiểm định.'}</p>}
          {selected && <div className="mt-4 rounded-xl bg-brand-pink-surface p-4"><dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-muted">Khách hàng</dt><dd className="mt-1 font-semibold text-brand-ink">{selected.customerName}</dd></div><div><dt className="text-muted">Sản phẩm</dt><dd className="mt-1 font-semibold text-brand-ink">{selected.name}</dd></div><div><dt className="text-muted">Thương hiệu · danh mục sản phẩm</dt><dd className="mt-1">{selected.brandName} · {selected.categoryName}</dd></div><div><dt className="text-muted">Kích cỡ · chất liệu · tình trạng</dt><dd className="mt-1">{[selected.size, selected.material, `${selected.conditionPercentage}%`].filter(Boolean).join(' · ')}</dd></div></dl><p className="mt-4 border-t border-border pt-3 text-sm text-muted">Kiểm định: {selected.inspectionNotes}</p></div>}
        </Card>
        <Card className="!bg-white" title="Giá mua và giá bán dự kiến">
          <p className="mb-4 rounded-xl bg-brand-pink-surface p-3 text-sm text-text-secondary">{configUnavailable ? 'Không thể tải cấu hình tự duyệt. Kết quả xét duyệt sẽ được xác định khi gửi phiếu.' : !approvalConfig ? 'Đang tải cấu hình tự duyệt…' : approvalConfig.enabled && approvalConfig.threshold !== null ? `Ngưỡng tự duyệt hiện tại: ${formatCurrency(approvalConfig.threshold)}. Cấu hình có thể thay đổi trước khi gửi phiếu.` : 'Tính năng tự duyệt đang tắt. Mọi phiếu mua đứt đều yêu cầu quản lý duyệt.'}</p>
          <div className="grid gap-4 sm:grid-cols-2"><MoneyInput label="Giá mua / giá vốn (₫)" value={purchasePrice} onChange={setPurchasePrice} /><MoneyInput label="Giá bán dự kiến (₫)" value={listedPrice} onChange={setListedPrice} error={priceBelowCost ? 'Giá bán dự kiến phải lớn hơn hoặc bằng giá mua.' : undefined} /></div>
          {validMoney(purchasePrice) && <dl className="mt-4 divide-y divide-border rounded-xl border border-border bg-paper px-4"><div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><dt className="text-text-secondary">Số tiền đề nghị mua</dt><dd className="font-bold text-brand-highlight">{formatCurrency(moneyAmount(purchasePrice))}</dd></div>{hasValidPrices && <><div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><dt className="text-text-secondary">Chênh lệch dự kiến trước chi phí</dt><dd className={`font-bold ${expectedMargin !== null && expectedMargin < 0 ? 'text-state-danger' : 'text-state-success-strong'}`}>{formatCurrency(expectedMargin ?? 0)}</dd></div><div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><dt className="text-text-secondary">Tỷ lệ chênh lệch trên giá bán dự kiến</dt><dd className="font-semibold text-brand-ink">{expectedMargin !== null ? `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(expectedMargin / moneyAmount(listedPrice) * 100)}%` : '—'}</dd></div></>}</dl>}
          {hasValidPrices && <p className="mt-3 text-xs text-muted">Chênh lệch chỉ là ước tính theo giá bán dự kiến, chưa trừ chi phí vận hành và chưa phải lợi nhuận thực tế.</p>}
        </Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5"><p className="max-w-xl text-sm text-muted">Sau khi gửi, hệ thống xét duyệt theo cấu hình. Sản phẩm được nhập kho và ghi giá vốn khi nhân viên xác nhận đã chi tiền.</p><Button type="button" onClick={() => goToStep(2)} disabled={!selected || !canSubmitPrices}>Tiếp tục xem lại phiếu</Button></div>
        </> : <>
          <Card className="!bg-white" title="Xem lại phiếu mua đứt">
            {selected && <dl className="grid gap-x-8 gap-y-4 rounded-xl bg-paper p-4 text-sm sm:grid-cols-2"><div><dt className="text-muted">Khách hàng</dt><dd className="mt-1 font-semibold text-brand-ink">{selected.customerName}</dd></div><div><dt className="text-muted">Sản phẩm</dt><dd className="mt-1 font-semibold text-brand-ink">{selected.name} · {selected.size}</dd></div><div><dt className="text-muted">Thương hiệu · danh mục sản phẩm</dt><dd className="mt-1">{selected.brandName} · {selected.categoryName}</dd></div><div><dt className="text-muted">Tình trạng</dt><dd className="mt-1">{selected.conditionPercentage}%</dd></div><div><dt className="text-muted">Giá mua đề nghị / giá vốn</dt><dd className="mt-1 font-bold text-brand-highlight">{hasValidPrices ? formatCurrency(moneyAmount(purchasePrice)) : '—'}</dd></div><div><dt className="text-muted">Giá bán dự kiến</dt><dd className="mt-1 font-semibold">{hasValidPrices ? formatCurrency(moneyAmount(listedPrice)) : '—'}</dd></div><div className="sm:col-span-2"><dt className="text-muted">Chênh lệch dự kiến trước chi phí</dt><dd className={`mt-1 font-bold ${expectedMargin !== null && expectedMargin < 0 ? 'text-state-danger' : 'text-state-success-strong'}`}>{expectedMargin !== null ? formatCurrency(expectedMargin) : '—'}</dd></div></dl>}
          </Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5"><Button type="button" variant="outline" onClick={() => goToStep(1)}>Quay lại chỉnh giá</Button><Button type="submit" loading={busy} disabled={!selected || !canSubmitPrices}>Gửi phiếu</Button></div>
        </>}
      </fieldset>
    </form>}
  </div>;
}
