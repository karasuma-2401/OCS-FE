const origins = {
  buyouts: { backTo: '/shop/buyouts', backLabel: 'Thu mua đứt' },
  contracts: { backTo: '/shop/contracts', backLabel: 'Quản lý hợp đồng' },
};

/** Nơi mở trang tiếp nhận (?from=…), để quay lại đúng trang và giữ nguyên khi đổi giữa ký gửi và mua đứt. */
export function receptionOrigin(params: URLSearchParams) {
  const from = params.get('from');
  if (from === 'buyouts' || from === 'contracts') return { ...origins[from], from, query: `&from=${from}` };
  return { backTo: '/shop/consignment', backLabel: 'Lịch hẹn và tiếp nhận', from: null, query: '' };
}
