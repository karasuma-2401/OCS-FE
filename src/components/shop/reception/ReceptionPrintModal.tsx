import React, { useState } from 'react';
import type { ContractImage } from '@/api/contracts';
import { Printer } from 'lucide-react';
import { Button, Card, Modal } from '@/components/shared';
import { dispatchGlobalToast } from '@/context/ToastContext';
import type { ReceptionContractResult } from '@/types';
import type { ConsignmentItemRow } from './ConsignmentReceptionModal';
import { UnifiedContractSheet, type UnifiedContractProduct } from '@/components/shop/UnifiedContractSheet';

export const BUYOUT_RECEPTION_TERMS = 'Khách hàng xác nhận thông tin sản phẩm và mức giá thu mua được ghi trên phiếu.';
export interface StoreContactInfo {
  name: string;
  slogan: string;
  address: string;
  hotline: string;
  website: string;
  taxCode?: string;
}

export const DEFAULT_STORE_CONTACT: StoreContactInfo = {
  name: 'CỬA HÀNG OLD CLOTHES STORE (OCS)',
  slogan: 'Chuỗi Cửa Hàng và Ký Gửi Thời Trang Tuyển Chọn',
  address: '123 Đường Thời Trang, Quận 1, TP. Hồ Chí Minh',
  hotline: '1900 6868',
  website: 'ocs.fashion.vn',
};

interface ReceptionPrintModalProps {
  open: boolean;
  embedded?: boolean;
  onClose: () => void;
  contract: ReceptionContractResult | null;
  items?: ConsignmentItemRow[];
  commissionShop?: number;
  signature?: ContractImage | null;
  terms?: string;
  note?: string | null;
  storeInfo?: StoreContactInfo;
  employee?: {
    name: string;
    title?: string | null;
    phone?: string | null;
  };
  customerDetails?: {
    email?: string | null;
    identity?: string | null;
    address?: string | null;
    bankCode?: string | null;
    bankAccount?: string | null;
    bankHolder?: string | null;
  };
  title?: string;
  referenceNotice?: string;
  template?: {
    title?: string;
    organizationName?: string;
    headerText?: string;
    footerText?: string;
    defaultTerms?: string;
  } | null;
}

