/**
 * Shared geometry for all staff workspace pages.
 * On desktop the frame ends exactly at the fixed sidebar's bottom edge: both use --shop-edge-gap (see ShopNavBar.css).
 */
export const SHOP_FRAME_CLASS = 'shop-frame flex min-h-screen w-full max-w-full flex-col gap-4 overflow-x-clip bg-surface-dashboard/50 px-3 pb-12 pt-3 lg:flex-row lg:items-start lg:pb-[var(--shop-edge-gap)]';
/** The 80rem frame includes responsive padding: 1rem, 1.5rem and 2rem. */
export const SHOP_MAIN_CLASS = 'mx-auto w-full max-w-7xl min-w-0 flex-1 p-4 sm:p-6 lg:p-8 lg:pb-0 text-text-primary';
