import { Fragment, type CSSProperties, type ReactNode } from 'react';
import {
  FIELD_BLANK, columnShares, contractAmount, fieldValue, isHiddenLine, productColumns, productPayout, signatureTitle,
  type ContractDocumentProduct, type ContractNode, type ProductColumn,
} from '@/utils/contractDocument';
import { contractFontStack, type ContractLayout } from '@/utils/contractLayout';
import './contractDocument.css';

/** Biến CSS mà contractDocument.css dùng, lấy từ cách trình bày của mẫu. */
export const documentStyle = (layout: ContractLayout) => ({
  '--doc-font': contractFontStack(layout.fontFamily),
  '--doc-size': layout.fontSize,
  '--doc-line': layout.lineSpacing,
  '--doc-gap': `${layout.paragraphSpacing}pt`,
  '--doc-indent': `${layout.firstLineIndent}mm`,
  '--doc-align': layout.textAlign,
}) as CSSProperties;

const upperFirst = (text: string) => text.charAt(0).toLocaleUpperCase('vi-VN') + text.slice(1);

export function ProductTable({ columns, products }: { columns: unknown; products: ContractDocumentProduct[] }) {
  if (!products.length) return <p data-indent="">Chưa có sản phẩm.</p>;
  const shown = productColumns(columns);
  const has = (key: ProductColumn) => shown.some(column => column.key === key);
  const shares = columnShares(shown.map(column => column.share), shown.length);
  const payouts = products.map(productPayout);
  const cell = (key: ProductColumn, product: ContractDocumentProduct, index: number): ReactNode => {
    switch (key) {
      case 'index': return index + 1;
      case 'name': return <>
        <div>{product.name}</div>
        {!has('barcode') && <div>Mã: {product.barcode || 'chưa cấp'}</div>}
        <div>{[has('category') ? '' : product.categoryName, product.brandName].filter(Boolean).join(' - ')}</div>
        {product.description?.trim() && <div>Mô tả: {product.description.trim()}</div>}
      </>;
      case 'barcode': return product.barcode;
      case 'category': return product.categoryName;
      case 'size': return product.size;
      case 'material': return product.material;
      case 'condition': return product.conditionPercentage ? `${product.conditionPercentage}%` : '';
      case 'price': return contractAmount(product.listedPrice || 0);
      case 'commission': return product.agreedCommissionRate == null ? '' : `${product.agreedCommissionRate}%`;
      case 'payout': return payouts[index] == null ? '' : contractAmount(payouts[index]);
    }
  };
  const total = (key: ProductColumn): ReactNode => key === 'name' ? `Tổng cộng: ${products.length} sản phẩm`
    : key === 'price' ? contractAmount(products.reduce((sum, product) => sum + (product.listedPrice || 0), 0))
    : key === 'payout' && payouts.every(payout => payout != null) ? contractAmount(payouts.reduce<number>((sum, payout) => sum + (payout ?? 0), 0)) : null;
  return <div className="doc-products-frame">
    <table className="doc-products">
      <colgroup>{shown.map((column, index) => <col key={column.key} style={{ width: `${shares[index]}%` }} />)}</colgroup>
      <thead><tr>{shown.map(column => <th key={column.key} scope="col">{column.heading}</th>)}</tr></thead>
      <tbody>
        {products.map((product, index) => <tr key={product.id ?? index}>{shown.map(column => <td key={column.key} data-align={column.align}>{cell(column.key, product, index)}</td>)}</tr>)}
        <tr>{shown.map(column => <td key={column.key} data-align={column.align}><strong>{total(column.key)}</strong></td>)}</tr>
      </tbody>
    </table>
  </div>;
}

export function SignatureBlock({ attrs, employeeName, customerName, employeeSignature, customerSignature }: {
  attrs: ContractNode['attrs']; employeeName?: string | null; customerName?: string | null; employeeSignature?: ReactNode; customerSignature?: ReactNode;
}) {
  const side = (party: 'store' | 'customer', name?: string | null, signature?: ReactNode) => <div key={party} className="min-w-0">
    <p><strong>{signatureTitle(attrs, party)}</strong></p>
    <p className="doc-signature-note">(Ký, ghi rõ họ tên)</p>
    <div className="doc-signature-space">{signature}</div>
    <p><strong>{name}</strong></p>
  </div>;
  const sides = [side('store', employeeName, employeeSignature), side('customer', customerName, customerSignature)];
  return <div className="doc-signature signature-block">{attrs?.order === 'customerFirst' ? sides.reverse() : sides}</div>;
}