export const ReceptionPrintModal: React.FC<ReceptionPrintModalProps> = ({
  open,
  embedded = false,
  onClose,
  contract,
  items = [],
  signature,
  terms,
  note,
  storeInfo = DEFAULT_STORE_CONTACT,
  employee,
  customerDetails,
  title = 'Phiếu tiếp nhận và Hợp đồng',
  referenceNotice,
  template,
}) => {
  const [printing, setPrinting] = useState(false);

  if (!open || !contract) return null;

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const sheet = document.getElementById('reception-printable-sheet');
      if (!sheet) {
        window.print();
        return;
      }

      // Pre-decode all images
      const images = Array.from(sheet.querySelectorAll<HTMLImageElement>('img'));
      await Promise.race([
        Promise.all(images.map(image => image.decode().catch(() => {}))),
        new Promise(resolve => setTimeout(resolve, 800)),
      ]);
      await Promise.race([
        document.fonts.ready.catch(() => {}),
        new Promise(resolve => setTimeout(resolve, 500)),
      ]);

      // Create an invisible iframe for isolated, clean printing
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow?.document;
      if (!frameDoc) {
        window.print();
        return;
      }

      // Collect all stylesheets from current document
      const styleSheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
        .map(el => el.outerHTML)
        .join('\n');

      frameDoc.open();
      frameDoc.write(`
        <!DOCTYPE html>
        <html lang="vi">
          <head>
            <meta charset="utf-8" />
            <title>${title} - #${contract.contractNumber}</title>
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet">
            ${styleSheets}
            <style>
              @page {
                size: A4 portrait;
                margin: 8mm 10mm;
              }
              *, *::before, *::after {
                box-sizing: border-box;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: var(--color-surface-default, #ffffff) !important;
                color: #000000 !important;
                font-family: var(--font-sans, "Be Vietnam Pro", system-ui, -apple-system, sans-serif) !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              #reception-printable-sheet {
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                width: 100% !important;
                max-width: 100% !important;
                position: static !important;
              }
              table {
                width: 100% !important;
                border-collapse: collapse !important;
                page-break-inside: auto;
              }
              tr {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
              .signature-block {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
              }
            </style>
          </head>
          <body>
            ${sheet.outerHTML}
          </body>
        </html>
      `);
      frameDoc.close();

      iframe.contentWindow?.focus();
      setTimeout(() => {
        try {
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1500);
        }
      }, 300);
    } catch {
      dispatchGlobalToast({ variant: 'error', message: 'Không thể mở hộp thoại in. Vui lòng thử lại.' });
    } finally {
      setPrinting(false);
    }
  };

  const sheetProducts: UnifiedContractProduct[] =
    contract.createdProducts && contract.createdProducts.length > 0
      ? contract.createdProducts.map((p, idx) => {
          const itemMeta = items.find(it => it.id === p.id) || items[idx];
          return {
            id: p.id || `cp-${idx}`,
            name: p.name,
            barcode: p.barcode,
            size: itemMeta?.size || '',
            brandName: itemMeta?.brand || '',
            material: itemMeta?.material || '',
            categoryName: itemMeta?.category || 'Khác',
            conditionPercentage: Number(itemMeta?.condition?.replace(/[^0-9]/g, '')) || 95,
            listedPrice: p.listedPrice,
            agreedCommissionRate: p.commissionRate,
            customerPayout: p.customerPayout,
          };
        })
      : items.map(it => ({
          id: it.id,
          name: it.name,
          barcode: (it as any).barcode || '—',
          size: it.size || '',
          brandName: it.brand || '',
          material: it.material || '',
          categoryName: it.category || 'Khác',
          conditionPercentage: Number(it.condition.replace(/[^0-9]/g, '')) || 95,
          listedPrice: it.listedPrice,
          agreedCommissionRate: it.commissionRate,
          customerPayout: it.customerPayout,
        }));

  const signatureDataUrl = signature
    ? `data:${signature.contentType};base64,${signature.data}`
    : null;

  const printButton = <Button onClick={() => void handlePrint()} loading={printing} loadingText="Đang chuẩn bị..." disabled={Boolean(referenceNotice)} startIcon={<Printer size={16} aria-hidden="true" />}>In / lưu PDF</Button>;
  const content = <>
      {referenceNotice && (
        <p role="note" className="mb-4 rounded-xl border border-state-warning-icon bg-state-warning-soft p-3 font-bold text-state-warning-strong text-xs print:hidden">
          BẢN THAM KHẢO: {referenceNotice}
        </p>
      )}

      <UnifiedContractSheet
        title={
          contract.intakeType === 'Buyout'
            ? 'BIÊN BẢN THU MUA ĐỨT HÀNG HÓA'
            : template?.title || 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG'
        }
        organizationName={template?.organizationName || storeInfo.name}
        headerText={template?.headerText}
        footerText={template?.footerText}
        contractNumber={contract.contractNumber}
        signedAt={contract.signedAt}
        endsAt={contract.endsAt}
        expiryHandling={contract.expiryHandling || 'Return'}
        storeAddress={storeInfo.address}
        storeHotline={storeInfo.hotline}
        storeWebsite={storeInfo.website}
        employeeName={employee?.name || 'Nhân viên tiếp nhận'}
        employeeTitle={employee?.title}
        employeePhone={employee?.phone}
        customerName={contract.customerName}
        customerPhone={contract.customerPhone}
        customerEmail={customerDetails?.email || null}
        customerIdentity={customerDetails?.identity || null}
        customerAddress={customerDetails?.address || null}
        bankCode={customerDetails?.bankCode || null}
        bankAccountNumber={customerDetails?.bankAccount || null}
        bankAccountHolderName={customerDetails?.bankHolder || null}
        products={sheetProducts}
        terms={terms || template?.defaultTerms || (contract.intakeType === 'Buyout' ? BUYOUT_RECEPTION_TERMS : undefined)}
        batchNote={note || null}
        signatureDataUrl={signatureDataUrl}
        printableId="reception-printable-sheet"
      />

      {items.some(it => it.images && it.images.length > 0) && (
        <section className="print:hidden mt-6 rounded-2xl border border-state-neutral-border bg-state-neutral-soft p-4 space-y-3">
          <h3 className="font-extrabold uppercase text-xs text-state-neutral">Ảnh sản phẩm tiếp nhận (Xem trên màn hình)</h3>
          {items.filter(it => it.images && it.images.length > 0).map(it => (
            <figure key={it.id} className="space-y-1">
              <figcaption className="font-bold text-xs text-state-neutral">{it.name}</figcaption>
              <div className="flex flex-wrap gap-2">
                {it.images?.map((url, index) => (
                  <img key={`${url}-${index}`} src={url} alt={`${it.name} - ảnh ${index + 1}`} className="h-24 w-24 rounded object-cover border border-border" />
                ))}
              </div>
            </figure>
          ))}
        </section>
      )}
  </>;
  if (embedded) return <Card className="!bg-surface-default" title="Hoàn tất tiếp nhận" description={`Mã hợp đồng: ${contract.contractNumber}`}>
    {content}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
      <Button variant="outline" disabled={printing} onClick={onClose}>Hoàn tất</Button>
      {printButton}
    </div>
  </Card>;
  return <Modal open={open} onClose={onClose} title={title} description={`Mã hợp đồng: ${contract.contractNumber}`} className="!max-w-4xl" closeOnBackdrop={false} disabled={printing} footer={printButton}>
    {content}
  </Modal>;
};
