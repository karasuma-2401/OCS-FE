export type ShopNavId =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'catalogs'
  | 'expiry'
  | 'withdrawals'
  | 'buyout'
  | 'consignment'
  | 'customers'
  | 'incidents'
  | 'settlement'
  | 'reports'
  | 'settings'
  | 'accounts';

export const screenPermissions: Record<Exclude<ShopNavId, 'dashboard'>, string> = {
  pos: 'screens.pos',
  inventory: 'screens.inventory',
  catalogs: 'catalogs.manage',
  expiry: 'expiry.read',
  withdrawals: 'withdrawals.read',
  buyout: 'products.read',
  consignment: 'screens.consignment',
  customers: 'screens.customers',
  incidents: 'incidents.read',
  settlement: 'settlements.read',
  reports: 'screens.reports',
  settings: 'screens.settings',
  accounts: 'screens.accounts',
};

export const screenPaths: Record<ShopNavId, string> = {
  dashboard: '/shop/dashboard',
  pos: '/shop/pos',
  inventory: '/shop/inventory',
  catalogs: '/shop/catalogs',
  expiry: '/shop/expiry',
  withdrawals: '/shop/withdrawals',
  buyout: '/shop/buyouts',
  consignment: '/shop/consignment',
  customers: '/shop/customers',
  incidents: '/shop/incidents',
  settlement: '/shop/settlement',
  reports: '/shop/reports',
  settings: '/shop/settings',
  accounts: '/admin/accounts',
};

export const screenByPath: Record<string, ShopNavId> = {
  ...Object.fromEntries(Object.entries(screenPaths).map(([screen, path]) => [path, screen as ShopNavId])),
  '/shop': 'dashboard',
  '/admin': 'reports',
  '/admin/pos': 'pos',
  '/admin/products': 'inventory',
  '/shop/inventory/expiry': 'expiry',
  '/shop/incidents/new': 'incidents',
  '/admin/buyouts': 'buyout',
  '/admin/withdrawals': 'withdrawals',
  '/admin/contracts': 'consignment',
  '/admin/customers': 'customers',
  '/admin/settlement': 'settlement',
  '/admin/reports': 'reports',
  '/admin/settings': 'settings',
  '/shop/accounts': 'accounts',
};

export const screenOrder: ShopNavId[] = [
  'dashboard', 'reports', 'pos', 'inventory', 'catalogs', 'expiry', 'withdrawals', 'buyout', 'consignment', 'customers', 'incidents',
  'settlement', 'accounts', 'settings',
];

/** Ngoài quyền mở màn hình, cần thêm ít nhất một trong các quyền này. */
const screenRequirements: Partial<Record<ShopNavId, readonly string[]>> = {
  customers: ['customers.read'],
  accounts: ['accounts.read'],
  consignment: ['appointments.staff.read'],
  reports: ['reports.read'],
  settings: ['permissions.manage', 'settings.read', 'audit_logs.read'],
};

/** Quyền trên dữ liệu của chính khách hàng; mọi quyền còn lại thuộc khu vực cửa hàng. */
const CUSTOMER_PERMISSIONS = new Set(['appointments.create', 'appointments.own.read', 'appointments.own.cancel']);

export const isCustomerPermission = (code: string) => CUSTOMER_PERMISSIONS.has(code);

/** Vào được khu vực cửa hàng khi có ít nhất một quyền của cửa hàng, bất kể tên vai trò. */
export function hasShopAccess(permissions: readonly string[]) {
  return permissions.some(code => !isCustomerPermission(code));
}

/** Trang mở ra từ mục Quản lý hợp đồng, hoặc null khi không có quyền nào trong mục này. */
export function contractsPath(permissions: readonly string[]) {
  if (permissions.includes('contracts.read')) return '/shop/contracts';
  return permissions.includes('contracts.template.manage') ? '/shop/contracts/template' : null;
}

export function canAccessScreen(permissions: readonly string[], id: ShopNavId) {
  // The overview is a shell; each data source retains its own screen and API permissions.
  if (id === 'dashboard') return true;
  const available = new Set(permissions);
  const required = screenRequirements[id];
  return available.has(screenPermissions[id]) && (!required || required.some(code => available.has(code)));
}

const PATH_PERMISSIONS: Record<string, string> = {
  '/shop/appointment-slots': 'appointments.slots.manage',
  '/shop/contracts': 'contracts.read',
  '/shop/contracts/template': 'contracts.template.manage',
};
const AUTH_OR_ERROR_PATHS = new Set([
  '/login',
  '/register',
  '/verify-otp',
  '/forgot-password',
  '/unauthorized',
]);

function normalizePathname(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] || '/';
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function canAccessPostLoginPath(
  path: string,
  roles: readonly string[],
  permissions: readonly string[],
): boolean {
  const pathname = normalizePathname(path);
  if (AUTH_OR_ERROR_PATHS.has(pathname)) {
    return false;
  }

  const roleSet = new Set(roles);
  const permSet = new Set(permissions);
  const isCustomer = roleSet.has('Customer');

  if (pathname === '/appointments') {
    return isCustomer && (permSet.has('appointments.create') || permSet.has('appointments.own.read'));
  }
  if (pathname === '/my-consignments' || pathname === '/my-withdrawals') {
    return isCustomer;
  }

  if (PATH_PERMISSIONS[pathname]) return permSet.has(PATH_PERMISSIONS[pathname]);

  if (pathname === '/shop' || pathname.startsWith('/shop/') || pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!hasShopAccess(permissions)) return false;
    const screen = screenByPath[pathname];
    if (screen && !canAccessScreen(permissions, screen)) return false;
    return true;
  }

  return true;
}

export function getPostLoginPath(permissions: readonly string[]): string {
  return hasShopAccess(permissions) ? screenPaths.dashboard : '/';
}

export function resolvePostLoginDestination(
  candidate: string | null | undefined,
  roles: readonly string[],
  permissions: readonly string[],
): string {
  if (
    candidate &&
    candidate.startsWith('/') &&
    !candidate.startsWith('//') &&
    !candidate.includes('\\') &&
    canAccessPostLoginPath(candidate, roles, permissions)
  ) {
    return candidate;
  }
  return getPostLoginPath(permissions);
}
