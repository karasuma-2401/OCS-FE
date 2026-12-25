import React, { useState, useMemo, useRef } from 'react';
import { getContractCustomer, updateContractCustomer, type ContractCustomer, type ContractImage } from '@/api/contracts';
import { storageApi } from '@/api/storageApi';
import { systemConfigApi, type CommissionTierRates } from '@/api/systemConfig';
import { parseProblemDetails } from '@/api/auth';
import { useAuth } from '@/context/AuthContext';
import { dispatchGlobalToast } from '@/context/ToastContext';
import { Badge, Button, Card, Combobox, DatePicker, EmptyState, Input, Modal, Table, type TableColumn } from '@/components/shared';
import { ContractSignature } from '@/components/shop/ContractSignature';
import { CatalogCombobox, CatalogTextCombobox } from '@/components/shop/catalog/CatalogCombobox';
import { SafeMoneyInput, validReceptionPrice } from '@/components/shop/ContractMoneyInput';
import { UnifiedContractSheet } from '@/components/shop/UnifiedContractSheet';
import { ReceptionTimeline } from './ReceptionTimeline';
import { ReceptionCustomerLookup } from './ReceptionCustomerLookup';
import { ReceptionCustomerFields } from './ReceptionCustomerFields';
import { buyoutsApi, type BuyoutCustomer } from '@/api/buyouts';
import {
  X,
  FileText,
  Package,
  Tag,
  Coins,
  Receipt,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  Camera,
  UploadCloud,
} from 'lucide-react';
import type {
  Appointment,
  ReceptionContractResult,
} from '@/types';
import { ItemPhotoModal } from './ItemPhotoModal';
import { ReceptionPrintModal, BUYOUT_RECEPTION_TERMS } from './ReceptionPrintModal';
import {
  DEFAULT_BRANDS,
  consignmentApi,
  getTierDefaultCommissionRate,
  type CategoryOption,
  type BrandOption,
  type ReceptionTemplate,
  type ReceptionDraft,
} from '@/api/consignmentApi';

const showReceptionError = (message: string) => dispatchGlobalToast({ variant: 'error', message });

const DEFAULT_RECEPTION_TEMPLATE: ReceptionTemplate = {
  title: 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG',
  organizationName: 'Cửa hàng Old Clothes Store (OCS)',
  headerText: 'Chuỗi Cửa Hàng và Ký Gửi Thời Trang Tuyển Chọn',
  footerText: 'Hợp đồng này được lập thành 02 bản có giá trị pháp lý như nhau.',
  defaultTerms: '1. Bên A nhận giữ và bán hộ hàng hóa theo giá niêm yết đã thỏa thuận.\n2. Phí dịch vụ (hoa hồng) được trừ trực tiếp khi sản phẩm bán thành công.\n3. Khi hết hạn hợp đồng, sản phẩm chưa bán sẽ được xử lý theo thỏa thuận đã cam kết.',
  version: '00000000-0000-0000-0000-000000000000',
};

type CustomerExtra = { identityNumber: string; address: string; bankCode: string; bankAccountNumber: string; bankAccountHolderName: string };
const emptyExtra = (): CustomerExtra => ({ identityNumber: '', address: '', bankCode: '', bankAccountNumber: '', bankAccountHolderName: '' });
const extraFields = [['identityNumber', 'CCCD'], ['address', 'Địa chỉ'], ['bankCode', 'Ngân hàng'], ['bankAccountNumber', 'Số tài khoản'], ['bankAccountHolderName', 'Chủ tài khoản']] as const;
export interface ConsignmentItemRow {
  id: string;
  name: string;
  size: string;
  material?: string;
  description?: string;
  category: string;
  categoryId: string;
  brandId: string;
  brand?: string;
  brandTier?: string;
  commissionRate?: number;
  condition: string;
  conditionPercent: number;
  listedPrice: number;
  customerPayout: number;
  images?: string[];
}

export interface ItemFormState {
  name: string;
  brandId: string;
  brand: string;
  categoryId: string;
  category: string;
  size: string;
  material: string;
  description: string;
  conditionPercent: number;
  conditionPercentInput: string;
  listedPrice: number;
  commissionRate?: number;
  commissionRateInput: string;
  images: string[];
}

const capitalizeFirstLetter = (value: string) => {
  if (!value) return value;
  const match = value.match(/^(\s*)(.*)$/s);
  if (!match || !match[2]) return value;
  const [, leadingSpaces, rest] = match;
  const [firstChar, ...tail] = Array.from(rest);
  return `${leadingSpaces}${firstChar.toLocaleUpperCase('vi-VN')}${tail.join('')}`;
};

const emptyItemForm = (defaultRate = 20): ItemFormState => ({
  name: '',
  brandId: '',
  brand: '',
  categoryId: '',
  category: '',
  size: '',
  material: '',
  description: '',
  conditionPercent: 100,
  conditionPercentInput: '100',
  listedPrice: 0,
  commissionRate: defaultRate,
  commissionRateInput: String(defaultRate),
  images: [],
});

interface ConsignmentReceptionModalProps {
  open: boolean;
  onClose: () => void;
  initialAppointment?: Appointment | null;
  onSuccess: (result: ReceptionContractResult) => void;
  embedded?: boolean;
  onBusyChange?: (busy: boolean) => void;
  /** Dòng chữ chuyển sang loại tiếp nhận khác, hiện ở bước 1. */
  switchAction?: React.ReactNode;
}

