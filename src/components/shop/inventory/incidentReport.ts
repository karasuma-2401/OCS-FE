import type { InventoryProduct } from "@/api/inventory";
import { screenPaths } from "@/auth/permissions";

export const canReportProductIncident = (product: Pick<InventoryProduct, "status" | "sourceType">) =>
  product.status === "OnSale" && product.sourceType === "Consignment";

export const incidentReportPath = (barcode: string) =>
  `${screenPaths.incidents}/new?barcode=${encodeURIComponent(barcode)}`;

/** Hủy biên bản thì quay lại đúng sản phẩm vừa xem. */
export const incidentReportOptions = (product: InventoryProduct) => ({
  state: {
    returnTo: `${screenPaths.inventory}?q=${encodeURIComponent(product.barcode)}&productId=${encodeURIComponent(product.id)}`,
  },
});
