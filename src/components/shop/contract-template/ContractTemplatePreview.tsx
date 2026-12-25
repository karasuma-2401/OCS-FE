import { useDeferredValue, useEffect, useRef, useState } from 'react';
import type { ContractTemplate } from '@/api/contracts';
import { UnifiedContractSheet } from '@/components/shop/UnifiedContractSheet';
import { FEE_RATE_TOKEN } from '@/components/shop/ContractTermsRichText';
import { DEFAULT_CONTRACT_LAYOUT, layoutMeasureErrors, resolveContractLayout, type LayoutMeasure } from '@/utils/contractLayout';

export const TEMPLATE_PREVIEW_ID = 'contract-template-preview-sheet';
const A4_WIDTH = (210 / 25.4) * 96;
const SAMPLE_FEE_RATE = '10';
const SAMPLE_PRODUCTS = [
  { id: '1', name: 'Áo khoác denim', barcode: 'OCS-MAU-001', size: 'M', material: 'Denim', conditionPercentage: 90, listedPrice: 250000, agreedCommissionRate: 20, brandName: "Levi's", categoryName: 'Áo khoác' },
  { id: '2', name: 'Đầm linen dáng suông', barcode: 'OCS-MAU-002', size: 'S', material: 'Linen', conditionPercentage: 95, listedPrice: 320000, agreedCommissionRate: 20, brandName: 'Zara', categoryName: 'Đầm' },
];

/** Tờ hợp đồng với dữ liệu mẫu, thu nhỏ vừa khung và đổi theo nội dung đang nhập. */
export function ContractTemplatePreview({ template }: { template: ContractTemplate }) {
  const shown = useDeferredValue(template);
  const frame = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [signedAt] = useState(() => new Date());

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / A4_WIDTH)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  // Số đang gõ dở hoặc ngoài khoảng cho phép thì tạm hiện theo giá trị chuẩn.
  const layout = resolveContractLayout(shown.layout);
  for (const key of Object.keys(layoutMeasureErrors(layout)) as LayoutMeasure[]) layout[key] = DEFAULT_CONTRACT_LAYOUT[key];
  const termDays = Number(shown.defaultTermDays) || 60;

  return <div ref={frame} className="overflow-hidden">
    <div style={{ zoom, width: A4_WIDTH }} className="mx-auto">
      <UnifiedContractSheet
        printableId={TEMPLATE_PREVIEW_ID}
        title={shown.title}
        organizationName={shown.organizationName}
        headerText={shown.headerText}
        footerText={shown.footerText}
        layout={layout}
        contractNumber="HD-MAU-001"
        signedAt={signedAt.toISOString()}
        endsAt={new Date(signedAt.getTime() + termDays * 86400000).toISOString()}
        expiryHandling={shown.defaultExpiryHandling}
        employeeName="Trần Thị Mẫu"
        employeeTitle="Nhân viên"
        employeePhone="0900000001"
        customerName="Nguyễn Văn Mẫu"
        customerPhone="0900000000"
        customerIdentity="000000000000"
        customerAddress="Địa chỉ của khách hàng"
        products={SAMPLE_PRODUCTS}
        terms={shown.defaultTerms.replaceAll(FEE_RATE_TOKEN, SAMPLE_FEE_RATE).replaceAll('{{EARLY_WITHDRAWAL_FEE_RATE}}', SAMPLE_FEE_RATE)}
      />
    </div>
  </div>;
}