interface BodyProps {
  content: ContractNode;
  values: Record<string, string>;
  products: ContractDocumentProduct[];
  employeeSignature?: ReactNode;
  customerSignature?: ReactNode;
}

/** Tài liệu hợp đồng đã điền dữ liệu, chỉ để xem, ký và in. */
export function ContractDocumentBody({ content, values, products, employeeSignature, customerSignature }: BodyProps) {
  const inline = (nodes: ContractNode[] = []) => nodes.map((node, index) => {
    if (node.type === 'hardBreak') return <br key={index} />;
    let text: ReactNode = node.text ?? '';
    if (node.type === 'field') {
      const value = fieldValue(node, values);
      text = !value ? FIELD_BLANK : node.attrs?.upper ? value.toLocaleUpperCase('vi-VN') : index === 0 ? upperFirst(value) : value;
    }
    for (const mark of node.marks ?? []) {
      if (mark.type === 'bold') text = <strong>{text}</strong>;
      else if (mark.type === 'italic') text = <em>{text}</em>;
      else if (mark.type === 'underline') text = <u>{text}</u>;
      else if (mark.type === 'textStyle' && mark.attrs?.fontSize) text = <span style={{ fontSize: mark.attrs.fontSize }}>{text}</span>;
    }
    return <Fragment key={index}>{text}</Fragment>;
  });

  const block = (node: ContractNode, key: number): ReactNode => {
    const attrs = node.attrs ?? {};
    switch (node.type) {
      case 'paragraph':
      case 'heading': {
        if (isHiddenLine(node, values)) return null;
        const style: CSSProperties = { textAlign: attrs.textAlign ?? undefined, marginBottom: attrs.spacing == null ? undefined : `${attrs.spacing}pt` };
        const text = inline(node.content);
        if (node.type === 'paragraph') return <p key={key} style={style} data-indent={attrs.indent && !['center', 'right'].includes(attrs.textAlign) ? '' : undefined} data-rule={attrs.rule ?? undefined}>{text}</p>;
        return attrs.level === 1 ? <h1 key={key} style={style}>{text}</h1> : <h2 key={key} style={style}>{text}</h2>;
      }
      case 'bulletList': return <ul key={key}>{node.content?.map(block)}</ul>;
      case 'orderedList': return <ol key={key} start={attrs.start ?? 1}>{node.content?.map(block)}</ol>;
      case 'listItem': return <li key={key}>{node.content?.map(block)}</li>;
      case 'table': {
        const rows = node.content ?? [];
        const shares = columnShares(attrs.widths, rows[0]?.content?.length ?? 1);
        const headers = rows.findIndex(row => row.content?.some(item => item.type !== 'tableHeader'));
        const row = (item: ContractNode, index: number) => <tr key={index}>{item.content?.map((cell, column) =>
          cell.type === 'tableHeader' ? <th key={column}>{cell.content?.map(block)}</th> : <td key={column}>{cell.content?.map(block)}</td>)}</tr>;
        return <table key={key} className="doc-table" data-border={attrs.border !== false}>
          <colgroup>{shares.map((share, index) => <col key={index} style={{ width: `${share}%` }} />)}</colgroup>
          {headers > 0 && <thead>{rows.slice(0, headers).map(row)}</thead>}
          <tbody>{rows.slice(Math.max(headers, 0)).map(row)}</tbody>
        </table>;
      }
      case 'termsSection': return <section key={key}>{node.content?.map(block)}</section>;
      case 'productTable': return <ProductTable key={key} columns={attrs.columns} products={products} />;
      case 'signatureBlock': return <SignatureBlock key={key} attrs={attrs} employeeName={values.employeeName} customerName={values.customerName} employeeSignature={employeeSignature} customerSignature={customerSignature} />;
      case 'pageBreak': return <div key={key} className="doc-page-break" />;
      default: return null;
    }
  };
  return <div className="contract-doc contract-doc-view">{content.content?.map(block)}</div>;
}
