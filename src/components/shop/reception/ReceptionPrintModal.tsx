import React, { useState } from 'react';
import type { ContractImage } from '@/api/contracts';
import { Printer } from 'lucide-react';
import { Button, Card, Modal } from '@/components/shared';
import { dispatchGlobalToast } from '@/context/ToastContext';
import type { ReceptionContractResult } from '@/types';
import type { ConsignmentItemRow } from './ConsignmentReceptionModal';
import { UnifiedContractSheet, type UnifiedContractProduct } from '@/components/shop/UnifiedContractSheet';
import { printContractSheet } from '@/components/shop/printContractSheet';
import type { ContractLayout } from '@/utils/contractLayout';
import type { ContractNode } from '@/utils/contractDocument';

export const BUYOUT_RECEPTION_TERMS = 'Khách hàng xác nhận thông tin sản phẩm và mức giá thu mua được ghi trên phiếu.';

interface ReceptionPrintModalProps {
  open: boolean;
  embedded?: boolean;
  onClose: () => void;
  contract: ReceptionContractResult | null;
  items?: ConsignmentItemRow[];
  commissionShop?: number;
  signature?: ContractImage | null;
  employeeSignature?: ContractImage | null;
  terms?: string;
  note?: string | null;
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
    layout?: ContractLayout | null;
    content?: ContractNode | null;
    earlyWithdrawalFeeRate?: number;
  } | null;
}

export const ReceptionPrintModal: React.FC<ReceptionPrintModalProps> = ({
  open,
  embedded = false,
  onClose,
  contract,
  items = [],
  signature,
  employeeSignature,
  terms,
  note,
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
      await printContractSheet('reception-printable-sheet', contract.contractNumber);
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

  const dataUrl = (image?: ContractImage | null) => image ? `data:${image.contentType};base64,${image.data}` : null;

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
        organizationName={template?.organizationName}
        headerText={template?.headerText}
        footerText={template?.footerText}
        contractNumber={contract.contractNumber}
        signedAt={contract.signedAt}
        endsAt={contract.endsAt}
        expiryHandling={contract.expiryHandling || 'Return'}
        layout={template?.layout}
        content={contract.intakeType === 'Buyout' ? null : template?.content}
        feeRate={template?.earlyWithdrawalFeeRate}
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
        signatureDataUrl={dataUrl(signature)}
        employeeSignatureDataUrl={dataUrl(employeeSignature)}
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
