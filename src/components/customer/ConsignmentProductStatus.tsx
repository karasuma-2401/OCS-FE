import type { ConsignmentProduct } from '@/api/consignments';
import { Badge, type BadgeVariant } from '@/components/shared';

export const consignmentProductStatuses: Record<string, [string, BadgeVariant]> = {
  PendingProcessing: ['Chờ xử lý', 'warning'], OnSale: ['Đang bán', 'info'], Sold: ['Đã bán', 'success'], IncidentPending: ['Đang xác minh sự cố', 'warning'],
  Expired: ['Hết hạn, chờ xử lý', 'warning'], Donated: ['Đã quyên góp', 'neutral'], Returned: ['Đã trả lại', 'neutral'],
  EarlyWithdrawn: ['Đã rút trước hạn', 'neutral'], Compensated: ['Đã bồi thường', 'success'], Cancelled: ['Đã hủy', 'danger'],
};
/** Short label for the badge, its colour, and the full sentence shown on hover. */
export function withdrawalProgress(product: ConsignmentProduct): [string, BadgeVariant, string] | null {
  const request = product.withdrawal;
  if (!request) return null;
  if (request.status === 'Pending') return ['Chờ duyệt rút', 'warning', 'Yêu cầu rút hàng đang chờ duyệt'];
  if (request.status === 'Approved') return request.paymentStatus === 'Paid'
    ? ['Chờ bàn giao', 'info', 'Rút hàng: đã thu phí, chờ bàn giao'] : ['Chờ phí rút', 'warning', 'Rút hàng: đã duyệt, chờ thu phí'];
  if (request.status === 'Rejected') return ['Từ chối rút', 'danger', 'Yêu cầu rút hàng bị từ chối'];
  if (request.status === 'Cancelled') return ['Đã hủy rút', 'neutral', 'Đã hủy yêu cầu rút hàng'];
  if (request.status === 'Completed') return ['Đã bàn giao', 'success', 'Rút hàng: đã bàn giao'];
  return null;
}
export function ConsignmentProductStatus({ product }: { product: ConsignmentProduct }) {
  const [label, variant] = consignmentProductStatuses[product.status] ?? [product.status || 'Chưa có thông tin', 'neutral'];
  const progress = withdrawalProgress(product);
  return <div className="space-y-1.5"><Badge variant={variant}>{label}</Badge>
    {progress && <div><Badge variant={progress[1]} title={progress[2]} className="whitespace-nowrap">{progress[0]}</Badge></div>}
    {product.withdrawal?.status === 'Rejected' && product.withdrawal.decisionNote && <p className="max-w-xs whitespace-pre-wrap break-words text-xs text-state-danger">Lý do: {product.withdrawal.decisionNote}</p>}
  </div>;
}
export function ConsignmentProductStatusSummary({ products }: { products: ConsignmentProduct[] }) {
  const groups = new Map<string, { count: number; variant: BadgeVariant; title?: string }>();
  for (const product of products) {
    const statuses: ([string, BadgeVariant, string?] | null)[] = [consignmentProductStatuses[product.status] ?? [product.status || 'Chưa có thông tin', 'neutral'], withdrawalProgress(product)];
    for (const status of statuses) {
      if (!status) continue;
      const current = groups.get(status[0]);
      groups.set(status[0], { count: (current?.count ?? 0) + 1, variant: status[1], title: status[2] });
    }
  }
  return <div className="mt-1.5 flex max-w-xs flex-wrap gap-1.5">{[...groups].map(([label, group]) => <Badge key={label} variant={group.variant} title={group.title} className="whitespace-nowrap">{group.count} {label.toLocaleLowerCase('vi')}</Badge>)}</div>;
}