export const ConsignmentReceptionModal: React.FC<ConsignmentReceptionModalProps> = ({
  open,
  onClose,
  initialAppointment,
  onSuccess,
  embedded = false,
  onBusyChange,
  switchAction,
}) => {
  const { user, hasPermission, hasRole } = useAuth();
  const canUpdateCustomer = hasRole('Admin') || hasPermission('customers.update');
  const [customerProfile, setCustomerProfile] = useState<ContractCustomer | null>(null);
  const [savedCustomer, setSavedCustomer] = useState<ContractCustomer | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [guestExtra, setGuestExtra] = useState<CustomerExtra>(emptyExtra);
  const [signature, setSignature] = useState<ContractImage | null>(null);
  const [employeeSignature, setEmployeeSignature] = useState<ContractImage | null>(null);
  const clearSignatures = () => { setSignature(null); setEmployeeSignature(null); };
  const unsigned = [!employeeSignature && 'nhân viên (Bên A)', !signature && 'khách hàng (Bên B)'].filter(Boolean).join(' và ');
  const [readingSignature, setReadingSignature] = useState(false);
  const [receptionTemplate, setReceptionTemplate] = useState<ReceptionTemplate | null>(null);
  const [tierRates, setTierRates] = useState<CommissionTierRates | undefined>(undefined);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [lookingUpCustomer, setLookingUpCustomer] = useState(false);
  const [customerMessage, setCustomerMessage] = useState('');
  const [intakeType] = useState<'consignment' | 'buyout'>('consignment');
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [customerName, setCustomerName] = useState(
    initialAppointment?.customerName || '',
  );
  const [customerPhone, setCustomerPhone] = useState(
    initialAppointment?.customerPhone || '',
  );
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerQuery, setCustomerQuery] = useState(initialAppointment?.customerPhone || '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [receptionStep, setReceptionStep] = useState(0);
  const [customerHistoryCount, setCustomerHistoryCount] = useState<number>(0);
  const [termDays, setTermDays] = useState<number>(60);
  const [termDaysInput, setTermDaysInput] = useState<string>('60');
  const [signedAtDate, setSignedAtDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [expiryHandling, setExpiryHandling] = useState<'Return' | 'Donate'>('Return');
  const [commissionShop, setCommissionShop] = useState<number>(20);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleTermDaysChange = (value: number, syncInput = true) => {
    if (Number.isNaN(value)) return;
    const clamped = Math.max(1, Math.min(365, Math.round(value)));
    setTermDays(clamped);
    if (syncInput) {
      setTermDaysInput(String(clamped));
    }
  };

  const [batchNote, setBatchNote] = useState(
    initialAppointment?.note || '',
  );
  const [items, setItems] = useState<ConsignmentItemRow[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ConsignmentItemRow | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState<ItemFormState>(() => emptyItemForm(20));
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemFormErrors, setItemFormErrors] = useState<Record<string, string>>({});
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);
  const imageStripRef = useRef<HTMLDivElement | null>(null);
  const imageScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const percentComposingRef = useRef(false);
  const commissionComposingRef = useRef(false);
  const [uploadingFormImages, setUploadingFormImages] = useState(false);
  const [dragOverImages, setDragOverImages] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [hasImageOverflow, setHasImageOverflow] = useState(false);
  const [activeImageDot, setActiveImageDot] = useState<0 | 1 | 2>(0);
  const [isImageScrolling, setIsImageScrolling] = useState(false);
  const [photoModalTarget, setPhotoModalTarget] = useState<{
    id: string;
    name: string;
    category?: string;
    size?: string;
    images: string[];
  } | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSaveSuccess, setDraftSaveSuccess] = useState(false);
  const [draftBanner, setDraftBanner] = useState<{
    draftId: string;
    savedAt: string;
    itemCount: number;
    data: ReceptionDraft;
  } | null>(null);
  const [createdContract, setCreatedContract] = useState<ReceptionContractResult | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  const customerDirty = Boolean(customerProfile && savedCustomer && (customerEmail !== (savedCustomer.email || '') || extraFields.some(([field]) => (customerProfile[field] || '') !== (savedCustomer[field] || ''))));
  const customerExtra: CustomerExtra = customerProfile ? { identityNumber: customerProfile.identityNumber || '', address: customerProfile.address || '', bankCode: customerProfile.bankCode || '', bankAccountNumber: customerProfile.bankAccountNumber || '', bankAccountHolderName: customerProfile.bankAccountHolderName || '' } : guestExtra;
  const selectCustomer = async (candidate: BuyoutCustomer) => {
    setLookingUpCustomer(true); setCustomerMessage(''); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(false); setVerifiedPhone('');
    try {
      const found = await getContractCustomer(candidate.id);
      setCustomerProfile(found); setSavedCustomer(found); setCustomerName(found.fullName); setCustomerPhone(found.phoneNumber); setCustomerEmail(found.email || '');
      setCustomerQuery(found.fullName + ' · ' + found.phoneNumber); setVerifiedPhone(found.phoneNumber); setFieldErrors({});
    } catch { setCustomerMessage('Không thể tải hồ sơ khách hàng. Vui lòng thử lại.'); }
    finally { setLookingUpCustomer(false); }
  };
  const createCustomer = async () => {
    if (!customerName.trim() || !/^0\d{9}$/.test(customerPhone.trim())) { showReceptionError('Vui lòng nhập họ tên và số điện thoại hợp lệ.'); return; }
    setLookingUpCustomer(true);
    try {
      const found = await buyoutsApi.createCustomer({ fullName: customerName.trim(), phoneNumber: customerPhone.trim(), email: customerEmail.trim(), ...customerExtra });
      setCustomerProfile(found); setSavedCustomer(found); setCustomerName(found.fullName); setCustomerPhone(found.phoneNumber); setCustomerEmail(found.email || '');
      setCustomerQuery(found.fullName + ' · ' + found.phoneNumber); setVerifiedPhone(found.phoneNumber); setNewCustomer(false); setCustomerMessage('Đã thêm hồ sơ khách hàng.'); setFieldErrors({});
    } catch (error) { showReceptionError(parseProblemDetails(error).detail || parseProblemDetails(error).title || 'Không thể thêm khách hàng.'); }
    finally { setLookingUpCustomer(false); }
  };
  const saveCustomerProfile = async () => {
    if (!customerProfile || !customerDirty) return;
    setLookingUpCustomer(true); setCustomerMessage('');
    try {
      const updated = await updateContractCustomer({ ...customerProfile, email: customerEmail });
      setCustomerProfile(updated); setSavedCustomer(updated); setCustomerEmail(updated.email || ''); setCustomerMessage('Đã cập nhật hồ sơ khách hàng.');
    } catch (error) { setCustomerMessage(parseProblemDetails(error).title || 'Không thể cập nhật hồ sơ khách hàng.'); }
    finally { setLookingUpCustomer(false); }
  };
  const reloadAppointmentCustomer = async () => {
    if (!initialAppointment) return;
    setLookingUpCustomer(true); setCustomerMessage('');
    try {
      const found = await getContractCustomer(initialAppointment.customerId);
      setCustomerProfile(found); setSavedCustomer(found); setCustomerName(found.fullName); setCustomerPhone(found.phoneNumber); setCustomerEmail(found.email || '');
    } catch { setCustomerMessage('Không thể tải hồ sơ khách hàng. Vui lòng thử lại.'); }
    finally { setLookingUpCustomer(false); }
  };

  const handleImagesChange = (targetId: string, newImages: string[]) => {
    if (targetId === 'form') {
      setItemForm((prev) => ({ ...prev, images: newImages }));
      setPhotoModalTarget((curr) => (curr && curr.id === 'form' ? { ...curr, images: newImages } : curr));
    } else {
      setItems((prev) => prev.map((i) => (i.id === targetId ? { ...i, images: newImages } : i)));
      setPhotoModalTarget((curr) => (curr && curr.id === targetId ? { ...curr, images: newImages } : curr));
    }
  };

  const handleRemoveFormImage = (url: string) => {
    // Chỉ gỡ ảnh khỏi form tiếp nhận, bảo lưu ảnh trên R2
    setItemForm((prev) => ({
      ...prev,
      images: prev.images.filter((img) => img !== url),
    }));
  };

  const handleUploadFormFiles = async (files: FileList | File[] | null) => {
    if (uploadingFormImages || !files || files.length === 0) return;
    setUploadingFormImages(true);
    setImageUploadError(null);
    const uploadedUrls: string[] = [];
    const failedFiles: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) {
        failedFiles.push(`${file.name} (không phải tệp ảnh)`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        failedFiles.push(`${file.name} (vượt quá 10MB)`);
        continue;
      }
      try {
        const res = await storageApi.uploadImage(file, 'inspections');
        if (res.url) uploadedUrls.push(res.url);
      } catch (err: unknown) {
        const msg = parseProblemDetails(err).detail || parseProblemDetails(err).title || 'Lỗi tải ảnh';
        failedFiles.push(`${file.name} (${msg})`);
      }
    }

    if (uploadedUrls.length > 0) {
      setItemForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }));
    }
    if (failedFiles.length > 0) {
      setImageUploadError(`Không thể tải ${failedFiles.length} ảnh: ${failedFiles.join('; ')}`);
    }
    setUploadingFormImages(false);
    if (modalFileInputRef.current) modalFileInputRef.current.value = '';
  };

  const syncImageCarousel = React.useCallback(() => {
    const el = imageStripRef.current;
    if (!el) {
      setHasImageOverflow(false);
      setActiveImageDot(0);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setHasImageOverflow(maxScroll > 6);
    if (maxScroll <= 6) {
      setActiveImageDot(0);
      return;
    }
    const ratio = el.scrollLeft / maxScroll;
    setActiveImageDot(ratio < 0.34 ? 0 : ratio < 0.68 ? 1 : 2);
  }, []);

  React.useEffect(() => {
    if (!itemModalOpen) return;
    const raf = window.requestAnimationFrame(syncImageCarousel);
    window.addEventListener('resize', syncImageCarousel);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncImageCarousel);
    };
  }, [itemModalOpen, itemForm.images.length, syncImageCarousel]);

  React.useEffect(() => {
    return () => {
      if (imageScrollTimerRef.current) clearTimeout(imageScrollTimerRef.current);
    };
  }, []);

  const scrollImageStripToDot = (dotIndex: 0 | 1 | 2) => {
    const el = imageStripRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft = (maxScroll * dotIndex) / 2;
    setActiveImageDot(dotIndex);
    setIsImageScrolling(true);
    if (imageScrollTimerRef.current) clearTimeout(imageScrollTimerRef.current);
    imageScrollTimerRef.current = setTimeout(() => setIsImageScrolling(false), 320);
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };
  React.useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setReceptionStep(0);
    setPreviewOpen(false);
    setItemModalOpen(false);
    setDraftSaveSuccess(false);
    const initialCommission = 20;
    setCommissionShop(initialCommission);
    setTermDays(30);
    setTermDaysInput('30');
    setItems([]);
    setItemModalOpen(false);
    setEditingItemId(null);
    setItemForm(emptyItemForm(initialCommission));
    setItemFormErrors({});

    const loadAndInit = async () => {
      try {
        const [fetchedCats, fetchedBrands, sysConfig, fetchedTemplate] = await Promise.all([
          consignmentApi.getCategories(),
          consignmentApi.getBrands(),
          systemConfigApi.defaults(),
          consignmentApi.getReceptionTemplate().catch(() => null),
        ]);
        if (!cancelled) {
          setCategories(fetchedCats);
          setBrands(fetchedBrands);
          setTermDays(sysConfig.consignmentDurationDays);
          setTermDaysInput(String(sysConfig.consignmentDurationDays));
          setExpiryHandling(sysConfig.expiryHandling ?? 'Return');
          setTierRates(sysConfig.commissionTierRates);
          if (fetchedTemplate) setReceptionTemplate(fetchedTemplate);
        }
        if (!cancelled && (!fetchedCats.length || !fetchedBrands.length)) showReceptionError('Chưa có danh mục sản phẩm hoặc thương hiệu đang hoạt động. Vui lòng cập nhật danh mục trước khi tiếp nhận.');
      } catch {
        if (!cancelled) { setCategories([]); setBrands([]); showReceptionError('Không thể tải cấu hình thời hạn ký gửi, danh mục sản phẩm hoặc thương hiệu. Vui lòng tải lại trang trước khi tiếp nhận.'); }
      }

      if (cancelled) return;
      if (initialAppointment) {
        setCustomerName(initialAppointment.customerName || '');
        setCustomerPhone(initialAppointment.customerPhone || '');
        setCustomerEmail('');
        getContractCustomer(initialAppointment.customerId).then(found => { if (!cancelled) { setCustomerProfile(found); setSavedCustomer(found); setCustomerName(found.fullName); setCustomerPhone(found.phoneNumber); setCustomerEmail(found.email || ''); setCustomerQuery(found.fullName + ' · ' + found.phoneNumber); } }).catch(() => { if (!cancelled) setCustomerMessage('Không thể tải hồ sơ khách hàng. Vui lòng thử tải lại.'); });
        setBatchNote(initialAppointment.note || '');
        setActiveDraftId(null);
        setDraftBanner(null);

        consignmentApi
          .getCustomerItemHistoryCount(
            initialAppointment.customerId,
            initialAppointment.customerPhone,
          )
          .then((cnt) => {
            if (!cancelled) setCustomerHistoryCount(cnt);
          });
        consignmentApi
          .getDraftByAppointment(initialAppointment.id)
          .then((draft) => {
            if (!cancelled && draft && (draft.items?.length > 0 || draft.customerName)) {
              setDraftBanner({
                draftId: draft.draftId,
                savedAt: draft.savedAt,
                itemCount: draft.items?.length || 0,
                data: draft,
              });
            }
          });
      } else {
        setCustomerName('');
        setCustomerPhone('');
        setCustomerEmail('');
        setBatchNote('');
        setCustomerHistoryCount(0);
        setActiveDraftId(null);
        setDraftBanner(null);

        consignmentApi.getLatestWalkInDraft().then((draft) => {
          if (!cancelled && draft && (draft.items?.length > 0 || draft.customerName)) {
            setDraftBanner({
              draftId: draft.draftId,
              savedAt: draft.savedAt,
              itemCount: draft.items?.length || 0,
              data: draft,
            });
          }
        });
      }
    };

    loadAndInit();
    return () => {
      cancelled = true;
    };
  }, [open, initialAppointment]);

  const selectItemBrand = (brand: BrandOption) => {
    const rate = brand.defaultCommissionRate > 0 ? brand.defaultCommissionRate : getTierDefaultCommissionRate(brand.tier, tierRates);
    setItemForm(prev => ({ ...prev, brandId: brand.id, brand: brand.name, commissionRate: rate, commissionRateInput: String(rate) }));
    clearItemFormError('brandId');
    clearItemFormError('commissionRate');
  };
  const selectItemCategory = (categoryId: string, category = '') => {
    setItemForm(prev => ({ ...prev, categoryId, category }));
    clearItemFormError('categoryId');
  };

  const [submitting, setSubmitting] = useState(false);
  const stats = useMemo(() => {
    const totalCount = items.length;
    const totalListed = items.reduce((sum, item) => sum + item.listedPrice, 0);
    const totalCustomer = items.reduce((sum, item) => sum + item.customerPayout, 0);
    const totalShop = totalListed - totalCustomer;
    return { totalCount, totalListed, totalCustomer, totalShop };
  }, [items]);
  const signedDateObj = signedAtDate ? new Date(signedAtDate) : new Date();
  const endDate = new Date(signedDateObj);
  endDate.setDate(signedDateObj.getDate() + termDays);
  const formatDateVN = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  const dateRangeStr = `Thời hạn: ${formatDateVN(signedDateObj)} – ${formatDateVN(endDate)} (${termDays} ngày)`;
  const handleRestoreDraft = () => {
    if (!draftBanner) return;
    const d = draftBanner.data;
    if (d.intakeType?.toLowerCase() === 'buyout') {
      showReceptionError('Bản nháp mua đứt này thuộc luồng tiếp nhận cũ. Hãy mở trang tiếp nhận mua đứt để kiểm định và gửi phiếu chờ quản lý duyệt.');
      return;
    }
    setActiveDraftId(d.draftId);
    if (!initialAppointment && d.customerName) setCustomerName(d.customerName);
    if (!initialAppointment && d.customerPhone) setCustomerPhone(d.customerPhone);
    if (!initialAppointment) { setCustomerQuery(d.customerPhone || ''); setCustomerName(d.customerName || ''); setCustomerPhone(d.customerPhone || ''); setCustomerEmail(d.customerEmail || ''); setNewCustomer(true); setVerifiedPhone(''); setCustomerMessage('Vui lòng tra cứu lại số điện thoại trước khi tiếp tục.'); setSavedCustomer(null); setCustomerProfile(null); setGuestExtra({ identityNumber: d.identityNumber || '', address: d.address || '', bankCode: d.bankCode || '', bankAccountNumber: d.bankAccountNumber || '', bankAccountHolderName: d.bankAccountHolderName || '' }); }
    if (d.termDays) {
      setTermDays(d.termDays);
      setTermDaysInput(String(d.termDays));
    }
    if (d.commissionShop !== undefined) {
      setCommissionShop(d.commissionShop);
    }
    if (d.note) setBatchNote(d.note);
    if (Array.isArray(d.items) && d.items.length > 0) {
      const restoredItems: ConsignmentItemRow[] = d.items.map((it) => {
        const matchedBrand = brands.find((b) => b.id === it.brandId);
        const itemRate =
          it.commissionRate ??
          ((matchedBrand?.defaultCommissionRate ?? 0) > 0
            ? matchedBrand!.defaultCommissionRate
            : getTierDefaultCommissionRate(matchedBrand?.tier, tierRates));
        return {
          id: it.id || crypto.randomUUID(),
          name: it.name,
          size: it.size || '',
          material: it.material || '',
          description: it.defectNotes || '',
          category: categories.find((c) => c.id === it.categoryId)?.name || '',
          categoryId: it.categoryId === '00000000-0000-0000-0000-000000000000' ? '' : it.categoryId || '',
          brandId: matchedBrand?.id || '',
          brand: matchedBrand?.name || '',
          brandTier: matchedBrand?.tier,
          commissionRate: itemRate,
          condition: `${it.conditionPercentage ?? 100}%`,
          conditionPercent: it.conditionPercentage ?? 100,
          listedPrice: it.listedPrice || 0,
          customerPayout: Math.round((it.listedPrice || 0) * (d.intakeType?.toLowerCase() === 'buyout' ? 0.5 : (100 - itemRate) / 100)),
          images: it.imageUrls || [],
        };
      });
      setItems(restoredItems);
    }
    setDraftBanner(null);
  };
  const handleDismissDraft = async (deleteOnServer = true) => {
    if (draftBanner && deleteOnServer) {
      try {
        await consignmentApi.deleteDraft(draftBanner.draftId);
        if (initialAppointment?.id) {
          await consignmentApi.deleteDraftByAppointment(initialAppointment.id);
        } else {
          await consignmentApi.deleteWalkInDraft();
        }
      } catch {
      }
    }
    setDraftBanner(null);
  };
  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const payload = {
        draftId: activeDraftId || undefined,
        appointmentId: initialAppointment?.id,
        intakeType: intakeType === 'buyout' ? ('Buyout' as const) : ('Consignment' as const),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        ...customerExtra,
        actualItemCount: items.length,
        termDays,
        commissionShop,
        note: batchNote,
        items: items.map((i) => {
          const itemBrand = brands.find((b) => b.id === i.brandId) || brands[0] || DEFAULT_BRANDS[0];
          const rate =
            i.commissionRate ??
            (itemBrand.defaultCommissionRate > 0
              ? itemBrand.defaultCommissionRate
              : getTierDefaultCommissionRate(itemBrand.tier, tierRates));
          return {
            name: i.name,
            categoryId: i.categoryId || '00000000-0000-0000-0000-000000000000',
            brandId: i.brandId || '00000000-0000-0000-0000-000000000000',
            size: i.size,
            material: i.material?.trim() || '',
            defectNotes: i.description?.trim() || undefined,
            conditionPercentage: i.conditionPercent,
            hasLabel: true,
            approvalStatus: 'Approved' as const,
            listedPrice: i.listedPrice,
            commissionRate: rate,
            purchasePrice: intakeType === 'buyout' ? Math.round(i.listedPrice * 0.5) : undefined,
            coverImageUrl: i.images && i.images.length > 0 ? i.images[0] : undefined,
            imageUrls: i.images && i.images.length > 0 ? i.images : undefined,
          };
        }),
      };
      const res = await consignmentApi.saveDraft(payload);
      setActiveDraftId(res.draftId);
      setDraftSaveSuccess(true);
      setTimeout(() => setDraftSaveSuccess(false), 3000);
    } catch {
      showReceptionError('Không thể lưu bản nháp lên máy chủ.');
    } finally {
      setSavingDraft(false);
    }
  };
  const handleClosePrintModal = () => {
    setPrintModalOpen(false);
    if (createdContract) {
      onSuccess(createdContract);
    }
    onClose();
  };
  const clearItemFormError = (field: string) => {
    setItemFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateItemForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!itemForm.name.trim()) errs.name = 'Vui lòng nhập tên sản phẩm.';
    if (!itemForm.brandId || !brands.some((b) => b.id === itemForm.brandId)) errs.brandId = 'Vui lòng chọn thương hiệu.';
    if (!itemForm.categoryId || !categories.some((c) => c.id === itemForm.categoryId)) errs.categoryId = 'Vui lòng chọn danh mục sản phẩm.';
    if (!itemForm.size) errs.size = 'Vui lòng chọn kích thước.';
    if (!validReceptionPrice(itemForm.listedPrice)) errs.listedPrice = 'Giá niêm yết phải từ 1 đến 999.999.999.999 đồng.';
    if (
      itemForm.conditionPercentInput.trim() === '' ||
      !Number.isInteger(itemForm.conditionPercent) ||
      itemForm.conditionPercent < 0 ||
      itemForm.conditionPercent > 100
    ) {
      errs.conditionPercent = 'Độ mới phải từ 0% đến 100%.';
    }
    if (
      intakeType === 'consignment' &&
      (itemForm.commissionRateInput.trim() === '' ||
        itemForm.commissionRate == null ||
        !Number.isFinite(itemForm.commissionRate) ||
        itemForm.commissionRate < 0 ||
        itemForm.commissionRate > 100)
    ) {
      errs.commissionRate = 'Hoa hồng shop từ 0% đến 100%.';
    }
    setItemFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveItemFromForm = () => {
    if (!validateItemForm()) return;

    const brandObj = brands.find((b) => b.id === itemForm.brandId);
    const categoryObj = categories.find((c) => c.id === itemForm.categoryId);
    const resolvedRate =
      itemForm.commissionRate ??
      (brandObj && brandObj.defaultCommissionRate > 0
        ? brandObj.defaultCommissionRate
        : getTierDefaultCommissionRate(brandObj?.tier, tierRates));

    const payout = Math.round(
      itemForm.listedPrice * (intakeType === 'buyout' ? 0.5 : (100 - resolvedRate) / 100),
    );

    if (editingItemId) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingItemId
            ? {
              ...it,
              name: capitalizeFirstLetter(itemForm.name.trim()),
              brandId: itemForm.brandId,
              brand: brandObj?.name || itemForm.brand,
              brandTier: brandObj?.tier,
              categoryId: itemForm.categoryId,
              category: categoryObj?.name || itemForm.category,
              size: itemForm.size,
              material: itemForm.material?.trim() || '',
              description: itemForm.description.trim() || undefined,
              condition: `${itemForm.conditionPercent}%`,
              conditionPercent: itemForm.conditionPercent,
              listedPrice: itemForm.listedPrice,
              commissionRate: resolvedRate,
              customerPayout: payout,
              images: itemForm.images,
            }
            : it,
        ),
      );
      setEditingItemId(null);
    } else {
      const newItem: ConsignmentItemRow = {
        id: crypto.randomUUID(),
        name: capitalizeFirstLetter(itemForm.name.trim()),
        brandId: itemForm.brandId,
        brand: brandObj?.name || itemForm.brand,
        brandTier: brandObj?.tier,
        categoryId: itemForm.categoryId,
        category: categoryObj?.name || itemForm.category,
        size: itemForm.size,
        material: itemForm.material?.trim() || '',
        description: itemForm.description.trim() || undefined,
        condition: `${itemForm.conditionPercent}%`,
        conditionPercent: itemForm.conditionPercent,
        listedPrice: itemForm.listedPrice,
        commissionRate: resolvedRate,
        customerPayout: payout,
        images: itemForm.images,
      };
      setItems((prev) => [...prev, newItem]);
    }

    setItemForm(emptyItemForm(commissionShop));
    setItemFormErrors({});
    setImageUploadError(null);
    setItemModalOpen(false);
    clearFieldError('items');
  };

  const handleOpenAddItemModal = () => {
    setEditingItemId(null);
    setItemForm(emptyItemForm(commissionShop));
    setItemFormErrors({});
    setImageUploadError(null);
    setItemModalOpen(true);
  };

  const handleCloseItemModal = () => {
    setItemModalOpen(false);
    setEditingItemId(null);
    setItemForm(emptyItemForm(commissionShop));
    setItemFormErrors({});
    setImageUploadError(null);
  };

  const handleStartEdit = (item: ConsignmentItemRow) => {
    setEditingItemId(item.id);
    const rate = item.commissionRate ?? commissionShop;
    setItemForm({
      name: capitalizeFirstLetter(item.name),
      brandId: item.brandId,
      brand: item.brand || '',
      categoryId: item.categoryId,
      category: item.category || '',
      size: item.size,
      material: item.material || '',
      description: item.description || '',
      conditionPercent: item.conditionPercent,
      conditionPercentInput: String(item.conditionPercent),
      listedPrice: item.listedPrice,
      commissionRate: item.commissionRate,
      commissionRateInput: String(rate),
      images: item.images || [],
    });
    setItemFormErrors({});
    setImageUploadError(null);
    setItemModalOpen(true);
  };

  const handleCancelEdit = () => {
    setEditingItemId(null);
    setItemForm(emptyItemForm(commissionShop));
    setItemFormErrors({});
    setImageUploadError(null);
    setItemModalOpen(false);
  };

  const handleRemoveItem = (id: string) => {
    if (editingItemId === id) {
      handleCancelEdit();
    }
    // Gỡ sản phẩm khỏi danh sách tiếp nhận mà không xóa tệp tin trên R2
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleContinueCustomer = () => {
    if (initialAppointment && !customerProfile) { showReceptionError('Vui lòng tải hồ sơ khách theo lịch hẹn trước khi tiếp tục.'); return; }
    const errors: Record<string, string> = {};
    const phone = customerPhone.trim() || initialAppointment?.customerPhone || '';
    const name = customerName.trim() || initialAppointment?.customerName || '';
    if (!phone) errors.customerPhone = 'Vui lòng nhập số điện thoại chủ ký gửi.';
    else if (!/^0\d{9}$/.test(phone)) errors.customerPhone = 'Số điện thoại phải gồm 10 chữ số bắt đầu bằng 0.';
    else if (!initialAppointment && verifiedPhone !== phone) errors.customerPhone = 'Vui lòng tra cứu số điện thoại trước khi tiếp tục.';
    if (!name) errors.customerName = 'Vui lòng nhập đầy đủ họ tên chủ ký gửi.';
    if (customerDirty) errors.customerName = 'Vui lòng bấm cập nhật hồ sơ khách hàng trước khi tiếp tục.';
    const bank = [customerExtra.bankCode, customerExtra.bankAccountNumber, customerExtra.bankAccountHolderName];
    if (bank.some(value => value.trim()) && bank.some(value => !value.trim())) {
      if (!customerExtra.bankCode.trim()) errors.bankCode = 'Vui lòng nhập ngân hàng.';
      if (!customerExtra.bankAccountNumber.trim()) errors.bankAccountNumber = 'Vui lòng nhập số tài khoản.';
      if (!customerExtra.bankAccountHolderName.trim()) errors.bankAccountHolderName = 'Vui lòng nhập tên chủ tài khoản.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) { showReceptionError('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ.'); return; }
    setReceptionStep(1);
  };

  const handleOpenPreview = async () => {
    const errors: Record<string, string> = {};
    const cleanName = customerName.trim() || initialAppointment?.customerName || '';
    const cleanPhone = customerPhone.trim() || initialAppointment?.customerPhone || '';

    if (!cleanPhone) {
      errors.customerPhone = 'Vui lòng nhập số điện thoại chủ ký gửi.';
    } else if (!/^0\d{9}$/.test(cleanPhone)) {
      errors.customerPhone = 'Số điện thoại phải gồm 10 chữ số bắt đầu bằng 0.';
    } else if (!initialAppointment && verifiedPhone !== cleanPhone) {
      errors.customerPhone = 'Vui lòng tra cứu số điện thoại trước khi tiếp tục.';
    }

    if (!cleanName) {
      errors.customerName = 'Vui lòng nhập đầy đủ họ tên chủ ký gửi.';
    }

    if (customerDirty) {
      errors.customerName = 'Vui lòng bấm cập nhật hồ sơ khách hàng trước khi tiếp tục.';
    }

    const bank = [customerExtra.bankCode, customerExtra.bankAccountNumber, customerExtra.bankAccountHolderName];
    if (bank.some((x) => x.trim()) && bank.some((x) => !x.trim())) {
      if (!customerExtra.bankCode.trim()) errors.bankCode = 'Vui lòng nhập ngân hàng.';
      if (!customerExtra.bankAccountNumber.trim()) errors.bankAccountNumber = 'Vui lòng nhập số tài khoản.';
      if (!customerExtra.bankAccountHolderName.trim()) errors.bankAccountHolderName = 'Vui lòng nhập tên chủ tài khoản.';
    }

    if (items.length === 0) {
      errors.items = 'Vui lòng thêm ít nhất 1 sản phẩm vào đợt ký gửi trước khi xem lại.';
    } else if (items.length > 500) {
      errors.items = 'Chỉ tiếp nhận tối đa 500 sản phẩm trong một đợt.';
    } else {
      items.forEach((i) => {
        if (!i.name.trim()) errors[`item_name_${i.id}`] = 'Vui lòng nhập tên sản phẩm.';
        if (!i.brandId || !brands.some((brand) => brand.id === i.brandId)) errors[`item_brand_${i.id}`] = 'Vui lòng chọn thương hiệu.';
        if (!i.categoryId || !categories.some((category) => category.id === i.categoryId)) errors[`item_category_${i.id}`] = 'Vui lòng chọn danh mục sản phẩm.';
        if (!i.size) errors[`item_size_${i.id}`] = 'Vui lòng chọn kích thước.';
        if (!validReceptionPrice(i.listedPrice)) errors[`item_price_${i.id}`] = 'Giá niêm yết phải từ 1 đến 999.999.999.999 đồng.';
        if (intakeType === 'consignment' && (i.commissionRate == null || i.commissionRate < 0 || i.commissionRate > 100)) {
          errors[`item_commission_${i.id}`] = 'Hoa hồng shop từ 0% đến 100%.';
        }
      });
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (['customerPhone', 'customerName', 'bankCode', 'bankAccountNumber', 'bankAccountHolderName'].some(key => errors[key])) setReceptionStep(0);
      showReceptionError('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ.');
      return;
    }

    setFieldErrors({});
    setPreviewLoading(true);
    try {
      const template = intakeType === 'consignment'
        ? await consignmentApi.getReceptionTemplate()
        : null;
      setReceptionTemplate(template || DEFAULT_RECEPTION_TEMPLATE);
      clearSignatures();
      setPreviewOpen(true);
      setReceptionStep(2);
    } catch {
      showReceptionError('Không thể tải mẫu hợp đồng hiện hành. Vui lòng thử lại trước khi ký.');
    } finally {
      setPreviewLoading(false);
    }
  };

  React.useEffect(() => {
    setItems(current => current.map(item => ({ ...item, customerPayout: Math.round(item.listedPrice * (intakeType === 'buyout' ? 0.5 : (100 - (item.commissionRate ?? 0)) / 100)) })));
  }, [intakeType]);

  const handleSubmitReception = async () => {
    if (!previewOpen || unsigned || readingSignature || submitting) {
      showReceptionError('Nhân viên và khách hàng cần xem lại, ký xác nhận trước khi lưu.');
      return;
    }
    const cleanName = customerName.trim() || initialAppointment?.customerName || '';
    const cleanPhone = customerPhone.trim() || initialAppointment?.customerPhone || '';

    const errors: Record<string, string> = {};
    if (!cleanPhone) {
      errors.customerPhone = 'Vui lòng nhập số điện thoại chủ ký gửi.';
    } else if (!/^0\d{9}$/.test(cleanPhone)) {
      errors.customerPhone = 'Số điện thoại phải gồm 10 chữ số bắt đầu bằng 0.';
    } else if (!initialAppointment && verifiedPhone !== cleanPhone) {
      errors.customerPhone = 'Vui lòng tra cứu số điện thoại trước khi tiếp tục.';
    }
    if (!cleanName) {
      errors.customerName = 'Vui lòng nhập đầy đủ họ tên chủ ký gửi.';
    }
    if (customerDirty) {
      errors.customerName = 'Vui lòng cập nhật hồ sơ khách hàng trước khi tiếp tục.';
    }
    const bank = [customerExtra.bankCode, customerExtra.bankAccountNumber, customerExtra.bankAccountHolderName];
    if (bank.some((x) => x.trim()) && bank.some((x) => !x.trim())) {
      if (!customerExtra.bankCode.trim()) errors.bankCode = 'Vui lòng nhập ngân hàng.';
      if (!customerExtra.bankAccountNumber.trim()) errors.bankAccountNumber = 'Vui lòng nhập số tài khoản.';
      if (!customerExtra.bankAccountHolderName.trim()) errors.bankAccountHolderName = 'Vui lòng nhập tên chủ tài khoản.';
    }
    if (items.length === 0) {
      errors.items = 'Vui lòng thêm ít nhất 1 sản phẩm vào đợt ký gửi.';
    } else if (items.length > 500) {
      errors.items = 'Chỉ tiếp nhận tối đa 500 sản phẩm trong một đợt.';
    } else {
      items.forEach((i) => {
        if (!i.name.trim()) errors[`item_name_${i.id}`] = 'Vui lòng nhập tên sản phẩm.';
        if (!i.brandId || !brands.some((b) => b.id === i.brandId)) errors[`item_brand_${i.id}`] = 'Vui lòng chọn thương hiệu.';
        if (!i.categoryId || !categories.some((c) => c.id === i.categoryId)) errors[`item_category_${i.id}`] = 'Vui lòng chọn danh mục sản phẩm.';
        if (!i.size) errors[`item_size_${i.id}`] = 'Vui lòng chọn kích thước.';
        if (!validReceptionPrice(i.listedPrice)) errors[`item_price_${i.id}`] = 'Giá niêm yết phải từ 1 đến 999.999.999.999 đồng.';
        if (intakeType === 'consignment' && (i.commissionRate == null || i.commissionRate < 0 || i.commissionRate > 100)) {
          errors[`item_commission_${i.id}`] = 'Hoa hồng shop từ 0% đến 100%.';
        }
      });
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setPreviewOpen(false);
      clearSignatures();
      setReceptionStep(['customerPhone', 'customerName', 'bankCode', 'bankAccountNumber', 'bankAccountHolderName'].some(key => errors[key]) ? 0 : 1);
      showReceptionError('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ.');
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const payload = {
        appointmentId: initialAppointment?.id,
        intakeType: intakeType === 'buyout' ? ('Buyout' as const) : ('Consignment' as const),
        signature: signature!,
        employeeSignature: employeeSignature!,
        templateVersion: receptionTemplate?.version,
        earlyWithdrawalFeeRate: intakeType === 'consignment' ? receptionTemplate?.earlyWithdrawalFeeRate : undefined,
        customerInfo: {
          fullName: cleanName,
          phoneNumber: cleanPhone,
          email: customerEmail.trim() || undefined,
          ...customerExtra,
        },
        actualItemCount: items.length,
        expiryHandling: expiryHandling,
        termDays,
        note: batchNote,
        items: items.map((i) => {
          const itemBrand = brands.find((b) => b.id === i.brandId) || brands[0] || DEFAULT_BRANDS[0];
          const rate =
            i.commissionRate ??
            (itemBrand.defaultCommissionRate > 0
              ? itemBrand.defaultCommissionRate
              : getTierDefaultCommissionRate(itemBrand.tier, tierRates));
          return {
            name: i.name,
            categoryId: i.categoryId || '00000000-0000-0000-0000-000000000000',
            brandId: i.brandId || '00000000-0000-0000-0000-000000000000',
            size: i.size,
            material: i.material?.trim() || '',
            defectNotes: i.description?.trim() || undefined,
            conditionPercentage: i.conditionPercent,
            hasLabel: true,
            approvalStatus: 'Approved' as const,
            listedPrice: i.listedPrice,
            commissionRate: rate,
            purchasePrice: intakeType === 'buyout' ? Math.round(i.listedPrice * 0.5) : undefined,
            coverImageUrl: i.images && i.images.length > 0 ? i.images[0] : undefined,
            imageUrls: i.images && i.images.length > 0 ? i.images : undefined,
          };
        }),
      };

      const result = await consignmentApi.createReception(payload);
      try {
        if (initialAppointment?.id) {
          await consignmentApi.deleteDraftByAppointment(initialAppointment.id);
        } else {
          await consignmentApi.deleteWalkInDraft();
        }
        if (activeDraftId) {
          await consignmentApi.deleteDraft(activeDraftId);
        }
      } catch {
      }
      setPreviewOpen(false);
      setCreatedContract(result);
      setReceptionStep(3);
      setPrintModalOpen(true);
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {
          status?: number;
          data?: {
            detail?: string;
            title?: string;
            message?: string;
            errors?: Record<string, string[]>;
          };
        };
      };
      let msg = '';
      if (axiosErr?.response?.data?.errors) {
        const errorEntries = Object.entries(axiosErr.response.data.errors);
        const errorList = errorEntries.map(([field, errs]) => `${field}: ${errs.join(', ')}`);
        msg = `Lỗi dữ liệu: ${errorList.join(' | ')}`;
      } else if (axiosErr?.response?.status === 404) {
        msg =
          axiosErr?.response?.data?.detail ||
          axiosErr?.response?.data?.message ||
          'Không tìm thấy API tiếp nhận (404 Not Found). Vui lòng restart lại Backend API (.NET) để nhận Controller mới.';
      } else {
        msg =
          axiosErr?.response?.data?.detail ||
          axiosErr?.response?.data?.message ||
          axiosErr?.response?.data?.title ||
          'Không thể kết nối hoặc lưu phiếu tiếp nhận lên máy chủ.';
      }
      showReceptionError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formatVND = (num: number) =>
    new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  const itemColumns: TableColumn<ConsignmentItemRow>[] = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: item => (
        <div className="flex min-w-44 items-center gap-3">
          <button
            type="button"
            onClick={() => setPhotoModalTarget({
              id: item.id,
              name: item.name,
              category: item.category,
              size: item.size,
              images: item.images || [],
            })}
            aria-label={`Xem và thêm ảnh cho ${item.name}`}
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-dashboard text-text-muted hover:border-brand-pink hover:text-brand-highlight focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
          >
            {item.images?.[0]
              ? <img src={item.images[0]} alt="" className="size-full object-cover" />
              : <Camera size={16} aria-hidden="true" />}
          </button>
          <div className="min-w-0">
            <p className="font-bold text-ink">{item.name}</p>
            <p className="text-xs text-text-muted">{item.images?.length || 0} ảnh</p>
          </div>
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Phân loại',
      render: item => (
        <div className="min-w-32 space-y-1 text-xs">
          <p className="font-semibold text-text-primary">{item.brand || '—'} · {item.category || '—'}</p>
          <p className="text-text-muted">Size {item.size || '—'}{item.material ? ` · ${item.material}` : ''} · Độ mới {item.conditionPercent}%</p>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Giá niêm yết',
      headerClassName: 'text-right',
      cellClassName: 'text-right whitespace-nowrap font-bold',
      render: item => formatVND(item.listedPrice),
    },
    {
      key: 'payout',
      header: 'Khách nhận',
      headerClassName: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: item => (
        <div>
          <p className="font-bold text-brand-highlight">{formatVND(item.customerPayout)}</p>
          <p className="text-xs text-text-muted">{intakeType === 'consignment' ? `Hoa hồng ${item.commissionRate ?? 20}%` : 'Mua đứt'}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      headerClassName: 'text-center',
      cellClassName: 'text-center',
      render: item => (
        <div className="flex justify-center gap-1">
          <button
            type="button"
            onClick={() => handleStartEdit(item)}
            aria-label={`Sửa ${item.name}`}
            className="rounded-control p-2 text-text-muted hover:bg-brand-pink-light hover:text-brand-highlight focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(item)}
            aria-label={`Xóa ${item.name}`}
            className="rounded-control p-2 text-text-muted hover:bg-state-danger-soft hover:text-state-danger focus-visible:outline-2 focus-visible:outline-state-danger"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  React.useEffect(() => {
    onBusyChange?.(submitting || savingDraft || previewLoading || uploadingFormImages || readingSignature || lookingUpCustomer);
  }, [onBusyChange, submitting, savingDraft, previewLoading, uploadingFormImages, readingSignature, lookingUpCustomer]);

  if (!open) return null;

  return (
    <div className={embedded ? "" : "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-brand-ink-deep/60 backdrop-blur-sm animate-in fade-in duration-200"}>

      <div className={embedded ? "relative flex w-full flex-col text-text-primary font-sans" : "relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl bg-surface-default shadow-2xl border border-border/70 overflow-y-auto text-text-primary font-sans"}>

        {!embedded && <div className={`flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/70 py-5 ${embedded ? 'px-0' : 'bg-surface-default px-8'}`}>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-pink-light text-brand-highlight shadow-xs">
              <FileText size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-bold text-brand-ink">
                  Phiếu tiếp nhận ký gửi
                </h2>
                <Badge variant="info">
                  {initialAppointment?.trackingNumber
                    ? `#${initialAppointment.trackingNumber}`
                    : 'Tiếp nhận trực tiếp'}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted">
                Hồ sơ tiếp nhận hàng ký gửi và thỏa thuận tỷ lệ hoa hồng trực tiếp tại quầy
              </p>
            </div>
          </div>

          {!embedded && <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phiếu tiếp nhận"
            className="flex h-9 w-9 items-center justify-center rounded-full text-text-muted hover:text-text-primary hover:bg-surface-dashboard transition"
          >
            <X size={20} />
          </button>}
        </div>}


        <div className={`flex-1 space-y-6 pt-2 text-base ${receptionStep >= 2 ? 'pb-2' : 'pb-5'} ${embedded ? '' : 'px-8 [scrollbar-gutter:stable]'}`}>


          <ReceptionTimeline steps={['Thông tin khách hàng', 'Sản phẩm', 'Xem lại và ký', 'Hoàn tất']} current={receptionStep} disabled={submitting || readingSignature || uploadingFormImages || savingDraft || previewLoading || lookingUpCustomer || !!photoModalTarget} canReturn={() => receptionStep < 3} onBack={step => { setPreviewOpen(false); setSignature(null); setReceptionStep(step); }} />
          {receptionStep === 0 && <>
          {draftBanner && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-state-info-border bg-state-info-soft/90 p-4 text-xs text-state-info shadow-xs animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="text-state-info-icon shrink-0" size={17} />
                <div>
                  <span className="font-extrabold text-state-info">
                    Tìm thấy bản nháp đợt tiếp nhận chưa hoàn tất
                  </span>
                  <span className="text-state-info-strong ml-1.5 font-medium">
                    (lưu lúc {new Date(draftBanner.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{' '}
                    ngày {new Date(draftBanner.savedAt).toLocaleDateString('vi-VN')} với {draftBanner.itemCount} sản phẩm).
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="rounded-xl bg-state-info-icon hover:bg-state-info-strong !text-surface-default px-3.5 py-1.5 font-bold text-xs shadow-xs transition active:scale-95"
                >
                  Khôi phục nháp
                </button>
                <button
                  type="button"
                  onClick={() => handleDismissDraft(true)}
                  className="rounded-xl border border-state-danger-border bg-state-danger-soft/80 px-3 py-1.5 font-semibold text-xs text-state-danger hover:bg-state-danger-soft transition"
                  title="Xóa bản nháp này khỏi máy chủ để không hỏi lại"
                >
                  Bỏ qua và Xóa nháp
                </button>
                <button
                  type="button"
                  onClick={() => handleDismissDraft(false)}
                  className="rounded-xl border border-state-info-border bg-surface-default/80 px-2.5 py-1.5 font-medium text-xs text-state-info-strong hover:bg-surface-default transition"
                  title="Tạm ẩn thông báo"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}


          {/* Card Thông tin khách hàng */}
          <Card title="Thông tin khách hàng" description={initialAppointment ? 'Hồ sơ khách theo lịch hẹn.' : undefined} className="!bg-surface-default !border-border">
            <div>
              <ReceptionCustomerLookup
                label="Tên hoặc số điện thoại" placeholder="Nhập tên hoặc số điện thoại để tìm khách hàng"
                value={customerQuery} error={fieldErrors.customerPhone} disabled={Boolean(initialAppointment)} loading={lookingUpCustomer}
                selected={Boolean(customerProfile || newCustomer)} showSearch={!initialAppointment}
                onSelect={candidate => void selectCustomer(candidate)}
                onCreate={() => { setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(true); setCustomerName(''); setCustomerPhone(/^0\d{9}$/.test(customerQuery.trim()) ? customerQuery.trim() : ''); setCustomerEmail(''); setGuestExtra(emptyExtra()); setCustomerMessage('Nhập thông tin để thêm khách hàng mới.'); }}
                onChange={value => { setCustomerQuery(value); clearFieldError('customerPhone'); setCustomerProfile(null); setSavedCustomer(null); setNewCustomer(false); setVerifiedPhone(''); setGuestExtra(emptyExtra()); setCustomerName(''); setCustomerPhone(''); setCustomerEmail(''); setCustomerMessage(''); }}
              />
              {customerMessage && <p role="status" className="mt-3 text-sm text-text-secondary">{customerMessage}</p>}
              {customerHistoryCount > 0 && <p className="mt-2 text-sm text-muted">Khách đã ký gửi {customerHistoryCount} món.</p>}
              {initialAppointment && !customerProfile && customerMessage && <Button className="mt-3" variant="outline" loading={lookingUpCustomer} onClick={() => void reloadAppointmentCustomer()}>Tải lại hồ sơ</Button>}
            </div>
            {(customerProfile || newCustomer) && <ReceptionCustomerFields
              value={{ fullName: customerName, phoneNumber: customerPhone, email: customerEmail, ...customerExtra }}
              errors={fieldErrors} isNew={newCustomer} canEdit={canUpdateCustomer} dirty={customerDirty} saving={lookingUpCustomer}
              onSave={newCustomer ? () => void createCustomer() : () => void saveCustomerProfile()}
              onChange={(field, value) => {
                clearFieldError(field === 'fullName' ? 'customerName' : field === 'phoneNumber' ? 'customerPhone' : field === 'email' ? 'customerEmail' : field);
                if (field === 'fullName') setCustomerName(value);
                else if (field === 'phoneNumber') setCustomerPhone(value);
                else if (field === 'email') setCustomerEmail(value);
                else if (customerProfile) setCustomerProfile(current => current ? { ...current, [field]: value } : null);
                else setGuestExtra(current => ({ ...current, [field]: value }));
              }}
            />}
          </Card>

          <Card className="!bg-surface-default !border-border" title="Thông tin đợt ký gửi" actions={switchAction}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <DatePicker label="Ngày ký tiếp nhận" value={signedAtDate} onChange={setSignedAtDate} />
              <Input
                variant="filter"
                label="Thời hạn (ngày)"
                type="number"
                min={1}
                max={365}
                value={termDaysInput}
                onChange={event => {
                  setTermDaysInput(event.target.value);
                  if (event.target.value) handleTermDaysChange(Number(event.target.value), false);
                }}
                onBlur={() => handleTermDaysChange(Number(termDaysInput) || 1)}
              />
              <Combobox
                label="Phương thức hoàn trả"
                value={expiryHandling}
                onChange={value => setExpiryHandling(value as 'Return' | 'Donate')}
                options={[{ value: 'Return', label: 'Khách nhận lại đồ khi hết hạn' }, { value: 'Donate', label: 'Quyên góp từ thiện theo chính sách' }]}
              />
              <div className="sm:col-span-2 lg:col-span-3">
                <Input variant="filter"
                  label="Ghi chú đợt"
                  value={batchNote}
                  onChange={event => setBatchNote(event.target.value)}
                  placeholder="Ghi chú thêm về đợt tiếp nhận (nếu có)..."
                />
              </div>
            </div>
            <p className="mt-3 text-sm font-medium text-brand-highlight">{dateRangeStr}</p>
          </Card>
          </>}
          {receptionStep === 1 && <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">

            <div className="rounded-2xl border border-border/80 bg-surface-default p-4.5 shadow-sm relative overflow-hidden">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-text-muted">
                  Số món đã tiếp nhận
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-dashboard text-text-muted">
                  <Package size={15} />
                </div>
              </div>
              <p className="mt-2 text-lg font-extrabold text-text-primary">
                {items.length} món
              </p>
              {initialAppointment && <p className="mt-0.5 text-xs font-medium text-text-muted">Dự kiến theo lịch hẹn: {initialAppointment.estimatedItemCount} món</p>}
            </div>


            <div className="rounded-2xl border border-border/80 bg-surface-default p-4.5 shadow-sm relative overflow-hidden">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-text-muted">
                  Tổng niêm yết
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-state-info-soft text-state-info">
                  <Tag size={15} />
                </div>
              </div>
              <p className="mt-2 text-lg font-extrabold text-text-primary">
                {formatVND(stats.totalListed)}
              </p>
            </div>


            <div className="rounded-2xl border border-brand-pink-light bg-brand-pink-surface p-4.5 shadow-sm relative overflow-hidden">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-brand-highlight">
                  Dự kiến khách nhận
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-pink-light text-brand-highlight">
                  <Coins size={15} />
                </div>
              </div>
              <p className="mt-2 text-lg font-extrabold text-brand-highlight">
                {formatVND(stats.totalCustomer)}
              </p>
            </div>


            <div className="rounded-2xl border border-border/80 bg-surface-default p-4.5 shadow-sm relative overflow-hidden">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-text-muted">
                  Dự kiến shop thu
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-dashboard text-text-muted">
                  <Receipt size={15} />
                </div>
              </div>
              <p className="mt-2 text-lg font-extrabold text-text-primary">
                {formatVND(stats.totalShop)}
              </p>
            </div>
          </div>


          {/* Card Danh sách sản phẩm dạng draft */}
          <Card
            className="!bg-surface-default !border-border [&>header]:!flex-nowrap [&>header>div]:min-w-0 [&>header>div]:flex-1 [&>header>button]:shrink-0"
            title={
              <div className="flex items-center gap-2.5">
                <span className="font-bold text-ink">Danh sách sản phẩm</span>
                <Badge variant="brand">{items.length} món</Badge>
              </div>
            }
            actions={<Button size="sm" onClick={handleOpenAddItemModal} startIcon={<Plus size={16} aria-hidden="true" />}>Thêm sản phẩm</Button>}
          >
            {fieldErrors.items && (
              <div className="mb-4 rounded-xl border border-state-danger-border bg-state-danger-soft p-3 text-xs font-semibold text-state-danger">
                {fieldErrors.items}
              </div>
            )}

            {items.length === 0 ? (
              <EmptyState
                icon={<Tag size={22} aria-hidden="true" />}
                title="Chưa có sản phẩm nào trong danh sách"
                className="!bg-surface-default"
              />
            ) : (
              <Table columns={itemColumns} data={items} rowKey="id" className="!border-border !bg-surface-default" />
            )}
          </Card>
          </>}
        </div>
        {receptionStep < 2 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-5">
          <div className="flex flex-wrap items-center gap-2">
            {!embedded && <Button variant="outline" onClick={onClose}>Hủy bỏ</Button>}
            {receptionStep === 1 && <Button variant="outline" onClick={() => setReceptionStep(0)}>Quay lại thông tin</Button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" loading={savingDraft} onClick={() => void handleSaveDraft()}>{draftSaveSuccess ? 'Đã lưu nháp' : 'Lưu nháp'}</Button>
            {receptionStep === 0 ? <Button disabled={lookingUpCustomer} onClick={handleContinueCustomer}>Tiếp tục đến sản phẩm</Button> : <Button loading={previewLoading} onClick={() => void handleOpenPreview()}>Xem lại và ký</Button>}
          </div>
        </div>}

      <Modal
        open={receptionStep === 1 && itemModalOpen}
        onClose={handleCloseItemModal}
        title={editingItemId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm tiếp nhận'}
        className="!max-w-6xl"
        disabled={uploadingFormImages || Boolean(photoModalTarget)}
        suspendFocusTrap={Boolean(photoModalTarget)}
        footerClassName="!justify-between !items-center"
        footer={<><p className="text-sm text-text-secondary">Dự kiến khách nhận: <strong className="text-brand-highlight">{formatVND(Math.round(itemForm.listedPrice * (intakeType === 'buyout' ? 0.5 : (100 - (itemForm.commissionRate ?? commissionShop)) / 100)))}</strong></p><Button onClick={handleSaveItemFromForm} disabled={uploadingFormImages} startIcon={editingItemId ? <CheckCircle2 size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}>{editingItemId ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</Button></>}
      >
        <div id="reception-item-form-section" className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] lg:divide-x lg:divide-border/70">
          {/* Cột trái: Thông tin sản phẩm */}
          <div className="pb-5 lg:pb-0 lg:pr-6 space-y-4">
            <h3 className="text-sm font-bold text-ink">Thông tin sản phẩm</h3>

            <Input variant="filter"
              label="Tên sản phẩm *"
              placeholder="VD: Áo khoác dạ nữ dáng dài..."
              value={itemForm.name}
              maxLength={200}
              error={itemFormErrors.name}
              onChange={event => {
                const formatted = capitalizeFirstLetter(event.target.value);
                setItemForm(prev => ({ ...prev, name: formatted }));
                clearItemFormError('name');
              }}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CatalogCombobox
                type="brands"
                label="Thương hiệu *"
                value={itemForm.brandId}
                error={itemFormErrors.brandId}
                menuClassName="max-h-48"
                items={brands}
                onChange={value => {
                  const brand = brands.find(b => b.id === value);
                  if (brand) selectItemBrand(brand);
                  else setItemForm(prev => ({ ...prev, brandId: '', brand: '' }));
                }}
                onCreated={item => {
                  const brand: BrandOption = { id: item.id, name: item.name, tier: item.tier ?? 'NoBrand', defaultCommissionRate: item.commissionRate ?? 0 };
                  setBrands(current => [...current, brand]);
                  selectItemBrand(brand);
                }}
              />
              <CatalogCombobox
                type="categories"
                label="Danh mục sản phẩm *"
                value={itemForm.categoryId}
                error={itemFormErrors.categoryId}
                menuClassName="max-h-48"
                items={categories}
                onChange={value => selectItemCategory(value, categories.find(c => c.id === value)?.name)}
                onCreated={item => {
                  setCategories(current => [...current, item]);
                  selectItemCategory(item.id, item.name);
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CatalogTextCombobox
                type="sizes"
                label="Kích thước *"
                value={itemForm.size}
                error={itemFormErrors.size}
                onChange={value => {
                  setItemForm(prev => ({ ...prev, size: value }));
                  clearItemFormError('size');
                }}
              />
              <CatalogTextCombobox
                type="materials"
                label="Chất liệu"
                value={itemForm.material || ''}
                menuClassName="max-h-48"
                onChange={value => setItemForm(prev => ({ ...prev, material: value }))}
              />
            </div>

            <div className={`grid grid-cols-1 gap-4 ${intakeType === 'consignment' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <SafeMoneyInput
                label="Giá niêm yết (đ) *"
                maxDigits={12}
                value={itemForm.listedPrice > 0 ? itemForm.listedPrice : null}
                error={itemFormErrors.listedPrice}
                onChange={val => {
                  setItemForm(prev => ({ ...prev, listedPrice: val ?? 0 }));
                  clearItemFormError('listedPrice');
                }}
              />
              <Input variant="filter"
                label="Độ mới (%)"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0 - 100"
                maxLength={3}
                value={itemForm.conditionPercentInput}
                error={itemFormErrors.conditionPercent}
                onCompositionStart={() => { percentComposingRef.current = true; }}
                onCompositionEnd={event => {
                  percentComposingRef.current = false;
                  const digits = event.currentTarget.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);
                  if (digits === '') {
                    setItemForm(prev => ({ ...prev, conditionPercentInput: '', conditionPercent: 0 }));
                    clearItemFormError('conditionPercent');
                    return;
                  }
                  const num = Number(digits);
                  setItemForm(prev => ({ ...prev, conditionPercentInput: digits, conditionPercent: num }));
                  if (num > 100) setItemFormErrors(prev => ({ ...prev, conditionPercent: 'Độ mới từ 0% đến 100%.' }));
                  else clearItemFormError('conditionPercent');
                }}
                onChange={event => {
                  if (percentComposingRef.current || (event.nativeEvent as InputEvent | undefined)?.isComposing) {
                    setItemForm(prev => ({ ...prev, conditionPercentInput: event.target.value }));
                    return;
                  }
                  const digits = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);
                  if (digits === '') {
                    setItemForm(prev => ({ ...prev, conditionPercentInput: '', conditionPercent: 0 }));
                    clearItemFormError('conditionPercent');
                    return;
                  }
                  const num = Number(digits);
                  if (num > 100) {
                    setItemForm(prev => ({ ...prev, conditionPercentInput: digits, conditionPercent: num }));
                    setItemFormErrors(prev => ({ ...prev, conditionPercent: 'Độ mới từ 0% đến 100%.' }));
                    return;
                  }
                  setItemForm(prev => ({ ...prev, conditionPercentInput: digits, conditionPercent: num }));
                  clearItemFormError('conditionPercent');
                }}
              />
              {intakeType === 'consignment' && (
                <Input variant="filter"
                  label="Hoa hồng shop (%)"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0 - 100"
                  maxLength={6}
                  value={itemForm.commissionRateInput}
                  error={itemFormErrors.commissionRate}
                  onCompositionStart={() => { commissionComposingRef.current = true; }}
                  onCompositionEnd={event => {
                    commissionComposingRef.current = false;
                    const cleaned = event.currentTarget.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
                    const dotIdx = cleaned.indexOf('.');
                    const rawWhole = (dotIdx >= 0 ? cleaned.slice(0, dotIdx) : cleaned).replace(/^0+(?=\d)/, '').slice(0, 3);
                    const rawFrac = dotIdx >= 0 ? cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2) : null;
                    const normalized = rawFrac === null ? rawWhole : `${rawWhole || '0'}.${rawFrac}`;
                    if (normalized === '') {
                      setItemForm(prev => ({ ...prev, commissionRateInput: '', commissionRate: undefined }));
                      clearItemFormError('commissionRate');
                      return;
                    }
                    const parsed = Number(normalized);
                    setItemForm(prev => ({
                      ...prev,
                      commissionRateInput: normalized,
                      commissionRate: Number.isFinite(parsed) ? parsed : undefined,
                    }));
                    if (!Number.isFinite(parsed) || parsed > 100) {
                      setItemFormErrors(prev => ({ ...prev, commissionRate: 'Hoa hồng shop từ 0% đến 100%.' }));
                    } else {
                      clearItemFormError('commissionRate');
                    }
                  }}
                  onChange={event => {
                    if (commissionComposingRef.current || (event.nativeEvent as InputEvent | undefined)?.isComposing) {
                      setItemForm(prev => ({ ...prev, commissionRateInput: event.target.value }));
                      return;
                    }
                    const cleaned = event.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
                    const dotIdx = cleaned.indexOf('.');
                    const rawWhole = (dotIdx >= 0 ? cleaned.slice(0, dotIdx) : cleaned).replace(/^0+(?=\d)/, '').slice(0, 3);
                    const rawFrac = dotIdx >= 0 ? cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2) : null;
                    const normalized = rawFrac === null ? rawWhole : `${rawWhole || '0'}.${rawFrac}`;
                    if (normalized === '') {
                      setItemForm(prev => ({ ...prev, commissionRateInput: '', commissionRate: undefined }));
                      clearItemFormError('commissionRate');
                      return;
                    }
                    const parsed = Number(normalized);
                    setItemForm(prev => ({
                      ...prev,
                      commissionRateInput: normalized,
                      commissionRate: Number.isFinite(parsed) ? parsed : undefined,
                    }));
                    if (!Number.isFinite(parsed) || parsed > 100) {
                      setItemFormErrors(prev => ({ ...prev, commissionRate: 'Hoa hồng shop từ 0% đến 100%.' }));
                    } else {
                      clearItemFormError('commissionRate');
                    }
                  }}
                />
              )}
            </div>

            <div>
              <label htmlFor="reception-item-notes" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink">
                Ghi chú thêm (nếu có)
              </label>
              <textarea
                id="reception-item-notes"
                rows={3}
                maxLength={500}
                value={itemForm.description}
                onChange={event => setItemForm(prev => ({ ...prev, description: event.target.value }))}
                placeholder="Ghi chú tình trạng hoặc mô tả sản phẩm..."
                className="w-full rounded-xl border border-border bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand-pink-focus focus:ring-2 focus:ring-brand-pink/30"
              />
            </div>
          </div>

          {/* Cột phải: Hình ảnh sản phẩm & Thông tin dự kiến */}
          <div className="min-w-0 pt-5 border-t border-border/70 lg:border-t-0 lg:pt-0 lg:pl-6 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">Hình ảnh sản phẩm</h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  startIcon={<Camera size={14} />}
                  onClick={() =>
                    setPhotoModalTarget({
                      id: 'form',
                      name: itemForm.name || 'Sản phẩm',
                      category: itemForm.category,
                      size: itemForm.size,
                      images: itemForm.images,
                    })
                  }
                >
                  Chụp camera
                </Button>
              </div>

              <input
                ref={modalFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={event => void handleUploadFormFiles(event.target.files)}
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => { if (!uploadingFormImages) modalFileInputRef.current?.click(); }}
                onKeyDown={event => {
                  if ((event.key === 'Enter' || event.key === ' ') && !uploadingFormImages) {
                    event.preventDefault();
                    modalFileInputRef.current?.click();
                  }
                }}
                onDragOver={event => { event.preventDefault(); setDragOverImages(true); }}
                onDragLeave={() => setDragOverImages(false)}
                onDrop={event => {
                  event.preventDefault();
                  setDragOverImages(false);
                  void handleUploadFormFiles(event.dataTransfer.files);
                }}
                className={`rounded-2xl border border-dashed px-4 py-6 text-center transition cursor-pointer ${
                  dragOverImages
                    ? 'border-brand-highlight bg-brand-pink-surface/70'
                    : 'border-brand-pink/45 bg-brand-pink-surface/30 hover:border-brand-highlight hover:bg-brand-pink-surface/50'
                } ${uploadingFormImages ? 'pointer-events-none opacity-70' : ''}`}
              >
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-brand-pink-light/70 text-brand-highlight">
                  {uploadingFormImages ? <Loader2 size={20} className="animate-spin" /> : <UploadCloud size={20} />}
                </div>
                <p className="text-xs font-medium text-ink">
                  {uploadingFormImages ? (
                    'Đang tải ảnh lên...'
                  ) : (
                    <>
                      Kéo thả ảnh vào đây hoặc <span className="font-bold text-brand-highlight">chọn tệp</span>
                    </>
                  )}
                </p>
                <p className="mt-1 text-[11px] text-muted">Hỗ trợ JPG, PNG (tối đa 10MB)</p>
              </div>

              {imageUploadError && (
                <p role="alert" className="text-xs font-medium text-state-danger">
                  {imageUploadError}
                </p>
              )}

              {itemForm.images.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div
                    ref={imageStripRef}
                    onScroll={() => {
                      syncImageCarousel();
                      setIsImageScrolling(true);
                      if (imageScrollTimerRef.current) clearTimeout(imageScrollTimerRef.current);
                      imageScrollTimerRef.current = setTimeout(() => setIsImageScrolling(false), 180);
                    }}
                    onWheel={(event) => {
                      const el = event.currentTarget;
                      if (el.scrollWidth > el.clientWidth && event.deltaY !== 0) {
                        event.preventDefault();
                        el.scrollBy({ left: event.deltaY, behavior: 'smooth' });
                      }
                    }}
                    className="flex min-w-0 flex-nowrap items-center gap-2.5 overflow-x-auto scroll-smooth snap-x snap-mandatory py-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                  >
                    <button
                      type="button"
                      disabled={uploadingFormImages}
                      onClick={() => modalFileInputRef.current?.click()}
                      title="Thêm ảnh"
                      aria-label="Thêm ảnh sản phẩm"
                      className="flex h-[70px] w-[70px] shrink-0 snap-start items-center justify-center rounded-xl border border-dashed border-brand-lavender/80 bg-white/80 text-brand-highlight transition duration-200 hover:border-brand-highlight hover:bg-brand-pink-surface active:scale-95 disabled:opacity-50"
                    >
                      <Plus size={18} />
                    </button>
                    {itemForm.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative h-[70px] w-[70px] shrink-0 snap-start rounded-xl border border-border bg-white shadow-2xs transition-all duration-300 ease-out animate-inv-pop hover:-translate-y-0.5 hover:shadow-md ${
                          isImageScrolling ? 'scale-[0.97] opacity-90' : 'scale-100 opacity-100'
                        }`}
                      >
                        <img src={url} alt={`Ảnh ${idx + 1}`} className="h-full w-full rounded-xl object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveFormImage(url)}
                          title="Xóa ảnh này"
                          aria-label={`Xóa ảnh ${idx + 1}`}
                          className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition hover:bg-state-danger-soft hover:text-state-danger"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {hasImageOverflow && (
                    <div className="flex items-center justify-center gap-1.5 pt-0.5" role="tablist" aria-label="Điều hướng ảnh sản phẩm">
                      {([0, 1, 2] as const).map((dotIndex) => {
                        const isActive = activeImageDot === dotIndex;
                        return (
                          <button
                            key={dotIndex}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`Xem nhóm ảnh ${dotIndex + 1}`}
                            onClick={() => scrollImageStripToDot(dotIndex)}
                            className={`h-2 rounded-full transition-all duration-300 ease-out cursor-pointer ${
                              isActive
                                ? 'w-5 bg-brand-highlight shadow-2xs'
                                : 'w-2 bg-brand-lavender/70 hover:bg-brand-pink/70'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-brand-pink-light/80 bg-white shadow-2xs">
              <div className="border-b border-brand-pink-light/60 bg-brand-pink-surface/80 px-4 py-2.5">
                <h4 className="text-xs font-bold text-ink">Thông tin dự kiến</h4>
              </div>
              <div className="space-y-2.5 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text-secondary">Giá niêm yết</span>
                  <span className="font-semibold text-ink">{formatVND(itemForm.listedPrice || 0)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text-secondary">Độ mới (%)</span>
                  <span className="font-semibold text-ink">{Number.isFinite(itemForm.conditionPercent) ? itemForm.conditionPercent : 0}%</span>
                </div>
                {intakeType === 'consignment' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-text-secondary">Hoa hồng shop (%)</span>
                    <span className="font-semibold text-ink">{itemForm.commissionRate ?? commissionShop}%</span>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-brand-pink-light/70 bg-brand-pink-surface/50 px-3.5 py-2.5">
                  <span className="font-semibold text-ink">Số tiền dự kiến nhận</span>
                  <span className="text-base font-extrabold text-brand-highlight">
                    {formatVND(
                      Math.round(
                        itemForm.listedPrice *
                        (intakeType === 'buyout'
                          ? 0.5
                          : (100 - (itemForm.commissionRate ?? commissionShop)) / 100),
                      ),
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        className="max-w-md"
        title="Xác nhận xóa sản phẩm"
        description="Sản phẩm sẽ bị gỡ khỏi danh sách tiếp nhận hiện tại."
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) {
                  handleRemoveItem(deleteTarget.id);
                }
                setDeleteTarget(null);
              }}
            >
              Xác nhận xóa
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-3 text-sm text-text-secondary">
            <p>
              Bạn có chắc chắn muốn xóa sản phẩm{' '}
              <span className="font-bold text-ink">{deleteTarget.name}</span> khỏi danh sách không?
            </p>
            <div className="rounded-xl border border-brand-pink-light/70 bg-brand-pink-surface/40 px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">Phân loại</span>
                <span className="font-semibold text-ink">
                  {[deleteTarget.brand, deleteTarget.category, deleteTarget.size]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">Giá niêm yết</span>
                <span className="font-bold text-brand-highlight">
                  {formatVND(deleteTarget.listedPrice)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {photoModalTarget && (
        <ItemPhotoModal
          open={Boolean(photoModalTarget)}
          onClose={() => setPhotoModalTarget(null)}
          itemName={photoModalTarget.name || 'Sản phẩm'}
          itemCategory={photoModalTarget.category || ''}
          itemSize={photoModalTarget.size || ''}
          images={photoModalTarget.images || []}
          onImagesChange={(newImages) =>
            handleImagesChange(photoModalTarget.id, newImages)
          }
        />
      )}


      {printModalOpen && createdContract && (
        <ReceptionPrintModal
          open={printModalOpen}
          embedded={embedded}
          onClose={handleClosePrintModal}
          contract={createdContract}
          items={items}
          commissionShop={commissionShop}
          signature={signature}
          employeeSignature={employeeSignature}
          terms={receptionTemplate?.effectiveTerms || receptionTemplate?.defaultTerms}
          note={batchNote}
          template={receptionTemplate}
          employee={{ name: user?.fullName || 'Nhân viên tiếp nhận', title: user?.roles?.[0] || 'Nhân viên tiếp nhận', phone: user?.phoneNumber }}
          customerDetails={{ email: customerEmail, identity: customerExtra.identityNumber, address: customerExtra.address, bankCode: customerExtra.bankCode, bankAccount: customerExtra.bankAccountNumber, bankHolder: customerExtra.bankAccountHolderName }}
        />
      )}

      {receptionStep === 2 && previewOpen && <Card className="!bg-white" title="Xem lại hợp đồng và ký tên" description="Kiểm tra thông tin và điều khoản, sau đó nhân viên ký ở Bên A, khách hàng ký ở Bên B.">
        <UnifiedContractSheet
          title={receptionTemplate?.title || (intakeType === 'buyout' ? 'BIÊN BẢN THU MUA ĐỨT HÀNG HÓA' : 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG')}
          organizationName={receptionTemplate?.organizationName || 'CỬA HÀNG OLD CLOTHES STORE (OCS)'}
          headerText={receptionTemplate?.headerText}
          footerText={receptionTemplate?.footerText}
          layout={receptionTemplate?.layout}
          content={intakeType === 'buyout' ? null : receptionTemplate?.content}
          feeRate={receptionTemplate?.earlyWithdrawalFeeRate}
          signedAt={signedDateObj.toISOString()}
          endsAt={endDate.toISOString()}
          expiryHandling={expiryHandling}
          employeeName={user?.fullName || 'Nhân viên tiếp nhận'}
          employeeTitle={user?.roles?.[0] || 'Nhân viên tiếp nhận'}
          employeePhone={user?.phoneNumber || null}
          customerName={customerName}
          customerPhone={customerPhone}
          customerEmail={customerEmail || null}
          customerIdentity={customerExtra.identityNumber || null}
          customerAddress={customerExtra.address || null}
          bankCode={customerExtra.bankCode || null}
          bankAccountNumber={customerExtra.bankAccountNumber || null}
          bankAccountHolderName={customerExtra.bankAccountHolderName || null}
          products={items.map((it, idx) => ({
            id: it.id,
            name: it.name,
            barcode: (it as any).barcode || `OCS-AUTO-${idx + 1}`,
            brandName: it.brand,
            categoryName: it.category,
            size: it.size,
            material: it.material,
            conditionPercentage: Number(it.condition.replace(/[^0-9]/g, '')) || 95,
            listedPrice: it.listedPrice,
            agreedCommissionRate: intakeType === 'consignment' ? it.commissionRate : 0,
            customerPayout: it.customerPayout,
          }))}
          terms={intakeType === 'buyout' ? BUYOUT_RECEPTION_TERMS : (receptionTemplate?.effectiveTerms || receptionTemplate?.defaultTerms)}
          batchNote={batchNote || null}
          isDraftPreview={true}
          employeeSignatureNode={
            <ContractSignature
              signer="employee"
              value={employeeSignature}
              onChange={setEmployeeSignature}
              disabled={submitting || readingSignature}
              onReadingChange={setReadingSignature}
              compact={true}
            />
          }
          signatureNode={
            <ContractSignature
              value={signature}
              onChange={setSignature}
              disabled={submitting || readingSignature}
              onReadingChange={setReadingSignature}
              compact={true}
            />
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Button variant="outline" disabled={submitting || readingSignature} onClick={() => { clearSignatures(); setPreviewOpen(false); setReceptionStep(1); }}>Quay lại sản phẩm</Button>
          <div className="flex flex-wrap items-center gap-3">
            {unsigned && <span className="text-xs font-medium text-state-warning-strong" role="status">Còn thiếu chữ ký của {unsigned}.</span>}
            <Button onClick={handleSubmitReception} loading={submitting} disabled={Boolean(unsigned) || readingSignature} startIcon={<CheckCircle2 size={16} aria-hidden="true" />}>Xác nhận và lưu phiếu tiếp nhận</Button>
          </div>
        </div>
      </Card>}
      </div>
    </div>
  );
};
