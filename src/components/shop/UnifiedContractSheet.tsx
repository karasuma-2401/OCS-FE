import type { CSSProperties, FC, ReactNode } from 'react';
import { ContractTermsView } from '@/components/shop/ContractTermsRichText';
import { ContractDocumentBody, documentStyle } from '@/components/shop/contract-document/ContractDocumentBody';
import { contractFontStack, resolveContractLayout, type ContractLayout } from '@/utils/contractLayout';
import { contractFieldValues, type ContractNode } from '@/utils/contractDocument';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export interface UnifiedContractProduct {
  id?: string;
  name: string;
  barcode?: string;
  size?: string;
  material?: string | null;
  description?: string | null;
  conditionPercentage?: number;
  listedPrice: number;
  agreedCommissionRate?: number | null;
  customerPayout?: number;
  brandName?: string;
  categoryName?: string;
}

export interface UnifiedContractSheetProps {
  // Nội dung và cách trình bày của mẫu
  title?: string | null;
  organizationName?: string | null;
  /** Lời dẫn sau phần thông tin hai bên. */
  headerText?: string | null;
  footerText?: string | null;
  /** Bỏ trống thì trình bày theo thể thức chuẩn. */
  layout?: ContractLayout | null;
  /** Tài liệu soạn trên trang mẫu. Bỏ trống (biên bản mua đứt, máy chủ bản cũ) thì dựng từ các ô nội dung phía trên. */
  content?: ContractNode | null;
  feeRate?: number | null;

  contractNumber?: string | null;
  signedAt?: string | null;
  endsAt?: string | null;
  expiryHandling?: 'Return' | 'Donate' | string | null;

  // Bên A (Cửa hàng / Bên nhận ký gửi)
  employeeName?: string | null;
  employeeTitle?: string | null;
  employeePhone?: string | null;

  // Bên B (Khách hàng / Bên ký gửi)
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerIdentity?: string | null;
  customerAddress?: string | null;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolderName?: string | null;

  products?: UnifiedContractProduct[];

  terms?: string | null;
  batchNote?: string | null;

  signatureDataUrl?: string | null;
  signatureNode?: ReactNode; // Interactive signature canvas (e.g. ContractSignature)
  /** Chữ ký nhân viên lập hợp đồng; hợp đồng cũ không có thì để trống. */
  employeeSignatureDataUrl?: string | null;
  employeeSignatureNode?: ReactNode;

  printableId?: string; // default "contract-printable-sheet"
  className?: string;
  isDraftPreview?: boolean;
}

export const formatVndPrice = (value: number | null | undefined): string => {
  if (value == null || Number.isNaN(value)) return '0 đ';
  return new Intl.NumberFormat('vi-VN').format(Math.round(value)) + ' đ';
};

const amount = (value: number) => new Intl.NumberFormat('vi-VN').format(Math.round(value));

const dateParts = (isoString?: string | null) => {
  const parsed = isoString ? new Date(isoString) : new Date();
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return { long: `ngày ${day} tháng ${month} năm ${date.getFullYear()}`, short: `${day}/${month}/${date.getFullYear()}` };
};

