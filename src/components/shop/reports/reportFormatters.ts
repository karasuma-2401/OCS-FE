export function formatPaymentMethodLabel(method: string): string {
  if (method === 'Cash') return 'Tiền mặt';
  if (method === 'VietQr') return 'VietQR';
  return method || 'Khác';
}
