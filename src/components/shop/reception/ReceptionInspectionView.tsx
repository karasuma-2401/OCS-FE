import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Copy,
  Upload,
  CheckCircle2,
  XCircle,
  FileText,
  AlertTriangle,
  Printer,
  Sparkles,
  ShoppingBag,
  Info,
  Loader2,
  X,
} from 'lucide-react';
import type {
  Appointment,
  ProductInspectionItem,
  ProductInspectionImage,
  ExpiryHandlingType,
  ReceptionContractResult,
} from '@/types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_BRANDS,
  COMMON_MATERIALS,
  COMMON_SIZES,
  REJECTION_REASONS,
  consignmentApi,
} from '@/api/consignmentApi';
import { Modal } from '@/components/shared';

interface ReceptionInspectionViewProps {
  initialAppointment?: Appointment | null;
  onBack: () => void;
  onSuccess: (contract: ReceptionContractResult) => void;
}

export const ReceptionInspectionView: React.FC<ReceptionInspectionViewProps> = ({
  initialAppointment,
  onBack,
  onSuccess,
}) => {
  const isFromAppointment = Boolean(initialAppointment);
  const [customerName, setCustomerName] = useState(
    initialAppointment?.customerName || '',
  );
  const [customerPhone, setCustomerPhone] = useState(
    initialAppointment?.customerPhone || '',
  );
  const [customerEmail, setCustomerEmail] = useState('');
  const [actualItemCount, setActualItemCount] = useState<number>(
    initialAppointment?.estimatedItemCount || 3,
  );
  const [expiryHandling, setExpiryHandling] =
    useState<ExpiryHandlingType>('Return');
  const [receptionNote, setReceptionNote] = useState(
    initialAppointment?.note || '',
  );
  const createEmptyItem = (index: number): ProductInspectionItem => {
    const defaultBrand = DEFAULT_BRANDS[0];
    const defaultCategory = DEFAULT_CATEGORIES[0];
    return {
      id: crypto.randomUUID(),
      name: `Món đồ #${index + 1}`,
      categoryId: defaultCategory.id,
      categoryName: defaultCategory.name,
      brandId: defaultBrand.id,
      brandName: defaultBrand.name,
      brandTier: defaultBrand.tier,
      size: 'M',
      material: 'Cotton',
      conditionPercentage: 85,
      hasLabel: true,
      defectNotes: '',
      approvalStatus: 'Approved',
      rejectionReason: REJECTION_REASONS[0],
      listedPrice: 200000,
      commissionRate: defaultBrand.defaultCommissionRate,
      shopCommissionAmount: (200000 * defaultBrand.defaultCommissionRate) / 100,
      customerPayoutAmount: 200000 - (200000 * defaultBrand.defaultCommissionRate) / 100,
      images: [],
    };
  };

  const [items, setItems] = useState<ProductInspectionItem[]>(() => {
    const initialCount = Math.max(1, initialAppointment?.estimatedItemCount || 3);
    return Array.from({ length: initialCount }, (_, idx) => createEmptyItem(idx));
  });

  const [activeItemId, setActiveItemId] = useState<string>(() => items[0]?.id || '');
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<ReceptionContractResult | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const summary = useMemo(() => {
    const totalCount = items.length;
    const approvedList = items.filter((i) => i.approvalStatus === 'Approved');
    const rejectedList = items.filter((i) => i.approvalStatus === 'Rejected');

    const totalListed = approvedList.reduce((sum, i) => sum + (Number(i.listedPrice) || 0), 0);
    const totalShopCommission = approvedList.reduce((sum, i) => sum + (Number(i.shopCommissionAmount) || 0), 0);
    const totalCustomerPayout = approvedList.reduce((sum, i) => sum + (Number(i.customerPayoutAmount) || 0), 0);

    return {
      totalCount,
      approvedCount: approvedList.length,
      rejectedCount: rejectedList.length,
      totalListed,
      totalShopCommission,
      totalCustomerPayout,
      approvedList,
      rejectedList,
    };
  }, [items]);
  const updateItem = (id: string, updates: Partial<ProductInspectionItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        const next = { ...item, ...updates };
        if (updates.brandId && updates.brandId !== item.brandId) {
          const brandObj = DEFAULT_BRANDS.find((b) => b.id === updates.brandId);
          if (brandObj) {
            next.brandName = brandObj.name;
            next.brandTier = brandObj.tier;
            next.commissionRate = brandObj.defaultCommissionRate;
          }
        }
        const price = Number(next.listedPrice) || 0;
        const rate = Number(next.commissionRate) || 0;
        next.shopCommissionAmount = Math.round((price * rate) / 100);
        next.customerPayoutAmount = Math.max(0, price - next.shopCommissionAmount);

        return next;
      }),
    );
  };
  const handleAddItem = () => {
    const newItem = createEmptyItem(items.length);
    setItems((prev) => [...prev, newItem]);
    setActiveItemId(newItem.id);
  };

  const handleDuplicateItem = (itemToCopy: ProductInspectionItem) => {
    const duplicated: ProductInspectionItem = {
      ...itemToCopy,
      id: crypto.randomUUID(),
      name: `${itemToCopy.name} (Bản sao)`,
      images: [],
    };
    setItems((prev) => [...prev, duplicated]);
    setActiveItemId(duplicated.id);
  };

  const handleRemoveItem = (id: string) => {
    if (uploadingItemId === id) return;
    if (items.length <= 1) {
      alert('Phiếu tiếp nhận phải có ít nhất 1 sản phẩm.');
      return;
    }
    // Gỡ sản phẩm khỏi danh sách tiếp nhận mà không xóa tệp tin trên R2
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (activeItemId === id) {
      const remaining = items.filter((i) => i.id !== id);
      setActiveItemId(remaining[0]?.id || '');
    }
  };
  const handleUploadImage = async (itemId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploadingItemId(itemId);
    setUploadError(null);

    const failedFiles: string[] = [];
    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 10 * 1024 * 1024) {
        failedFiles.push(`${file.name} (vượt quá 10MB)`);
        continue;
      }

      try {
        const res = await consignmentApi.uploadProductImage(file);
        const newImg: ProductInspectionImage = {
          id: res.id,
          previewUrl: res.url,
          isCover: false,
          name: file.name,
          sizeBytes: file.size,
          uploadedUrl: res.url,
        };

        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== itemId) return item;
            const isFirst = item.images.length === 0;
            return {
              ...item,
              images: [...item.images, { ...newImg, isCover: isFirst }],
            };
          }),
        );
        successCount++;
      } catch (err: unknown) {
        const axiosErr = err as { response?: { data?: { detail?: string; title?: string; message?: string } } };
        const reason =
          axiosErr?.response?.data?.detail ||
          axiosErr?.response?.data?.title ||
          axiosErr?.response?.data?.message ||
          'Lỗi khi tải ảnh lên máy chủ';
        failedFiles.push(`${file.name} (${reason})`);
      }
    }

    setUploadingItemId(null);
    event.target.value = '';

    if (failedFiles.length > 0) {
      setUploadError(
        `Đã tải ${successCount} ảnh thành công. Thất bại ${failedFiles.length} ảnh: ${failedFiles.join('; ')}.`,
      );
    }
  };

  const handleRemoveImage = (itemId: string, imgId: string) => {
    // Chỉ gỡ ảnh khỏi sản phẩm, không xóa file vật lý trên R2
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const remaining = it.images.filter((img) => img.id !== imgId);
        if (remaining.length > 0 && !remaining.some((img) => img.isCover)) {
          remaining[0].isCover = true;
        }
        return { ...it, images: remaining };
      }),
    );
  };

  const handleSetCoverImage = (itemId: string, imgId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          images: item.images.map((img) => ({
            ...img,
            isCover: img.id === imgId,
          })),
        };
      }),
    );
  };
  const handleSubmitContract = async () => {
    setValidationError(null);

    if (uploadingItemId) {
      setValidationError('Vui lòng đợi tải ảnh hoàn tất trước khi lập phiếu.');
      return;
    }

    if (!customerName.trim()) {
      setValidationError('Vui lòng nhập họ và tên khách hàng.');
      return;
    }
    if (!customerPhone.trim()) {
      setValidationError('Vui lòng nhập số điện thoại khách hàng.');
      return;
    }
    if (items.length === 0) {
      setValidationError('Phiếu tiếp nhận phải có ít nhất 1 sản phẩm.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        appointmentId: initialAppointment?.id,
        customerInfo: {
          fullName: customerName.trim(),
          phoneNumber: customerPhone.trim(),
          email: customerEmail.trim() || undefined,
        },
        actualItemCount,
        expiryHandling,
        note: receptionNote.trim() || undefined,
        items: items.map((item) => {
          const coverImg = item.images.find((img) => img.isCover);
          const detailImgs = item.images.filter((img) => !img.isCover);
          const orderedImages = coverImg ? [coverImg, ...detailImgs] : item.images;
          const coverUrl = coverImg ? (coverImg.uploadedUrl || coverImg.previewUrl) : undefined;
          const imageUrls = orderedImages.map((img) => img.uploadedUrl || img.previewUrl);

          return {
            name: item.name.trim(),
            categoryId: item.categoryId,
            brandId: item.brandId,
            size: item.size,
            material: item.material,
            conditionPercentage: item.conditionPercentage,
            hasLabel: item.hasLabel,
            defectNotes: item.defectNotes?.trim() || undefined,
            approvalStatus: item.approvalStatus === 'Approved' ? ('Approved' as const) : ('Rejected' as const),
            rejectionReason: item.approvalStatus === 'Rejected' ? item.rejectionReason : undefined,
            listedPrice: item.approvalStatus === 'Approved' ? Number(item.listedPrice) : 0,
            commissionRate: item.approvalStatus === 'Approved' ? Number(item.commissionRate) : 0,
            coverImageUrl: coverUrl,
            imageUrls,
          };
        }),
      };

      const result = await consignmentApi.createReception(payload);
      setCreatedResult(result);
      setPreviewModalOpen(false);
      onSuccess(result);
    } catch {
      setValidationError('Không thể lưu hợp đồng. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount);
  };

  return (
    <div className="w-full space-y-5 pb-16">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-control border border-border/80 bg-paper px-3.5 py-2 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-pink-surface active:scale-95"
          >
            <ArrowLeft size={16} strokeWidth={1.5} /> Quay lại lịch hẹn
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-brand-ink tracking-tight">
              Tiếp nhận và kiểm định sản phẩm
            </h1>
            <p className="text-xs text-muted">
              {isFromAppointment
                ? `Tiếp nhận theo lịch hẹn: ${initialAppointment?.trackingNumber} (${initialAppointment?.customerName})`
                : 'Tiếp nhận khách vãng lai trực tiếp tại quầy'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewModalOpen(true)}
            className="rounded-2xl border border-border bg-surface-default px-4 py-2 text-xs font-bold text-ink shadow-sm transition hover:bg-brand-pink-surface active:scale-95 flex items-center gap-1.5"
          >
            <FileText size={15} /> Xem trước biên bản
          </button>
          <button
            type="button"
            onClick={handleSubmitContract}
            disabled={submitting || uploadingItemId !== null}
            className="rounded-2xl bg-button-pastel px-5 py-2.5 text-xs font-bold text-brand-ink shadow-sm transition enabled:hover:bg-button-pastel-hover enabled:active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
          >
            <Sparkles size={15} /> Lập hợp đồng và Cấp Barcode
          </button>
        </div>
      </div>

      {validationError && (
        <div className="rounded-2xl border border-state-danger-border bg-state-danger-soft p-4 text-xs text-state-danger flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0 text-state-danger-icon" />
          <span>{validationError}</span>
        </div>
      )}


      <div className="rounded-3xl border border-surface-default/80 bg-surface-default/95 backdrop-blur-sm p-6 shadow-sm space-y-4">
        <h3 className="font-extrabold text-ink text-sm flex items-center gap-2">
          <ShoppingBag size={16} className="text-brand-rose" />
          Thông tin khách hàng và Phiếu tiếp nhận
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Họ và tên khách hàng <span className="text-state-danger-icon">*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Số điện thoại <span className="text-state-danger-icon">*</span>
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="VD: 0901234567"
              className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Email (nhận hợp đồng điện tử)
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="khachhang@example.com"
              className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Số lượng đồ thực tế mang đến
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={actualItemCount}
              onChange={(e) => setActualItemCount(Number(e.target.value))}
              className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Phương án xử lý khi hết hạn hợp đồng (60 ngày)
            </label>
            <div className="flex items-center gap-4 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink">
                <input
                  type="radio"
                  name="expiryHandling"
                  value="Return"
                  checked={expiryHandling === 'Return'}
                  onChange={() => setExpiryHandling('Return')}
                  className="accent-brand-rose"
                />
                Nhận lại đồ (Cửa hàng liên hệ hoàn trả)
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink">
                <input
                  type="radio"
                  name="expiryHandling"
                  value="Donate"
                  checked={expiryHandling === 'Donate'}
                  onChange={() => setExpiryHandling('Donate')}
                  className="accent-brand-rose"
                />
                Quyên góp từ thiện (Ủng hộ quỹ bảo trợ)
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink mb-1">
              Ghi chú tiếp nhận
            </label>
            <input
              type="text"
              value={receptionNote}
              onChange={(e) => setReceptionNote(e.target.value)}
              placeholder="Ghi chú thêm về yêu cầu của khách hoặc phụ kiện kèm theo..."
              className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
            />
          </div>
        </div>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-ink text-sm">
              Danh sách món đồ ({items.length})
            </h3>
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-rose hover:text-brand-rose-strong transition"
            >
              <Plus size={14} /> Thêm món mới
            </button>
          </div>

          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {items.map((item, index) => {
              const isSelected = item.id === activeItemId;
              const isApproved = item.approvalStatus === 'Approved';

              return (
                <div
                  key={item.id}
                  onClick={() => setActiveItemId(item.id)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition-all shadow-sm ${isSelected
                      ? 'border-brand-pink bg-brand-pink-surface ring-2 ring-brand-pink-light'
                      : 'border-surface-default/80 bg-surface-default/95 hover:bg-brand-pink-surface/40'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                        Món #{index + 1}
                      </span>
                      <h4 className="text-xs font-extrabold text-ink line-clamp-1">
                        {item.name || `Món đồ #${index + 1}`}
                      </h4>
                      <p className="text-[11px] text-muted mt-0.5">
                        {item.brandName} • Size {item.size} • Độ mới {item.conditionPercentage}%
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {isApproved ? (
                        <span className="inline-block rounded-full bg-state-success-muted px-2 py-0.5 text-[10px] font-bold text-state-success">
                          Nhận ({formatVND(item.listedPrice)})
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-state-danger-soft px-2 py-0.5 text-[10px] font-bold text-state-danger-strong">
                          Từ chối
                        </span>
                      )}
                    </div>
                  </div>

                  {item.images.length > 0 && (
                    <div className="mt-2 flex gap-1.5 overflow-x-auto">
                      {item.images.map((img) => (
                        <img
                          key={img.id}
                          src={img.previewUrl}
                          alt="thumbnail"
                          className="h-10 w-10 rounded-lg object-cover border border-border shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>


        <div className="lg:col-span-8">
          {items.map((item, index) => {
            if (item.id !== activeItemId) return null;

            const isApproved = item.approvalStatus === 'Approved';

            return (
              <div
                key={item.id}
                className="rounded-3xl border border-surface-default/80 bg-surface-default/95 backdrop-blur-sm p-6 shadow-sm space-y-5"
              >

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <div>
                    <span className="text-[11px] font-bold text-brand-rose uppercase tracking-wider">
                      Đang kiểm định Món #{index + 1} / {items.length}
                    </span>
                    <h3 className="text-base font-extrabold text-ink">
                      {item.name || `Món đồ #${index + 1}`}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDuplicateItem(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-brand-pink-surface transition"
                      title="Nhân bản thông tin sang món mới"
                    >
                      <Copy size={13} /> Nhân bản
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={uploadingItemId === item.id}
                      className="inline-flex items-center gap-1 rounded-xl border border-state-danger-border bg-state-danger-soft px-3 py-1.5 text-xs font-semibold text-state-danger-strong hover:bg-state-danger-border/40 transition"
                      title="Xóa món đồ này"
                    >
                      <Trash2 size={13} /> Xóa món
                    </button>
                  </div>
                </div>


                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-ink mb-1">
                      Tên sản phẩm <span className="text-state-danger-icon">*</span>
                    </label>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateItem(item.id, { name: e.target.value })}
                      placeholder="VD: Áo dạ tweed trắng viền đen"
                      className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-ink mb-1">
                      Danh mục sản phẩm
                    </label>
                    <select
                      value={item.categoryId}
                      onChange={(e) => {
                        const cat = DEFAULT_CATEGORIES.find((c) => c.id === e.target.value);
                        updateItem(item.id, {
                          categoryId: e.target.value,
                          categoryName: cat?.name || '',
                        });
                      }}
                      className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                    >
                      {DEFAULT_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-ink mb-1">
                      Thương hiệu
                    </label>
                    <select
                      value={item.brandId}
                      onChange={(e) => updateItem(item.id, { brandId: e.target.value })}
                      className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                    >
                      {DEFAULT_BRANDS.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-ink mb-1">
                      Size
                    </label>
                    <select
                      value={item.size}
                      onChange={(e) => updateItem(item.id, { size: e.target.value })}
                      className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                    >
                      {COMMON_SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-ink mb-1">
                      Chất liệu chính
                    </label>
                    <select
                      value={item.material}
                      onChange={(e) => updateItem(item.id, { material: e.target.value })}
                      className="w-full rounded-2xl border border-border px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                    >
                      {COMMON_MATERIALS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>


                <div className="rounded-2xl border border-border/60 bg-surface-dashboard p-4 space-y-3">
                  <h4 className="text-xs font-bold text-ink flex items-center justify-between">
                    <span>Đánh giá kiểm định chất lượng:</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.conditionPercentage >= 80
                          ? 'bg-state-success-muted text-state-success'
                          : 'bg-state-warning-muted text-state-warning'
                        }`}
                    >
                      {item.conditionPercentage >= 80
                        ? `✓ Đạt chuẩn tiếp nhận (${item.conditionPercentage}%)`
                        : `⚠ Dưới 80% (${item.conditionPercentage}%) - Chú ý`}
                    </span>
                  </h4>


                  <div>
                    <div className="flex items-center justify-between text-xs text-muted mb-1">
                      <span>Độ mới sản phẩm:</span>
                      <strong className="text-sm font-extrabold text-brand-rose">
                        {item.conditionPercentage}%
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      value={item.conditionPercentage}
                      onChange={(e) =>
                        updateItem(item.id, { conditionPercentage: Number(e.target.value) })
                      }
                      className="w-full accent-brand-rose cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-muted mt-0.5">
                      <span>40% (Cũ)</span>
                      <span className="font-bold text-state-success-icon">80% (Chuẩn tối thiểu)</span>
                      <span>100% (Mới tinh/New with tag)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-ink mb-1">
                        Tình trạng tem mác
                      </label>
                      <div className="flex items-center gap-4 pt-1 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-ink">
                          <input
                            type="radio"
                            name={`label-${item.id}`}
                            checked={item.hasLabel}
                            onChange={() => updateItem(item.id, { hasLabel: true })}
                            className="accent-brand-rose"
                          />
                          Còn nguyên tem mác
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-ink">
                          <input
                            type="radio"
                            name={`label-${item.id}`}
                            checked={!item.hasLabel}
                            onChange={() => updateItem(item.id, { hasLabel: false })}
                            className="accent-brand-rose"
                          />
                          Đã cắt tem mác
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-ink mb-1">
                        Mô tả lỗi sản phẩm (nếu có)
                      </label>
                      <input
                        type="text"
                        value={item.defectNotes || ''}
                        onChange={(e) => updateItem(item.id, { defectNotes: e.target.value })}
                        placeholder="VD: Không lỗi / Sờn nhẹ viền cổ / Mất 1 cúc phụ..."
                        className="w-full rounded-2xl border border-border px-3 py-1.5 text-xs text-ink outline-none focus:ring-2 focus:ring-brand-pink-light"
                      />
                    </div>
                  </div>
                </div>


                <div className="space-y-3">
                  <label className="block text-xs font-bold text-ink">
                    Quyết định thẩm định:
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { approvalStatus: 'Approved' })}
                      className={`flex items-center justify-center gap-2 rounded-2xl py-3 px-4 text-xs font-bold transition shadow-sm ${isApproved
                          ? 'bg-state-success-icon text-surface-default ring-2 ring-state-success-border'
                          : 'border border-border bg-surface-default text-ink hover:bg-brand-pink-surface'
                        }`}
                    >
                      <CheckCircle2 size={16} /> Chấp nhận ký gửi (Nhận)
                    </button>

                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { approvalStatus: 'Rejected' })}
                      className={`flex items-center justify-center gap-2 rounded-2xl py-3 px-4 text-xs font-bold transition shadow-sm ${!isApproved
                          ? 'bg-state-danger-strong text-surface-default ring-2 ring-state-danger-border'
                          : 'border border-border bg-surface-default text-ink hover:bg-brand-pink-surface'
                        }`}
                    >
                      <XCircle size={16} /> Từ chối nhận
                    </button>
                  </div>


                  {isApproved ? (
                    <div className="rounded-2xl border border-state-success-border bg-state-success-soft/50 p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-ink mb-1">
                            Giá bán niêm yết (đ) <span className="text-state-danger-icon">*</span>
                          </label>
                          <input
                            type="number"
                            step={10000}
                            min={0}
                            value={item.listedPrice}
                            onChange={(e) =>
                              updateItem(item.id, { listedPrice: Number(e.target.value) })
                            }
                            className="w-full rounded-2xl border border-border px-3 py-2 text-xs font-bold text-ink bg-surface-default outline-none focus:ring-2 focus:ring-state-success-border"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-ink mb-1">
                            Hoa hồng shop (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.commissionRate}
                            onChange={(e) =>
                              updateItem(item.id, { commissionRate: Number(e.target.value) })
                            }
                            className="w-full rounded-2xl border border-border px-3 py-2 text-xs font-bold text-ink bg-surface-default outline-none focus:ring-2 focus:ring-state-success-border"
                          />
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold text-muted mb-1">
                            Hoa hồng shop nhận
                          </span>
                          <div className="rounded-2xl border border-transparent bg-surface-default px-3 py-2 text-xs font-semibold text-ink">
                            {formatVND(item.shopCommissionAmount)}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold text-state-success mb-1">
                            Khách dự kiến nhận
                          </span>
                          <div className="rounded-2xl border border-state-success-border bg-surface-default px-3 py-2 text-sm font-extrabold text-state-success">
                            {formatVND(item.customerPayoutAmount)}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted italic">
                        * Tỷ lệ hoa hồng và giá niêm yết sẽ được snapshot cố định trong hợp đồng để không bị thay đổi về sau.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-state-danger-border bg-state-danger-soft/50 p-4 space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-state-danger mb-1">
                          Lý do từ chối sản phẩm <span className="text-state-danger-icon">*</span>
                        </label>
                        <select
                          value={item.rejectionReason}
                          onChange={(e) =>
                            updateItem(item.id, { rejectionReason: e.target.value })
                          }
                          className="w-full rounded-2xl border border-state-danger-border bg-surface-default px-3.5 py-2 text-xs text-ink outline-none focus:ring-2 focus:ring-state-danger-border"
                        >
                          {REJECTION_REASONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[11px] text-state-danger-strong">
                        Sản phẩm này sẽ được xuất trong biên bản hoàn trả lại khách hàng ngay tại quầy.
                      </p>
                    </div>
                  )}
                </div>


                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-ink flex items-center gap-1.5">
                        <Upload size={14} className="text-brand-rose" />
                        Hình ảnh kiểm định sản phẩm (Cloudflare R2)
                      </h4>
                      <p className="text-[11px] text-muted">
                        Tối đa 5 ảnh / sản phẩm, kích thước tối đa 10MB/ảnh (JPG, PNG, WEBP).
                      </p>
                    </div>

                    <label
                      className={`inline-flex items-center gap-1.5 rounded-2xl bg-surface-default border border-border px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-brand-pink-surface shadow-sm transition ${uploadingItemId === item.id ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
                        }`}
                    >
                      {uploadingItemId === item.id ? (
                        <>
                          <Loader2 size={14} className="animate-spin text-brand-rose" /> Đang tải...
                        </>
                      ) : (
                        <>
                          <Upload size={14} /> Thêm ảnh
                        </>
                      )}
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingItemId === item.id}
                        onChange={(e) => handleUploadImage(item.id, e)}
                      />
                    </label>
                  </div>

                  {uploadError && (
                    <div className="flex items-center justify-between rounded-2xl border border-state-danger-border bg-state-danger-soft p-3 text-xs text-state-danger animate-in fade-in">
                      <span>{uploadError}</span>
                      <button
                        type="button"
                        onClick={() => setUploadError(null)}
                        className="p-1 text-state-danger-icon hover:text-state-danger transition"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {item.images.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-brand-border-soft p-6 text-center text-xs text-muted bg-surface-dashboard/60">
                      Chưa có hình ảnh nào cho món đồ này. Nhấn "Thêm ảnh" để tải lên ảnh kiểm định.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {item.images.map((img) => (
                        <div
                          key={img.id}
                          className="group relative rounded-2xl border border-brand-border-soft overflow-hidden bg-surface-dashboard shadow-sm"
                        >
                          <img
                            src={img.previewUrl}
                            alt={img.name}
                            className="h-28 w-full object-cover"
                          />
                          <div className="absolute top-1.5 left-1.5">
                            {img.isCover && (
                              <span className="rounded-md bg-brand-rose px-1.5 py-0.5 text-[9px] font-bold text-surface-default shadow">
                                Ảnh bìa
                              </span>
                            )}
                          </div>
                          <div className="absolute inset-0 bg-ink/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            {!img.isCover && (
                              <button
                                type="button"
                                onClick={() => handleSetCoverImage(item.id, img.id)}
                                className="rounded-lg bg-surface-default px-2 py-1 text-[10px] font-bold text-ink hover:bg-brand-pink-surface"
                              >
                                Đặt ảnh bìa
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(item.id, img.id)}
                              className="rounded-lg bg-state-danger-strong p-1 text-surface-default hover:bg-state-danger"
                              title="Xóa ảnh"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>


      <div className="sticky bottom-4 z-20 rounded-3xl border border-surface-default/90 bg-surface-default/95 backdrop-blur-md p-4 sm:p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">
              Tổng số món
            </span>
            <span className="text-sm font-extrabold text-ink">
              {summary.totalCount} món
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-state-success-muted px-3 py-1 text-xs font-bold text-state-success">
              ✓ Nhận: {summary.approvedCount} món
            </span>
            <span className="rounded-full bg-state-danger-soft px-3 py-1 text-xs font-bold text-state-danger-strong">
              ✕ Từ chối: {summary.rejectedCount} món
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">
              Tổng tiền niêm yết
            </span>
            <span className="text-sm font-bold text-ink">
              {formatVND(summary.totalListed)}
            </span>
          </div>

          <div>
            <span className="text-[10px] font-bold text-state-success uppercase tracking-wider block">
              Tổng tiền khách dự kiến nhận
            </span>
            <span className="text-base font-extrabold text-brand-rose">
              {formatVND(summary.totalCustomerPayout)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewModalOpen(true)}
            className="rounded-2xl border border-border bg-surface-default px-4 py-3 text-xs font-bold text-ink hover:bg-brand-pink-surface transition shadow-sm"
          >
            Xem trước biên bản
          </button>
          <button
            type="button"
            onClick={handleSubmitContract}
            disabled={submitting || uploadingItemId !== null}
            className="rounded-2xl bg-button-pastel py-3 px-6 text-xs font-extrabold text-brand-ink shadow-sm transition enabled:hover:bg-button-pastel-hover enabled:active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            <Sparkles size={16} /> Lập hợp đồng và Cấp Barcode
          </button>
        </div>
      </div>


      {previewModalOpen && (
        <Modal
          open={previewModalOpen}
          onClose={() => setPreviewModalOpen(false)}
          title="Biên Bản Tiếp Nhận và Kiểm Định Ký Gửi"
          description="Kiểm tra thông tin chi tiết cùng khách hàng trước khi lưu chính thức vào hệ thống"
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-ink hover:bg-brand-pink-surface"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-border bg-surface-default px-4 py-2 text-xs font-bold text-ink hover:bg-brand-pink-surface flex items-center gap-1.5"
              >
                <Printer size={14} /> In biên bản
              </button>
              <button
                type="button"
                onClick={handleSubmitContract}
                disabled={submitting || uploadingItemId !== null}
                className="rounded-xl bg-button-pastel px-5 py-2 text-xs font-bold text-brand-ink hover:bg-button-pastel-hover disabled:opacity-50"
              >
                Xác nhận lưu hợp đồng
              </button>
            </div>
          }
        >
          <div className="space-y-4 py-2 text-xs text-ink max-h-[70vh] overflow-y-auto">

            <div className="rounded-2xl border border-brand-border-soft bg-surface-dashboard p-4 grid grid-cols-2 gap-4">
              <div>
                <span className="text-muted block text-[11px]">Bên ký gửi (Khách hàng):</span>
                <p className="font-bold text-sm text-ink">{customerName}</p>
                <p className="text-muted">SĐT: {customerPhone}</p>
                {customerEmail && <p className="text-muted">Email: {customerEmail}</p>}
              </div>

              <div>
                <span className="text-muted block text-[11px]">Phương thức hết hạn và Kỳ hạn:</span>
                <p className="font-bold text-sm text-ink">
                  {expiryHandling === 'Return' ? 'Nhận lại đồ khi hết hạn' : 'Quyên góp từ thiện'}
                </p>
                <p className="text-muted">Thời hạn ký gửi: 60 ngày kể từ hôm nay</p>
                {receptionNote && <p className="text-muted italic mt-1">Ghi chú: "{receptionNote}"</p>}
              </div>
            </div>


            <div>
              <h4 className="font-extrabold text-state-success text-xs mb-2">
                1. Danh sách sản phẩm ĐẠT YÊU CẦU ({summary.approvedCount} món)
              </h4>
              {summary.approvedList.length === 0 ? (
                <p className="text-muted italic py-2">Không có sản phẩm nào được nhận.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-dashboard border-b border-brand-border-soft text-[11px] font-bold text-muted">
                      <tr>
                        <th className="p-2.5">STT</th>
                        <th className="p-2.5">Tên sản phẩm</th>
                        <th className="p-2.5">Size / Chất liệu</th>
                        <th className="p-2.5 text-center">Độ mới</th>
                        <th className="p-2.5 text-right">Giá niêm yết</th>
                        <th className="p-2.5 text-center">Hoa hồng</th>
                        <th className="p-2.5 text-right">Khách nhận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {summary.approvedList.map((item, i) => (
                        <tr key={item.id}>
                          <td className="p-2.5 font-bold text-muted">{i + 1}</td>
                          <td className="p-2.5 font-bold text-ink">{item.name}</td>
                          <td className="p-2.5 text-muted">{item.size} • {item.material}</td>
                          <td className="p-2.5 text-center">{item.conditionPercentage}%</td>
                          <td className="p-2.5 text-right font-semibold">{formatVND(item.listedPrice)}</td>
                          <td className="p-2.5 text-center">{item.commissionRate}%</td>
                          <td className="p-2.5 text-right font-extrabold text-state-success">
                            {formatVND(item.customerPayoutAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>


            {summary.rejectedList.length > 0 && (
              <div>
                <h4 className="font-extrabold text-state-danger-strong text-xs mb-2">
                  2. Danh sách sản phẩm TỪ CHỐI ({summary.rejectedCount} món - Trả lại khách)
                </h4>
                <div className="overflow-x-auto rounded-xl border border-state-danger-border bg-state-danger-soft/20">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-state-danger-soft border-b border-state-danger-border text-[11px] font-bold text-state-danger">
                      <tr>
                        <th className="p-2.5">STT</th>
                        <th className="p-2.5">Tên sản phẩm</th>
                        <th className="p-2.5">Size / Chất liệu</th>
                        <th className="p-2.5">Lý do từ chối</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-state-danger-border/60">
                      {summary.rejectedList.map((item, i) => (
                        <tr key={item.id}>
                          <td className="p-2.5 font-bold text-state-danger-icon">{i + 1}</td>
                          <td className="p-2.5 font-bold text-ink">{item.name}</td>
                          <td className="p-2.5 text-muted">{item.size} • {item.material}</td>
                          <td className="p-2.5 text-state-danger-strong italic">{item.rejectionReason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}


            <div className="rounded-xl border border-border p-3 bg-surface-default flex justify-between items-center">
              <span className="font-bold text-ink">Tổng tiền khách dự kiến nhận khi bán hết:</span>
              <span className="text-base font-extrabold text-brand-rose">
                {formatVND(summary.totalCustomerPayout)}
              </span>
            </div>
          </div>
        </Modal>
      )}


      {createdResult && (
        <Modal
          open={Boolean(createdResult)}
          onClose={() => {
            setCreatedResult(null);
            onBack();
          }}
          title="Tạo Hợp Đồng Tiếp Nhận Thành Công!"
          description={`Mã hợp đồng: ${createdResult.contractNumber}`}
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-border bg-surface-default px-4 py-2 text-xs font-bold text-ink hover:bg-brand-pink-surface flex items-center gap-1.5"
              >
                <Printer size={14} /> In nhãn Barcode và Biên bản
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatedResult(null);
                  onBack();
                }}
                className="rounded-xl bg-button-pastel px-5 py-2 text-xs font-bold text-brand-ink hover:bg-button-pastel-hover"
              >
                Về danh sách lịch hẹn
              </button>
            </div>
          }
        >
          <div className="space-y-4 py-3 text-xs text-center">
            <CheckCircle2 size={48} className="mx-auto text-state-success-icon" />
            <h3 className="text-base font-extrabold text-ink">
              Hợp đồng {createdResult.contractNumber} đã được lập thành công!
            </h3>
            <p className="text-muted">
              Đã tạo {createdResult.totalApprovedItems} sản phẩm được nhận ký gửi kèm mã vạch Barcode độc nhất.
            </p>

            <div className="rounded-2xl border border-brand-border-soft bg-surface-dashboard p-4 text-left space-y-2">
              <p className="font-bold text-ink text-xs">Mã Barcode đã cấp cho sản phẩm:</p>
              <div className="divide-y divide-border">
                {createdResult.createdProducts.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-brand-rose bg-brand-pink-surface px-2 py-0.5 rounded text-[11px]">
                        {p.barcode}
                      </span>
                      <span className="ml-2 font-bold text-ink">{p.name}</span>
                    </div>
                    <span className="font-semibold text-ink">
                      {formatVND(p.listedPrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-state-info-soft p-3 text-state-info text-left flex items-start gap-2">
              <Info size={16} className="text-state-info-icon shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                Hệ thống đã tự động gửi thông báo xác nhận và chi tiết biên bản tiếp nhận tới khách hàng qua email và Push Notification FCM.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
