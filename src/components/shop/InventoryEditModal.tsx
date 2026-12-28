import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Button, InlineError, Input, Modal } from '@/components/shared';
import { CatalogTextCombobox } from '@/components/shop/catalog/CatalogCombobox';
import { LocationCombobox } from '@/components/shop/inventory/LocationCombobox';
import {
  inventoryApi,
  type InventoryImage,
  type InventoryLocation,
  type InventoryProduct,
} from '@/api/inventory';
import { storageApi } from '@/api/storageApi';

const MAX_PRODUCT_IMAGES = 10;
const MAX_IMAGE_SIZE_MB = 10;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface EditableProductImage {
  key: string;
  id?: string;
  url: string;
}

function toEditableImages(images?: InventoryImage[]): EditableProductImage[] {
  return (images ?? []).map((img) => ({
    key: img.id,
    id: img.id,
    url: img.url,
  }));
}

export function InventoryEditModal({ product, images, locations, canEditDetails, canEditLocation, canOffer, onClose, onUpdated, onStale, onLocationCreated }: {
  product: InventoryProduct;
  images?: InventoryImage[];
  locations: InventoryLocation[];
  canEditDetails: boolean;
  canEditLocation: boolean;
  canOffer: boolean;
  onClose: () => void;
  onUpdated: (product: InventoryProduct, images?: InventoryImage[]) => void;
  onStale: () => void;
  onLocationCreated?: (location: InventoryLocation) => void;
}) {
  const [current, setCurrent] = useState(product);
  const [name, setName] = useState(product.name);
  const [size, setSize] = useState(product.size);
  const [color, setColor] = useState(product.color ?? '');
  const [material, setMaterial] = useState(product.material ?? '');
  const [description, setDescription] = useState(product.description ?? '');
  const [condition, setCondition] = useState(String(product.conditionPercentage));
  const [location, setLocation] = useState(product.location?.id ?? '');
  const [savedImages, setSavedImages] = useState<EditableProductImage[]>(() => toEditableImages(images));
  const [editableImages, setEditableImages] = useState<EditableProductImage[]>(() => toEditableImages(images));
  const [uploadingImages, setUploadingImages] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [imageError, setImageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<'discard' | 'offer' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detailsChanged = color.trim() !== (current.color ?? '') || material.trim() !== (current.material ?? '') || name.trim() !== current.name || size.trim() !== current.size || description.trim() !== (current.description ?? '') || Number(condition) !== current.conditionPercentage;
  const imagesChanged = editableImages.length !== savedImages.length || editableImages.some((img, index) => img.id !== savedImages[index]?.id || img.url !== savedImages[index]?.url);
  const locationChanged = Boolean(location && location !== current.location?.id);
  const closeEditor = () => {
    if (uploadingImages) return;
    if ((canEditDetails && (detailsChanged || imagesChanged)) || (canEditLocation && locationChanged)) {
      setConfirmAction('discard');
      return;
    }
    onClose();
  };

  function handleSaveError(caught: unknown) {
    const problem = caught as { response?: { status?: number; data?: { title?: string; detail?: string; code?: string } } };
    if (problem.response?.status === 409 && problem.response.data?.code === 'INVENTORY.CONFLICT') {
      setStale(true); onStale();
      setError('Không thể lưu do dữ liệu hoặc trạng thái đã thay đổi. Hãy đóng hộp thoại, kiểm tra lại sản phẩm và mở lại để tiếp tục.');
    } else {
      setError(
        problem.response?.status === 403
          ? 'Tài khoản không có quyền thực hiện thao tác này.'
          : problem.response?.data?.detail || problem.response?.data?.title || 'Không thể lưu. Vui lòng thử lại.',
      );
    }
  }

  async function save(operation: () => Promise<InventoryProduct>, success: string) {
    if (busy || uploadingImages || stale) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const updated = await operation();
      setCurrent(updated);
      onUpdated(updated);
      setMessage(success);
    } catch (caught) {
      handleSaveError(caught);
    } finally { setBusy(false); }
  }

  const saveDetails = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !size.trim() || condition === '' || !Number.isInteger(Number(condition)) || Number(condition) < 0 || Number(condition) > 100) {
      setError('Nhập tên, kích thước và tình trạng từ 0 đến 100%.'); return;
    }
    void save(() => inventoryApi.changeDetails(current.id, current.version, name.trim(), size.trim(), description.trim(), Number(condition),
      current.sourceType === 'StoreOwned' ? { color: color.trim(), material: material.trim() } : undefined), 'Đã lưu thông tin sản phẩm.');
  };

  async function handleSelectImages(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length || busy || uploadingImages || stale) return;
    const problems: string[] = [];
    const valid: File[] = [];

    for (const file of files) {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type) || file.size <= 0) {
        problems.push(`${file.name} không đúng định dạng (chỉ nhận JPG, PNG, WEBP).`);
      } else if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        problems.push(`${file.name} vượt quá ${MAX_IMAGE_SIZE_MB} MB.`);
      } else {
        valid.push(file);
      }
    }

    const available = MAX_PRODUCT_IMAGES - editableImages.length;
    if (valid.length > available) {
      problems.push(`Chỉ được tối đa ${MAX_PRODUCT_IMAGES} ảnh cho mỗi sản phẩm.`);
    }

    const toUpload = available > 0 ? valid.slice(0, available) : [];
    if (!toUpload.length) {
      setImageError(problems.join(' '));
      return;
    }

    setUploadingImages(true);
    setImageError('');
    setError('');
    setMessage('');

    const uploaded: EditableProductImage[] = [];
    for (let i = 0; i < toUpload.length; i++) {
      const file = toUpload[i];
      try {
        const res = await storageApi.uploadImage(file, 'products');
        if (res.url) {
          uploaded.push({
            key: res.id || `${res.url}-${Date.now()}-${i}`,
            url: res.url,
          });
        }
      } catch (caught) {
        const problem = caught as { response?: { data?: { detail?: string; title?: string } } };
        const reason = problem.response?.data?.detail || problem.response?.data?.title || 'tải lên thất bại';
        problems.push(`${file.name} (${reason}).`);
      }
    }

    if (uploaded.length > 0) {
      setEditableImages((prev) => [...prev, ...uploaded]);
    }
    if (problems.length > 0) {
      setImageError(problems.join(' '));
    }
    setUploadingImages(false);
  }

  const handleDropImages = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (busy || uploadingImages || stale) return;
    void handleSelectImages(event.dataTransfer.files);
  };

  const removeImage = (indexToRemove: number) => {
    setImageError('');
    setEditableImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const setCoverImage = (indexToCover: number) => {
    if (indexToCover <= 0 || indexToCover >= editableImages.length) return;
    setImageError('');
    setEditableImages((prev) => [prev[indexToCover], ...prev.filter((_, idx) => idx !== indexToCover)]);
  };

  async function saveImages(event: FormEvent) {
    event.preventDefault();
    if (busy || uploadingImages || stale || !imagesChanged) return;
    setBusy(true); setError(''); setMessage(''); setImageError('');
    try {
      const payload = editableImages.map((img) => (img.id ? { id: img.id } : { url: img.url }));
      const result = await inventoryApi.changeImages(current.id, current.version, payload);
      setCurrent(result.product);
      const persisted = toEditableImages(result.images);
      setSavedImages(persisted);
      setEditableImages(persisted);
      onUpdated(result.product, result.images);
      setMessage('Đã lưu hình ảnh sản phẩm.');
    } catch (caught) {
      handleSaveError(caught);
    } finally {
      setBusy(false);
    }
  }

  return <Modal open onClose={closeEditor} title="Chỉnh sửa sản phẩm" description={`${current.barcode} · Lưu riêng từng phần để cập nhật thông tin, hình ảnh hoặc vị trí.`} error={error} disabled={busy || uploadingImages} className="max-w-4xl">
    <div className="space-y-6">
      {message && <p role="status" className="rounded-control bg-state-success/10 p-3 text-sm text-state-success">{message}</p>}
      {canEditDetails && <form onSubmit={saveDetails} className="space-y-4">
        <h3 className="font-semibold text-brand-ink">Thông tin sản phẩm</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Tên sản phẩm" required maxLength={200} value={name} onChange={event => setName(event.target.value)} />
          <CatalogTextCombobox type="sizes" label="Kích thước" value={size} onChange={setSize} />
          {current.sourceType === 'StoreOwned' && <>
            <Input label="Màu sắc" maxLength={100} value={color} onChange={event => setColor(event.target.value)} />
            <CatalogTextCombobox type="materials" label="Chất liệu" value={material} onChange={setMaterial} />
          </>}
          <Input label="Tình trạng (%)" type="number" required min={0} max={100} step={1} value={condition} onChange={event => setCondition(event.target.value)} />
        </div>
        <label className="block text-sm font-medium text-text-primary">Mô tả<textarea value={description} maxLength={2000} rows={3} onChange={event => setDescription(event.target.value)} className="mt-1.5 w-full rounded-control border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight" /></label>
        <Button type="submit" disabled={!detailsChanged || uploadingImages || stale} loading={busy}>Lưu thông tin</Button>
      </form>}
      {canEditDetails && <form onSubmit={saveImages} className="space-y-3 border-t border-border pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold text-brand-ink">Hình ảnh sản phẩm</h3>
          <span className="text-xs font-semibold text-text-secondary" role="status">{editableImages.length}/{MAX_PRODUCT_IMAGES} ảnh</span>
        </div>
        <p className="text-xs text-text-secondary">
          JPG, PNG hoặc WEBP, tối đa {MAX_IMAGE_SIZE_MB} MB/ảnh. Ảnh đầu tiên là ảnh bìa hiển thị trong kho và danh mục.
        </p>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy && !uploadingImages && !stale) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDropImages}
          className={`space-y-3 rounded-xl border border-dashed p-3 transition-colors ${
            dragActive ? 'border-brand-pink bg-brand-pink-surface/50' : 'border-border bg-paper'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              disabled={busy || uploadingImages || stale || editableImages.length >= MAX_PRODUCT_IMAGES}
              tabIndex={-1}
              aria-label="Tải ảnh sản phẩm"
              className="hidden"
              onChange={(event) => {
                const picked = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = '';
                void handleSelectImages(picked);
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || uploadingImages || stale || editableImages.length >= MAX_PRODUCT_IMAGES}
              loading={uploadingImages}
              startIcon={<ImagePlus size={16} aria-hidden="true" />}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingImages ? 'Đang tải ảnh…' : 'Tải ảnh lên'}
            </Button>
            <span className="text-xs text-muted">
              {editableImages.length >= MAX_PRODUCT_IMAGES
                ? 'Đã đạt số lượng ảnh tối đa.'
                : 'Chọn ảnh từ thiết bị hoặc kéo thả vào đây.'}
            </span>
          </div>
          {editableImages.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {editableImages.map((img, index) => (
                <li key={img.key} className="relative min-w-0 text-center">
                  <img
                    src={img.url}
                    alt={`${current.name} - ảnh ${index + 1}`}
                    className="aspect-square w-full rounded-xl border border-brand-border-soft bg-surface-dashboard object-cover"
                  />
                  <button
                    type="button"
                    disabled={busy || uploadingImages || stale}
                    aria-label={`Xóa ảnh ${index + 1}`}
                    onClick={() => removeImage(index)}
                    className="absolute right-1.5 top-1.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-state-danger shadow-sm transition hover:bg-state-danger-soft disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                  {index === 0 ? (
                    <span className="mt-1 block py-1 text-xs font-semibold text-brand-highlight">Ảnh bìa</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || uploadingImages || stale}
                      aria-label={`Đặt ảnh ${index + 1} làm ảnh bìa`}
                      onClick={() => setCoverImage(index)}
                      className="mt-1 cursor-pointer rounded-md px-1.5 py-1 text-xs font-semibold text-muted transition hover:text-brand-highlight hover:underline disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      Đặt làm bìa
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-xs text-text-secondary">Sản phẩm chưa có ảnh. Hãy tải ảnh lên để hiển thị rõ hơn.</p>
          )}
        </div>
        {imageError && <div role="alert"><InlineError>{imageError}</InlineError></div>}
        <Button type="submit" disabled={!imagesChanged || uploadingImages || stale} loading={busy}>Lưu hình ảnh</Button>
      </form>}
      {canEditLocation && <form className="space-y-3 border-t border-border pt-5" onSubmit={event => { event.preventDefault(); if (location && location !== current.location?.id) void save(() => inventoryApi.changeLocation(current.id, current.version, location), 'Đã cập nhật vị trí kho.'); }}>
        <h3 className="font-semibold text-brand-ink">Sắp xếp vị trí kho</h3>
        <p className="text-sm text-text-secondary">Vị trí hiện tại: {current.location ? `${current.location.code} — ${current.location.name}` : 'Chưa xếp'}</p>
        <LocationCombobox label="Vị trí mới" value={location} onChange={setLocation} placeholder="Chọn vị trí" locations={locations}
          onCreated={onLocationCreated && (place => { onLocationCreated(place); setLocation(place.id); })} />
        {locations.length === 0 && <p className="text-xs text-text-secondary">Chưa có vị trí hoạt động. Liên hệ quản lý để thêm vị trí.</p>}
        <Button type="submit" variant="outline" disabled={!location || location === current.location?.id || uploadingImages || stale} loading={busy}>Lưu vị trí</Button>
      </form>}
      <section className="space-y-3 border-t border-border pt-5">
        <h3 className="font-semibold text-brand-ink">Trạng thái bán</h3>
        <p className="text-sm text-text-secondary">Hiện tại: {current.status === 'PendingProcessing' ? 'Chờ xử lý' : current.status === 'OnSale' ? 'Đang bán' : current.status}</p>
        {current.status === 'PendingProcessing' && current.approvalStatus !== 'Rejected' && canOffer && <Button variant="outline" disabled={stale || uploadingImages || !current.location} loading={busy} onClick={() => setConfirmAction('offer')}>Đưa lên bán</Button>}
        <p className="text-xs leading-5 text-text-secondary">Cần xếp vị trí và có nguồn hàng hợp lệ trước khi đưa lên bán; không cần quản lý duyệt kho. Trạng thái đã bán hoặc đã trả được cập nhật qua nghiệp vụ tương ứng.</p>
      </section>
      {current.sourceType === 'Consignment' && <p className="text-xs leading-5 text-text-secondary">Giá ký gửi vẫn theo thỏa thuận. Hợp đồng đã tạo không tự thay đổi khi sửa thông tin trong kho.</p>}
    </div>
    <Modal
      open={confirmAction !== null}
      onClose={() => setConfirmAction(null)}
      disabled={busy}
      className="max-w-md"
      title={confirmAction === 'discard' ? 'Bỏ thay đổi chưa lưu?' : 'Xác nhận đưa lên bán'}
      footer={<>
        <Button variant="outline" onClick={() => setConfirmAction(null)} disabled={busy}>Quay lại</Button>
        <Button
          variant={confirmAction === 'discard' ? 'danger' : 'primary'}
          loading={busy}
          onClick={() => {
            if (confirmAction === 'discard') {
              setConfirmAction(null);
              onClose();
            } else {
              setConfirmAction(null);
              void save(() => inventoryApi.offer(current.id, current.version), 'Sản phẩm đã được đưa lên bán.');
            }
          }}
        >
          {confirmAction === 'discard' ? 'Bỏ thay đổi' : 'Đưa lên bán'}
        </Button>
      </>}
    >
      <p className="text-sm text-text-secondary">
        {confirmAction === 'discard'
          ? 'Bạn có thay đổi thông tin, hình ảnh hoặc vị trí chưa lưu. Đóng hộp thoại sẽ hủy các thay đổi này.'
          : `Đưa sản phẩm "${current.name}" (${current.barcode}) lên bán tại quầy?`}
      </p>
    </Modal>
  </Modal>;
}
