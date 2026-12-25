import { useEffect, useRef, useState, type FormEvent } from 'react';
import { inventoryApi, type InventoryLocation, type InventoryProduct, type StoreItem, type StoreOptions, type StockCountItem } from '@/api/inventory';
import { Button, Input, Modal, SkeletonLoading } from '@/components/shared';
import { inventoryErrorText } from './inventoryHelpers';
import { downloadCount, downloadTemplate, parseWorkbook } from './storeWorkbook';

const selectStyle = 'mt-1 block w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm';
const fieldStyle = 'text-sm font-semibold text-brand-ink';

function readImage(file: File) {
  return new Promise<{ contentType: string; data: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc ảnh.'));
    reader.onload = () => resolve({ contentType: file.type, data: String(reader.result).split(',')[1] });
    reader.readAsDataURL(file);
  });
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
    submitting.current = true;
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    const offer = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'offer';
    try {
      let items = batch;
      if (!excel) {
        const files = form.getAll('images').filter((f): f is File => f instanceof File && f.size > 0);
        if (files.length > 5 || files.some(file => file.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)))
          throw new Error('Chọn tối đa 5 ảnh JPEG hoặc PNG, mỗi ảnh không quá 2 MB.');
        if (files.reduce((total, file) => total + file.size, 0) * Number(value('quantity')) > 8 * 1024 * 1024)
          throw new Error('Tổng ảnh sau khi nhân số lượng không được vượt quá 8 MB.');
        items = [{
          name: value('name'), size: value('size'), color: value('color'), material: value('material'),
          description: value('description'), categoryId: value('category'), brandId: value('brand'),
          conditionPercentage: Number(value('condition')), locationId: value('location') || null,
          purchasePrice: Number(value('cost')), listedPrice: Number(value('price')), quantity: Number(value('quantity')),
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
    onClose={onClose} disabled={busy} error={error} className="max-w-3xl">
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={excel ? 'outline' : 'primary'} disabled={busy} onClick={() => { setExcel(false); setError(''); }}>Nhập trực tiếp</Button>
        <Button variant={excel ? 'excel' : 'outline'} disabled={busy} onClick={() => { setExcel(true); setError(''); }} className={!excel ? 'border-excel-border text-excel enabled:hover:border-excel enabled:hover:bg-excel-surface focus-visible:outline-excel' : undefined}>Nhập Excel</Button>
      </div>
      {!options ? !error && <SkeletonLoading variant="cards" count={2} label="Đang tải danh mục sản phẩm…" /> : <>
        <fieldset disabled={excel || busy} className={excel ? 'hidden' : 'grid gap-4 sm:grid-cols-2'}>
          <Input label="Tên sản phẩm" name="name" required maxLength={200} />
          <Input label="Kích thước" name="size" required maxLength={30} />
          <label className={fieldStyle}>Danh mục
            <select name="category" required className={selectStyle}><option value="">Chọn danh mục</option>
              {options.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
          <label className={fieldStyle}>Thương hiệu
            <select name="brand" required className={selectStyle}><option value="">Chọn thương hiệu</option>
              {options.brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
          <Input label="Màu sắc" name="color" maxLength={100} />
          <Input label="Chất liệu" name="material" maxLength={100} />
          <Input label="Độ mới (%)" name="condition" type="number" min={0} max={100} defaultValue={100} required />
          <Input label="Số lượng" name="quantity" type="number" min={1} max={100} defaultValue={1} required />
          <Input label="Giá vốn mỗi món (đ)" name="cost" type="number" min={0} max={Number.MAX_SAFE_INTEGER} required />
          <Input label="Giá bán mỗi món (đ)" name="price" type="number" min={1} max={Number.MAX_SAFE_INTEGER} required />
          <label className={fieldStyle}>Vị trí kho
            <select name="location" className={selectStyle}><option value="">Chưa xếp vị trí</option>
              {locations.map(l => <option key={l.id} value={l.id}>{l.code} · {l.name}</option>)}</select>
          </label>
          <Input label="Mô tả" name="description" maxLength={2000} />
          <label className={fieldStyle + ' sm:col-span-2'}>Ảnh sản phẩm · Ảnh đầu tiên làm ảnh bìa
            <input className={selectStyle} name="images" type="file" multiple accept="image/jpeg,image/png" />
            <span className="text-xs font-normal text-muted">Tối đa 5 ảnh, 2 MB/ảnh và 8 MB cho cả lô.</span>
          </label>
        </fieldset>
        {excel && <section className="space-y-3">
          <Button variant="excel" onClick={() => downloadTemplate(options, locations)}>Tải mẫu Excel</Button>
          <p className="text-sm text-muted">Điền 8 cột đầu của mẫu. Đối chiếu tên thương hiệu, danh mục và mã vị trí ở trang thứ hai. Tối đa 100 món.</p>
          <input aria-label="Chọn tệp nhập hàng" type="file" accept=".xlsx" className={selectStyle} disabled={busy}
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
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" disabled={busy} onClick={onClose}>Đóng</Button>
        <Button type="submit" variant={canOffer ? 'outline' : 'primary'} disabled={busy || !options || (excel && !batch.length)}>Lưu vào kho</Button>
        {canOffer && <Button type="submit" value="offer" disabled={busy || !options || (excel && !batch.length)}>Lưu và đưa lên bán</Button>}
      </div>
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
    description="Đối chiếu với kho tại lúc mở cửa sổ. Xuất kết quả trước khi đóng. Kiểm kê không tự thay đổi tồn kho."
    footer={items && <Button variant="excel" onClick={() => downloadCount([
      ...items.map(x => [x.barcode, x.name, x.location ?? '', seen.has(x.barcode) ? 'Đã khớp' : 'Chưa quét']),
      ...extra.map(code => [code, '', '', 'Ngoài danh sách']),
    ])}>Xuất kết quả Excel</Button>}>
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
        {extra.map(code => <p key={code} className="text-state-danger">Ngoài danh sách · {code}</p>)}
        {missing.map(item => <p key={item.id}>Chưa quét · {item.location ?? 'Chưa xếp'} · {item.name} · {item.barcode}</p>)}
      </div>
    </div>}
  </Modal>;
}
