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

export const screenRequirements: Partial<Record<ShopNavId, string>> = {
  customers: 'customers.read',
  accounts: 'accounts.read',
  consignment: 'appointments.staff.read',
  reports: 'reports.read',
  settings: 'permissions.manage',
};

export function canAccessScreen(permissions: readonly string[], id: ShopNavId) {
  // The overview is a shell; each data source retains its own screen and API permissions.
  if (id === 'dashboard') return true;
  const available = new Set(permissions);
  const required = screenRequirements[id];
  return available.has(screenPermissions[id]) && (!required || available.has(required));
}

export function firstAllowedScreen(permissions: readonly string[]) {
  const screen = screenOrder.find(id => id !== 'dashboard' && canAccessScreen(permissions, id));
  return screen ? screenPaths[screen] : null;
}

const INTERNAL_SHOP_ROLES = new Set(['Admin', 'Manager', 'Staff']);
const MANAGER_ROLES = new Set(['Admin', 'Manager']);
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
  const isInternal = roles.some(role => INTERNAL_SHOP_ROLES.has(role));
  const isManager = roles.some(role => MANAGER_ROLES.has(role));

  if (pathname === '/appointments') {
    return isCustomer && (permSet.has('appointments.create') || permSet.has('appointments.own.read'));
  }
  if (pathname === '/my-consignments' || pathname === '/my-withdrawals') {
    return isCustomer;
  }

  if (
    pathname === '/shop/appointment-slots' ||
    pathname === '/shop/contracts/template' ||
    pathname === '/shop/contracts'
  ) {
    return isManager;
  }
  if (pathname === '/shop/accounts' || pathname === '/admin/accounts') {
    return isManager && canAccessScreen(permissions, 'accounts');
  }

  if (pathname === '/shop' || pathname.startsWith('/shop/') || pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!isInternal) return false;
    const screen = screenByPath[pathname];
    if (screen && !canAccessScreen(permissions, screen)) return false;
    return true;
  }

  return true;
}

export function getPostLoginPath(roles: readonly string[], permissions: readonly string[]): string {
  if (roles.some(role => INTERNAL_SHOP_ROLES.has(role))) {
    return screenPaths.dashboard;
  }
  return firstAllowedScreen(permissions) ?? '/';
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
  return getPostLoginPath(roles, permissions);
}
