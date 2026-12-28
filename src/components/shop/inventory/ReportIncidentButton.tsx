import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { InventoryProduct } from "@/api/inventory";
import { screenPaths } from "@/auth/permissions";

export const canReportProductIncident = (product: InventoryProduct) =>
  product.status === "OnSale" && product.sourceType === "Consignment";

export const incidentReportPath = (barcode: string) =>
  `${screenPaths.incidents}/new?barcode=${encodeURIComponent(barcode)}`;

/** Hủy biên bản thì quay lại đúng sản phẩm vừa xem. */
export const incidentReportOptions = (product: InventoryProduct) => ({
  state: {
    returnTo: `${screenPaths.inventory}?q=${encodeURIComponent(product.barcode)}&productId=${encodeURIComponent(product.id)}`,
  },
});

/** Mở thẳng popup lập biên bản sự cố từ danh sách sản phẩm. */
export function ReportIncidentButton({ product, disabled = false }: { product: InventoryProduct; disabled?: boolean }) {
  const navigate = useNavigate();
  const eligible = canReportProductIncident(product);
  const label = eligible
    ? `Báo cáo sự cố ${product.name}, barcode ${product.barcode}`
    : "Chỉ báo cáo sự cố được cho hàng ký gửi đang bán";
  return (
    <span title={eligible ? "Báo cáo sự cố" : label} className="inline-flex" onDoubleClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        disabled={disabled || !eligible}
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation();
          navigate(incidentReportPath(product.barcode), incidentReportOptions(product));
        }}
        className="inline-flex size-8 items-center justify-center rounded-lg text-state-warning-strong transition hover:bg-state-warning-soft focus-visible:outline-2 focus-visible:outline-brand-highlight disabled:cursor-not-allowed disabled:bg-transparent disabled:text-text-muted disabled:opacity-40"
      >
        <AlertTriangle size={16} aria-hidden="true" />
      </button>
    </span>
  );
}
