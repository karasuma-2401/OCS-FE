import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { inventoryApi, type InventoryLocation, type InventoryProduct, type StoreItem, type StoreOptions, type StockCountItem } from '@/api/inventory';
import { Button, Combobox, ImagePicker, Input, Modal, Skeleton } from '@/components/shared';
import { ContractMoneyInput } from '@/components/shop/ContractMoneyInput';
import { inventoryErrorText } from './inventoryHelpers';
import { downloadCount, downloadTemplate, parseWorkbook } from './storeWorkbook';

function readImage(file: File) {
  return new Promise<{ contentType: string; data: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc ảnh.'));
    reader.onload = () => resolve({ contentType: file.type, data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  });
}

/** Giữ cùng lưới và chiều cao với form để nội dung không nhảy khi tải xong. */
function StoreIntakeSkeleton({ excel }: { excel: boolean }) {
  const input = (key: number | string) => <div key={key} className="flex flex-col gap-2">
    <div className="flex h-[18px] items-center"><Skeleton className="h-3 w-28" /></div>
    <Skeleton className="h-[43px] w-full rounded-control" />
  </div>;
  const combobox = (key: number | string) => <div key={key}>
    <div className="mb-1.5 flex h-4 items-center"><Skeleton className="h-3 w-24" /></div>
    <Skeleton className="h-[42px] w-full rounded-xl" />
  </div>;
  return <div role="status" aria-busy="true">
    <span className="sr-only">Đang tải danh mục sản phẩm…</span>
    {excel ? <div aria-hidden="true" className="space-y-3">
      <Skeleton className="h-11 w-36 rounded-control" />
      <Skeleton className="h-4 w-full" />
      {input('file')}
    </div> : <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2">
      {[0, 1].map(input)}
      {[2, 3].map(combobox)}
      {[4, 5, 6, 7].map(input)}
      {[8, 9].map(combobox)}
      {combobox('location')}
      {input('description')}
      <div className="sm:col-span-2">
        <div className="mb-1.5 flex h-4 items-center"><Skeleton className="h-3 w-28" /></div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-paper p-3">
          <Skeleton className="h-9 w-28 rounded-control" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
      </div>
    </div>}
  </div>;
}

type IntakeProps = {
  locations: InventoryLocation[];
  canOffer: boolean;
  onClose: () => void;
  onCreated: (items: InventoryProduct[]) => void;
};

export function StoreIntakeModal({ locations, canOffer, onClose, onCreated }: IntakeProps) {
  const [options, setOptions] = useState<StoreOptions>();
  const [batch, setBatch] = useState<StoreItem[]>([]);
  const [excel, setExcel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [purchasePrice, setPurchasePrice] = useState<number | null>(null);
  const [listedPrice, setListedPrice] = useState<number | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'category' | 'brand' | 'cost' | 'price' | 'location', string>>>({});
  const formId = useId();
  const [requestId] = useState(() => crypto.randomUUID());
  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.storeOptions(controller.signal).then(setOptions).catch(e => {
      if (!controller.signal.aborted) setError(inventoryErrorText(e));
    });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !options) return;
    const offer = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'offer';
    if (!excel) {
      const missing = {
        ...(!categoryId && { category: 'Chọn danh mục.' }),
        ...(!brandId && { brand: 'Chọn thương hiệu.' }),
        ...(purchasePrice === null && { cost: 'Nhập giá vốn.' }),
        ...(!listedPrice && { price: 'Giá bán phải lớn hơn 0.' }),
        ...(offer && !locationId && { location: 'Chọn vị trí kho trước khi mở bán.' }),
      };
      setFieldErrors(missing);
      const [first] = Object.keys(missing);
      if (first) {
        setError('');
        document.getElementById(`${formId}-${first}`)?.focus();
        return;
      }
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    try {
      let items = batch;
      if (!excel) {
        if (files.reduce((total, file) => total + file.size, 0) * Number(value('quantity')) > 8 * 1024 * 1024)
          throw new Error('Tổng ảnh sau khi nhân số lượng không được vượt quá 8 MB.');
        items = [{
          name: value('name'), size: value('size'), color: value('color'), material: value('material'),
          description: value('description'), categoryId, brandId,
          conditionPercentage: Number(value('condition')), locationId: locationId || null,
          purchasePrice: purchasePrice ?? 0, listedPrice: listedPrice ?? 0, quantity: Number(value('quantity')),
          images: await Promise.all(files.map(readImage)),
        }];
      }
      if (offer && items.some(item => !item.locationId)) throw new Error('Chọn vị trí kho cho từng món trước khi mở bán.');
      onCreated(await inventoryApi.intake(requestId, items, offer));
    } catch (e) {
      setError(e instanceof Error && !('response' in e) ? e.message : inventoryErrorText(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <Modal open title="Thêm hàng cửa hàng" description="Mỗi món được cấp một barcode riêng. Giá vốn không tạo phiếu chi."
    onClose={onClose} disabled={busy} error={error} className="max-w-3xl"
    footer={<>
      <Button variant="outline" disabled={busy} onClick={onClose}>Đóng</Button>
      <Button type="submit" form={formId} variant={canOffer ? 'outline' : 'primary'} disabled={busy || !options || (excel && !batch.length)}>Lưu vào kho</Button>
      {canOffer && <Button type="submit" form={formId} value="offer" disabled={busy || !options || (excel && !batch.length)}>Lưu và đưa lên bán</Button>}
    </>}>
    <form id={formId} onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={excel ? 'outline' : 'primary'} disabled={busy} onClick={() => { setExcel(false); setError(''); }}>Nhập trực tiếp</Button>
        <Button variant={excel ? 'excel' : 'outline'} disabled={busy} onClick={() => { setExcel(true); setError(''); }} className={!excel ? 'border-excel-border text-excel enabled:hover:border-excel enabled:hover:bg-excel-surface focus-visible:outline-excel' : undefined}>Nhập Excel</Button>
      </div>
      {!options ? !error && <StoreIntakeSkeleton excel={excel} /> : <>
        <fieldset disabled={excel || busy} className={excel ? 'hidden' : 'grid gap-4 sm:grid-cols-2'}>
          <Input label="Tên sản phẩm" name="name" required maxLength={200} />
          <Input label="Kích thước" name="size" required maxLength={30} />
          <Combobox id={`${formId}-category`} label="Danh mục" value={categoryId} placeholder="Chọn danh mục" error={fieldErrors.category}
            onChange={id => { setCategoryId(id); setFieldErrors(current => ({ ...current, category: undefined })); }}
            options={options.categories.map(c => ({ value: c.id, label: c.name }))} />
          <Combobox id={`${formId}-brand`} label="Thương hiệu" value={brandId} placeholder="Chọn thương hiệu" error={fieldErrors.brand}
            onChange={id => { setBrandId(id); setFieldErrors(current => ({ ...current, brand: undefined })); }}
            options={options.brands.map(b => ({ value: b.id, label: b.name }))} />
          <Input label="Màu sắc" name="color" maxLength={100} />
          <Input label="Chất liệu" name="material" maxLength={100} />
          <Input label="Độ mới (%)" name="condition" type="number" min={0} max={100} defaultValue={100} required />
          <Input label="Số lượng" name="quantity" type="number" min={1} max={100} defaultValue={1} required />
          <ContractMoneyInput id={`${formId}-cost`} label="Giá vốn mỗi món (đ)" placeholder="Nhập giá vốn" required value={purchasePrice} error={fieldErrors.cost}
            onChange={amount => { setPurchasePrice(amount); setFieldErrors(current => ({ ...current, cost: undefined })); }} />
          <ContractMoneyInput id={`${formId}-price`} label="Giá bán mỗi món (đ)" placeholder="Nhập giá bán" required value={listedPrice} error={fieldErrors.price}
            onChange={amount => { setListedPrice(amount); setFieldErrors(current => ({ ...current, price: undefined })); }} />
          <Combobox id={`${formId}-location`} label="Vị trí kho" value={locationId} error={fieldErrors.location}
            onChange={id => { setLocationId(id); setFieldErrors(current => ({ ...current, location: undefined })); }}
            options={[{ value: '', label: 'Chưa xếp vị trí' }, ...locations.map(l => ({ value: l.id, label: `${l.code} — ${l.name}` }))]} />
          <Input label="Mô tả" name="description" maxLength={2000} />
          <ImagePicker className="sm:col-span-2" label="Ảnh sản phẩm" value={files} onChange={setFiles} disabled={busy}
            helperText="JPEG hoặc PNG, tối đa 2 MB/ảnh và 8 MB cho cả lô." />
        </fieldset>
        {excel && <section className="space-y-3">
          <Button variant="excel" onClick={() => downloadTemplate(options, locations)}>Tải mẫu Excel</Button>
          <p className="text-sm text-muted">Điền 8 cột đầu của mẫu. Đối chiếu tên thương hiệu, danh mục và mã vị trí ở trang thứ hai. Tối đa 100 món.</p>
          <Input label="Tệp nhập hàng" type="file" accept=".xlsx" disabled={busy}
            onChange={async e => {
              const file = e.target.files?.[0];
              setBatch([]); setError('');
              if (!file) return;
              setBusy(true);
              try { setBatch(parseWorkbook(await file.arrayBuffer(), options, locations)); }
              catch (err) { setError(err instanceof Error ? err.message : 'Không đọc được tệp.'); }
              finally { setBusy(false); }
            }} />
          {!!batch.length && <div className="max-h-52 overflow-auto rounded-xl border border-border p-3 text-sm">
            <strong>{batch.reduce((n, item) => n + item.quantity, 0)} món</strong>
            {batch.map((item, i) => <p key={i}>{item.quantity} × {item.name} · {item.size} · Giá bán {item.listedPrice.toLocaleString('vi-VN')} đ</p>)}
          </div>}
        </section>}
      </>}
    </form>
  </Modal>;
}

export function StockCountModal({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<StockCountItem[]>();
  const [seen, setSeen] = useState(new Set<string>());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    inventoryApi.stockCount(controller.signal).then(setItems).catch(e => {
      if (!controller.signal.aborted) setError(inventoryErrorText(e));
    });
    return () => controller.abort();
  }, []);
  const missing = items?.filter(item => !seen.has(item.barcode)) ?? [];
  const extra = [...seen].filter(code => !items?.some(item => item.barcode === code));
  return <Modal open title="Kiểm kê hàng cửa hàng" onClose={onClose} error={error}
    description="Đối chiếu với kho tại lúc mở cửa sổ. Xuất kết quả trước khi đóng. Kiểm kê không tự thay đổi tồn kho.">
    {items && <div className="space-y-4">
      <form className="flex items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const input = event.currentTarget.elements.namedItem('barcode') as HTMLInputElement;
        const code = input.value.trim();
        if (!code) return;
        const item = items.find(x => x.barcode === code);
        setNotice(seen.has(code) ? 'Đã quét mã này.' : item?.name ?? 'Mã ngoài danh sách kiểm kê.');
        setSeen(prev => new Set(prev).add(code));
        input.value = ''; input.focus();
      }}>
        <Input autoFocus name="barcode" label="Quét hoặc nhập barcode" required maxLength={100} />
        <Button type="submit">Ghi nhận</Button>
      </form>
      <p role="status">{notice}</p>
      <strong>Đã khớp {items.length - missing.length}/{items.length} · Ngoài danh sách {extra.length}</strong>
      <div className="max-h-60 overflow-auto text-sm">
        {extra.map(code => <p key={code} className="text-red-700">Ngoài danh sách · {code}</p>)}
        {missing.map(item => <p key={item.id}>Chưa quét · {item.location ?? 'Chưa xếp'} · {item.name} · {item.barcode}</p>)}
      </div>
      <Button variant="excel" onClick={() => downloadCount([
        ...items.map(x => [x.barcode, x.name, x.location ?? '', seen.has(x.barcode) ? 'Đã khớp' : 'Chưa quét']),
        ...extra.map(code => [code, '', '', 'Ngoài danh sách']),
      ])}>Xuất kết quả Excel</Button>
    </div>}
  </Modal>;
}