const textLines = (text?: string | null) => (text ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const joinText = (...values: (string | null | undefined)[]) => values.map(value => value?.trim()).filter(Boolean).join(' - ');

const NUMERALS = ['I', 'II', 'III'];
const COLUMN_WIDTHS = ['7.5%', '35.5%', '10%', '9%', '14.5%', '9%', '14.5%'];
const DEFAULT_TITLE = 'HỢP ĐỒNG DỊCH VỤ KÝ GỬI THỜI TRANG';
const CELL = 'border border-black px-1.5 py-1 align-top';

/** Tờ hợp đồng A4 dựng theo cách trình bày của mẫu; bố cục giữ khớp với ContractPdfDocument ở backend. */
export const UnifiedContractSheet: FC<UnifiedContractSheetProps> = ({
  title,
  organizationName,
  headerText,
  footerText,
  layout: savedLayout,
  content,
  feeRate,
  contractNumber,
  signedAt,
  endsAt,
  expiryHandling = 'Return',
  employeeName,
  employeeTitle,
  employeePhone,
  customerName,
  customerPhone,
  customerEmail,
  customerIdentity,
  customerAddress,
  bankCode,
  bankAccountNumber,
  bankAccountHolderName,
  products,
  terms,
  batchNote,
  signatureDataUrl,
  signatureNode,
  employeeSignatureDataUrl,
  employeeSignatureNode,
  printableId = 'contract-printable-sheet',
  className = '',
  isDraftPreview = false,
}) => {
  useDocumentTitle(joinText(title || DEFAULT_TITLE, contractNumber || (isDraftPreview ? 'Bản xem trước' : null)));
  const layout = resolveContractLayout(savedLayout);
  const { fontSize } = layout;
  const font = contractFontStack(layout.fontFamily);
  const pageMargin = `${layout.marginTop}mm ${layout.marginRight}mm ${layout.marginBottom}mm ${layout.marginLeft}mm`;
  // Màn hình hẹp hơn khổ A4 thì thu lề theo tỷ lệ của tờ giấy.
  const inset = (mm: number) => `min(${mm}mm, ${((mm / 210) * 100).toFixed(2)}%)`;

  const signed = dateParts(signedAt);
  const ends = dateParts(endsAt || new Date(Date.now() + 60 * 86400000).toISOString());
  const organization = organizationName || 'CỬA HÀNG OLD CLOTHES STORE (OCS)';
  const placeAndDate = layout.place ? `${layout.place}, ${signed.long}` : signed.long.replace('ngày', 'Ngày');
  const number = `Số: ${contractNumber || (isDraftPreview ? '(cấp khi lưu)' : '')}`;
  // Cỡ chữ Quốc hiệu nhỏ hơn Tiêu ngữ một bậc theo thể thức.
  const small = Math.min(13, fontSize - 1) - (layout.fontFamily === 'Arial' ? 1 : 0);

  const rows = (Array.isArray(products) ? products : []).map(product => ({
    ...product,
    payout: product.customerPayout ?? (product.agreedCommissionRate == null ? null : (product.listedPrice || 0) * (1 - product.agreedCommissionRate / 100)),
  }));

  const national = <div className="text-center" style={{ lineHeight: 1.2 }}>
    <p className="font-bold" style={{ fontSize: `${small}pt` }}>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
    <p className="font-bold" style={{ fontSize: `${small + 1}pt` }}><span className="inline-block border-b border-black pb-0.5">Độc lập - Tự do - Hạnh phúc</span></p>
  </div>;
  const store = <div className="text-center" style={{ lineHeight: 1.2 }}>
    <h1 className="font-bold uppercase" style={{ fontSize: `${small}pt` }}>{organization}</h1>
    <div className="mx-auto mt-1 w-2/5 max-w-28 border-t border-black" />
  </div>;
  const numberLine = <p className="mt-1.5 text-center [overflow-wrap:anywhere]">{number}</p>;
  const dateLine = <p className="mt-1.5 text-center italic">{placeAndDate}</p>;

  const party = (label: string, name: string, details: [string, string | null | undefined][]) => <div className="contract-party">
    <p className="break-after-avoid text-left indent-0 font-bold">{label}: {name}</p>
    {details.map(([detail, value]) => value?.trim() ? <p key={detail} className="mt-0.5 indent-0">{detail}: {value.trim()}</p> : null)}
  </div>;

  const productSection = rows.length === 0 ? <p>Chưa có sản phẩm nào trong danh mục hợp đồng.</p> : <div className="overflow-x-auto">
    <table className="w-full table-fixed border-collapse break-words text-left indent-0 @max-[30rem]:min-w-[36rem]" style={{ fontSize: `${fontSize - 2}pt`, lineHeight: 1.25 }}>
      <colgroup>{COLUMN_WIDTHS.map((width, index) => <col key={index} style={{ width }} />)}</colgroup>
      <thead>
        <tr className="text-center">
          {['STT', 'Tên hàng hóa', 'Kích cỡ', 'Độ mới', 'Giá niêm yết (đồng)', 'Hoa hồng', 'Bên B dự kiến nhận (đồng)'].map(heading =>
            <th key={heading} scope="col" className="border border-black px-1 py-1 text-center align-middle font-bold">{heading}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((item, index) => <tr key={item.id || index}>
          <td className={`${CELL} text-center`}>{index + 1}</td>
          <td className={CELL}>
            <p>{item.name}</p>
            <p>Mã: {item.barcode || 'chưa cấp'}</p>
            {joinText(item.categoryName, item.brandName) && <p>{joinText(item.categoryName, item.brandName)}</p>}
            {item.material && <p>Chất liệu: {item.material}</p>}
          </td>
          <td className={`${CELL} text-center`}>{item.size || '—'}</td>
          <td className={`${CELL} text-center`}>{item.conditionPercentage ? `${item.conditionPercentage}%` : '—'}</td>
          <td className={`${CELL} text-right`}>{amount(item.listedPrice || 0)}</td>
          <td className={`${CELL} text-center`}>{item.agreedCommissionRate == null ? '—' : `${item.agreedCommissionRate}%`}</td>
          <td className={`${CELL} text-right`}>{item.payout == null ? '—' : amount(item.payout)}</td>
        </tr>)}
        <tr className="font-bold">
          <td colSpan={4} className={CELL}>Tổng cộng: {rows.length} sản phẩm</td>
          <td className={`${CELL} text-right`}>{amount(rows.reduce((sum, item) => sum + (item.listedPrice || 0), 0))}</td>
          <td className={CELL} />
          <td className={`${CELL} text-right`}>{rows.some(item => item.payout == null) ? '—' : amount(rows.reduce((sum, item) => sum + (item.payout ?? 0), 0))}</td>
        </tr>
      </tbody>
    </table>
  </div>;

  const sections: [string, ReactNode][] = [
    ['THỜI HẠN VÀ XỬ LÝ KHI HẾT HẠN', <>
      <p>Thời hạn hợp đồng: từ ngày {signed.short} đến hết ngày {ends.short}.</p>
      <p>Sản phẩm chưa bán khi hết hạn: {expiryHandling === 'Donate' ? 'quyên góp từ thiện theo chính sách của Bên A' : 'trả lại cho Bên B'}.</p>
      {batchNote && <p>Ghi chú: {batchNote}</p>}
    </>],
    ['ĐIỀU KHOẢN THỎA THUẬN', terms ? <ContractTermsView value={terms} /> : <p>Chưa có nội dung điều khoản.</p>],
  ];
  sections.splice(layout.productsPosition === 'afterTerms' ? 2 : 0, 0, ['DANH MỤC HÀNG HÓA KÝ GỬI', productSection]);

  const signatureOf = (node: ReactNode, dataUrl: string | null | undefined, alt: string) =>
    node ? <div className="min-h-[80pt] w-full px-2 py-1 font-sans text-sm leading-normal">{node}</div>
      : dataUrl ? <img src={dataUrl} alt={alt} className="max-h-[72pt] max-w-[85%] object-contain" /> : null;
  const employeeSignatureArea = signatureOf(employeeSignatureNode, employeeSignatureDataUrl, 'Chữ ký nhân viên lập hợp đồng');
  const customerSignatureArea = signatureOf(signatureNode, signatureDataUrl, 'Chữ ký khách hàng');

  const storeSignature = <div key="store" className="min-w-0">
    <p className="font-bold">ĐẠI DIỆN BÊN A</p>
    <p className="italic" style={{ fontSize: `${fontSize - 1}pt` }}>(Ký, ghi rõ họ tên)</p>
    <div className="flex min-h-[80pt] items-center justify-center">{employeeSignatureArea}</div>
    <p className="font-bold">{employeeName || 'Nhân viên cửa hàng'}</p>
  </div>;
  const customerSignature = <div key="customer" className="min-w-0">
    <p className="font-bold">ĐẠI DIỆN BÊN B</p>
    <p className="italic" style={{ fontSize: `${fontSize - 1}pt` }}>(Ký, ghi rõ họ tên)</p>
    <div className="flex min-h-[80pt] items-center justify-center">{customerSignatureArea}</div>
    <p className="font-bold">{customerName || 'Khách hàng'}</p>
  </div>;

  return (
    <div className={`unified-contract-sheet-wrapper @container/contract-sheet ${className}`}>
      {/* Dùng khi in bằng phím tắt của trình duyệt; nút In dùng printContractSheet để có thêm số trang. */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: ${pageMargin};
          }
          body {
            background: white !important;
            color: black !important;
          }
          body:not([data-print-mode="barcode"]) * {
            visibility: hidden !important;
          }
          body:not([data-print-mode="barcode"]) #${printableId},
          body:not([data-print-mode="barcode"]) #${printableId} * {
            visibility: visible !important;
          }
          body:not([data-print-mode="barcode"]) #${printableId} {
            position: relative !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          body[data-print-mode="barcode"] #${printableId},
          body[data-print-mode="barcode"] #${printableId} *,
          body[data-print-mode="barcode"] .unified-contract-sheet-wrapper,
          body[data-print-mode="barcode"] .unified-contract-sheet-wrapper * {
            display: none !important;
            visibility: hidden !important;
            position: absolute !important;
            left: -99999px !important;
            top: -99999px !important;
            width: 0 !important;
            height: 0 !important;
            overflow: hidden !important;
          }
          #${printableId} tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          #${printableId} .signature-block {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {content ? <div
        id={printableId}
        data-page-margin={pageMargin}
        data-page-font={font}
        data-page-number={layout.showPageNumbers ? `${fontSize}pt` : undefined}
        className="relative mx-auto w-[210mm] max-w-full select-text border border-border bg-white shadow-card"
        style={{ ...documentStyle(layout), padding: `${inset(layout.marginTop)} ${inset(layout.marginRight)} ${inset(layout.marginBottom)} ${inset(layout.marginLeft)}` }}
      >
        {isDraftPreview && <p className="absolute right-[7%] top-[5mm] text-[9pt] italic text-muted">(Bản xem trước, chưa lưu hợp đồng)</p>}
        <ContractDocumentBody content={content} products={products ?? []} employeeSignature={employeeSignatureArea} customerSignature={customerSignatureArea} values={contractFieldValues({
          contractNumber: contractNumber || (isDraftPreview ? '(cấp khi lưu)' : ''),
          signedAt: signedAt || new Date().toISOString(), endsAt, expiryHandling, feeRate, note: batchNote,
          customerName, customerPhone, customerEmail, customerIdentity, customerAddress, bankCode, bankAccountNumber, bankAccountHolderName,
          employeeName, employeeTitle, employeePhone, products,
        })} />
      </div> : <div
        id={printableId}
        data-page-margin={pageMargin}
        data-page-font={font}
        data-page-number={layout.showPageNumbers ? `${fontSize}pt` : undefined}
        className={`mx-auto w-[210mm] max-w-full select-text border border-border bg-white shadow-card [&_p]:indent-[var(--sheet-indent)] [&_li]:indent-[var(--sheet-indent)] [&_.indent-0]:indent-0 [&_.text-center]:indent-0 [&_.text-center_p]:indent-0 [&_table_p]:indent-0 ${layout.textAlign === 'justify' ? 'text-justify' : 'text-left'}`}
        style={{
          '--sheet-indent': `${layout.firstLineIndent}mm`,
          '--sheet-gap': `${layout.paragraphSpacing}pt`,
          fontFamily: font,
          fontSize: `${fontSize}pt`,
          lineHeight: 1.15 * layout.lineSpacing,
          color: '#000',
          padding: `${inset(layout.marginTop)} ${inset(layout.marginRight)} ${inset(layout.marginBottom)} ${inset(layout.marginLeft)}`,
        } as CSSProperties}
      >
        {layout.nationalHeader === 'center' ? <div>
          {national}
          <div className="mt-3">{store}</div>
          {layout.numberPosition === 'header' && numberLine}
          {layout.datePosition === 'header' && <p className="mt-1.5 text-right indent-0 italic">{placeAndDate}</p>}
        </div> : <div className="grid grid-cols-[2fr_3fr] gap-x-2 gap-y-4 @max-[30rem]:grid-cols-1">
          <div>{store}{layout.numberPosition === 'header' && numberLine}</div>
          <div>{national}{layout.datePosition === 'header' && dateLine}</div>
        </div>}

        <div className="text-center" style={{ marginTop: `${fontSize * 0.9}pt` }}>
          <h2 className="break-after-avoid font-bold uppercase" style={{ fontSize: `${fontSize + 1}pt` }}>{title || DEFAULT_TITLE}</h2>
          {layout.numberPosition === 'title' && <p>{number}</p>}
          {isDraftPreview && <p className="italic" style={{ fontSize: `${fontSize - 1}pt` }}>(Bản xem trước, chưa lưu hợp đồng)</p>}
        </div>

        <div className="mt-[var(--sheet-gap)] space-y-[var(--sheet-gap)]">
          {textLines(layout.legalBasis).map((line, index) => <p key={`basis-${index}`} className="italic">{line}</p>)}
          <p>Hôm nay, {signed.long}{layout.organizationAddress && `, tại ${layout.organizationAddress}`}, chúng tôi gồm:</p>

          {party('BÊN A (BÊN NHẬN KÝ GỬI)', organization, [
            ['Địa chỉ', layout.organizationAddress], ['Điện thoại', layout.organizationPhone], ['Mã số thuế', layout.organizationTaxCode],
            ['Đại diện', employeeName || 'Nhân viên cửa hàng'], ['Chức vụ', employeeTitle], ['Điện thoại người đại diện', employeePhone],
          ])}
          {party('BÊN B (BÊN KÝ GỬI)', customerName || 'Khách hàng', [
            ['Số CCCD/giấy tờ', customerIdentity], ['Địa chỉ', customerAddress], ['Điện thoại', customerPhone], ['Email', customerEmail],
            ['Tài khoản nhận tiền', bankAccountNumber && joinText(`${bankAccountNumber} (${bankCode || 'ngân hàng'})`, bankAccountHolderName || customerName)],
          ])}
          {textLines(headerText).map((line, index) => <p key={`intro-${index}`}>{line}</p>)}

          {sections.map(([heading, content], index) => <section key={heading} className="space-y-[var(--sheet-gap)] pt-[calc(var(--sheet-gap)/2)]">
            <h3 className="break-after-avoid text-left font-bold">{NUMERALS[index]}. {heading}</h3>
            {content}
          </section>)}

          {(textLines(footerText).length ? textLines(footerText) : ['Hợp đồng này được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản để thực hiện.'])
            .map((line, index) => <p key={`closing-${index}`}>{line}</p>)}
        </div>

        <div className="signature-block break-inside-avoid" style={{ marginTop: `${fontSize}pt` }}>
          {layout.datePosition === 'signature' && <p className="ml-auto w-fit min-w-1/2 text-center italic">{placeAndDate}</p>}
          <div className="grid grid-cols-2 gap-x-4 text-center">
            {layout.signatureOrder === 'storeFirst' ? [storeSignature, customerSignature] : [customerSignature, storeSignature]}
          </div>
        </div>
      </div>}
    </div>
  );
};
