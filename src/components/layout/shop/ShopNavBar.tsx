/* Lucian UX/UI Prompt #417 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#417 */

import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
} from "react";
import {
  Banknote,
  BarChart3,
  AlertTriangle,
  Boxes,
  CalendarClock,
  ChevronDown,
  CircleUserRound,
  ContactRound,
  FileText,
  Handshake,
  Home,
  LogOut,
  LayoutDashboard,
  Menu,
  PackageMinus,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tags,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { screenPaths, type ShopNavId } from "@/auth/permissions";
import mascotLogo from "@/assets/images/mascot-logo.png";
import "./ShopNavBar.css";

export type { ShopNavId } from "@/auth/permissions";

export interface ShopNavItem {
  id: ShopNavId;
  label: string;
  href: string;
  disabled?: boolean;
}

export interface ShopNavBarProps {
  activeItem?: ShopNavId | null;
  initialActive?: ShopNavId;
  profileName?: string;
  onNavigate?: (item: ShopNavItem) => void;
  onBack?: () => void;
  onProfileClick?: () => void;
  onHome?: () => void;
  onLogout?: () => void;
  loggingOut?: boolean;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  disabledItems?: ShopNavId[];
  showAccounts?: boolean;
  allowedItems?: ShopNavId[];
  actions?: React.ReactNode;
  showContractManagement?: boolean;
  contractsActive?: boolean;
  onContracts?: () => void;
  className?: string;
}

type NavEntry =
  | (ShopNavItem & { kind?: undefined })
  | { kind: "contracts"; id: "contracts"; label: string; href: string };

interface NavGroup {
  id: string;
  label?: string;
  items: NavEntry[];
}

/** Nhóm theo công việc; trong nhóm Ký gửi, thứ tự đi theo vòng đời món hàng. */
const navigationGroups: NavGroup[] = [
  {
    id: "overview",
    items: [{ id: "dashboard", label: "Tổng Quan", href: screenPaths.dashboard }],
  },
  {
    id: "sales",
    label: "Bán hàng",
    items: [
      { id: "pos", label: "POS Bán Hàng", href: screenPaths.pos },
      { id: "customers", label: "Khách Hàng", href: screenPaths.customers },
    ],
  },
  {
    id: "consignment",
    label: "Ký gửi",
    items: [
      { id: "consignment", label: "Tiếp Nhận Ký Gửi", href: screenPaths.consignment },
      { kind: "contracts", id: "contracts", label: "Hợp Đồng", href: "/shop/contracts" },
      { id: "withdrawals", label: "Rút Hàng Sớm", href: screenPaths.withdrawals },
      { id: "expiry", label: "Xử Lý Hàng Hết Hạn", href: screenPaths.expiry },
      { id: "incidents", label: "Sự Cố Và Bồi Thường", href: screenPaths.incidents },
    ],
  },
  {
    id: "stock",
    label: "Kho hàng",
    items: [
      { id: "inventory", label: "Quản Lý Kho", href: screenPaths.inventory },
      { id: "catalogs", label: "Quản Lý Danh Mục", href: screenPaths.catalogs },
      { id: "buyout", label: "Thu Mua Đứt", href: screenPaths.buyout },
    ],
  },
  {
    id: "finance",
    label: "Tài chính",
    items: [
      { id: "settlement", label: "Quyết Toán", href: screenPaths.settlement },
      { id: "reports", label: "Báo Cáo", href: screenPaths.reports },
    ],
  },
  {
    id: "system",
    label: "Hệ thống",
    items: [
      { id: "accounts", label: "Tài Khoản", href: screenPaths.accounts },
      { id: "settings", label: "Cấu Hình", href: screenPaths.settings },
    ],
  },
];

const navigationIcons: Record<NavEntry["id"], LucideIcon> = {
  contracts: FileText,
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  inventory: Boxes,
  catalogs: Tags,
  expiry: CalendarClock,
  withdrawals: PackageMinus,
  buyout: ShoppingBag,
  consignment: Handshake,
  customers: UsersRound,
  incidents: AlertTriangle,
  settlement: Banknote,
  reports: BarChart3,
  settings: Settings,
  accounts: ContactRound,
};

let lastPersistedPillY: number | null = null;
let lastPersistedCollapsed = false;

export default function ShopNavBar({
  activeItem,
  initialActive = "pos",
  profileName = "Nguyễn Văn A",
  onNavigate,
  onProfileClick,
  onHome,
  onLogout,
  loggingOut = false,
  disabledItems = [],
  showAccounts = false,
  allowedItems,
  actions,
  showContractManagement = false,
  contractsActive = false,
  onContracts,
  className = "",
}: ShopNavBarProps) {
  const [selected, setSelected] = useState<ShopNavId>(initialActive);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      if (typeof window !== "undefined" && window.sessionStorage?.getItem) {
        const stored = window.sessionStorage.getItem("ocs:shop-nav-collapsed");
        if (stored !== null) return stored === "true";
      }
    } catch {
      // ignore storage errors
    }
    return lastPersistedCollapsed;
  });
  const [accountOpen, setAccountOpen] = useState(false);

  const sidebarId = useId();
  const accountMenuId = useId();
  const navRef = useRef<HTMLUListElement>(null);
  const pillRef = useRef<HTMLLIElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const hasMountedRef = useRef(false);

  const currentActive = activeItem !== undefined ? activeItem : selected;

  const visibleGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.kind === "contracts"
          ? showContractManagement
          : (item.id !== "accounts" || showAccounts) &&
            (!allowedItems || allowedItems.includes(item.id)),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const visibleCount = visibleGroups.reduce((total, group) => total + group.items.length, 0);

  const syncPill = useCallback((isFirstMount = false) => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;

    const activeLink = nav.querySelector<HTMLElement>('.u417-it[aria-current="page"]');
    const row = activeLink?.parentElement;

    if (!row) {
      pill.style.setProperty("--po", "0");
      return;
    }

    const nextY = row.offsetTop;

    if (isFirstMount) {
      pill.style.transition = "none";
      if (lastPersistedPillY !== null && lastPersistedPillY !== nextY) {
        pill.style.setProperty("--py", `${lastPersistedPillY}px`);
        pill.style.setProperty("--po", "1");
        void pill.offsetWidth;
        pill.style.transition = "";
        pill.style.setProperty("--py", `${nextY}px`);
      } else {
        pill.style.setProperty("--py", `${nextY}px`);
        pill.style.setProperty("--po", "1");
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    } else {
      pill.style.setProperty("--py", `${nextY}px`);
      pill.style.setProperty("--po", "1");
    }

    lastPersistedPillY = nextY;
  }, []);

  useLayoutEffect(() => {
    lastPersistedCollapsed = collapsed;
    try {
      if (typeof window !== "undefined" && window.sessionStorage?.setItem) {
        window.sessionStorage.setItem("ocs:shop-nav-collapsed", String(collapsed));
      }
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useLayoutEffect(() => {
    syncPill(!hasMountedRef.current);
    hasMountedRef.current = true;
  }, [currentActive, contractsActive, collapsed, mobileOpen, visibleCount, syncPill]);

  useEffect(() => {
    const handleResize = () => syncPill(true);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [syncPill]);

  useEffect(() => {
    if (!accountOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountOpen]);

  const handleSelect = (event: MouseEvent<HTMLAnchorElement>, item: ShopNavItem) => {
    const isDisabled = item.disabled || disabledItems.includes(item.id);
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    setMobileOpen(false);
    if (onNavigate) {
      event.preventDefault();
      onNavigate(item);
    }
    if (activeItem === undefined) {
      setSelected(item.id);
    }
  };

  const handleContracts = (event: MouseEvent<HTMLAnchorElement>) => {
    setMobileOpen(false);
    if (onContracts) {
      event.preventDefault();
      onContracts();
    }
  };

  const handleNavKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const nav = navRef.current;
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('.u417-it:not([aria-disabled="true"])'));
    const currentIdx = links.indexOf(event.currentTarget);
    if (currentIdx < 0) return;
    const nextIdx = event.key === "ArrowDown" ? currentIdx + 1 : currentIdx - 1;
    const target = links[nextIdx];
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        className={`hidden lg:block lg:shrink-0 transition-[width] duration-[600ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none print:hidden ${
          collapsed ? "lg:w-16" : "lg:w-64"
        }`}
      />
      <div className={`u417 print:hidden lg:-ml-4 ${collapsed ? "is-rail" : ""} ${className}`}>
        <aside
          id={sidebarId}
          aria-label="Điều hướng cửa hàng"
          className="u417-sb z-[100] font-sans"
        >
          <button
            type="button"
            className="u417-tg"
            aria-controls={sidebarId}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            onClick={() => setCollapsed((value) => !value)}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M7.5 2.5 4 6l3.5 3.5" />
            </svg>
          </button>

          <div
            className={`u417-shell flex min-h-[56px] flex-col gap-2.5 p-3 transition-[padding] lg:h-full lg:gap-2.5 ${
              collapsed ? "lg:items-center lg:px-2" : ""
            }`}
          >
            <div className={`u417-hd ${collapsed ? "lg:justify-center lg:pl-0" : ""}`}>
              <span className="u417-mk" aria-hidden="true">
                <img src={mascotLogo} alt="" className="size-full rounded-[inherit] object-cover" />
              </span>
              <b className="u417-lb">OCS</b>
              <button
                type="button"
                onClick={() => setMobileOpen((open) => !open)}
                aria-expanded={mobileOpen}
                aria-label={mobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
                className="ml-auto inline-flex size-9 items-center justify-center rounded-control border border-brand-pink-light bg-white text-brand-ink transition-colors hover:border-brand-pink-focus hover:bg-brand-pink-surface lg:hidden"
              >
                {mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              </button>
            </div>

            <nav
              aria-label="Điều hướng cửa hàng"
              className={`w-full min-w-0 flex-1 overflow-y-auto overscroll-contain py-0.5 ocs-thin-scroll ${mobileOpen ? "block" : "hidden lg:block"}`}
            >
              <ul ref={navRef} className="u417-nav">
                <li ref={pillRef} className="u417-pl" aria-hidden="true" />
                {visibleGroups.map((group) => {
                  const headingId = `${sidebarId}-${group.id}`;
                  return (
                    <li key={group.id} className="u417-gr">
                      {group.label && (
                        <p id={headingId} className="u417-gh">
                          <span>{group.label}</span>
                        </p>
                      )}
                      <ul className="u417-gl" aria-labelledby={group.label ? headingId : undefined}>
                        {group.items.map((item) => {
                          const isContracts = item.kind === "contracts";
                          const isActive = isContracts
                            ? contractsActive
                            : !contractsActive && currentActive === item.id;
                          const isDisabled =
                            !isContracts && (item.disabled || disabledItems.includes(item.id));
                          const Icon = navigationIcons[item.id];

                          return (
                            <li key={item.id}>
                              <a
                                href={isDisabled ? undefined : item.href}
                                title={item.label}
                                className="u417-it"
                                aria-current={isActive ? "page" : undefined}
                                aria-disabled={isDisabled || undefined}
                                tabIndex={isDisabled ? -1 : undefined}
                                onClick={(event) =>
                                  isContracts ? handleContracts(event) : handleSelect(event, item)
                                }
                                onKeyDown={handleNavKeyDown}
                              >
                                <Icon size={18} aria-hidden="true" />
                                <span className="u417-lb">{item.label}</span>
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className={`u417-ft mt-auto shrink-0 flex-col items-stretch gap-2 ${mobileOpen ? "flex" : "hidden lg:flex"} ${collapsed ? "lg:w-full" : ""}`}>
              {actions &&
                (isValidElement(actions)
                  ? cloneElement(actions as ReactElement<{ collapsed?: boolean }>, { collapsed })
                  : actions)}
              <div className="u417-ft-sep border-t border-brand-pink-light pt-2">
                <div
                  className="relative"
                  ref={accountRef}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setAccountOpen(false);
                    }
                  }}
                >
                  <button
                    ref={accountButtonRef}
                    type="button"
                    className={`
                      u417-ft-btn inline-flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-control border border-brand-pink-light bg-white
                      px-3 py-1.5 text-left text-text-secondary transition-colors hover:border-brand-pink-focus hover:bg-brand-pink-surface
                      aria-expanded:border-brand-pink-focus aria-expanded:bg-brand-pink-surface
                      ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : ""}
                    `}
                    aria-label={`Tài khoản ${profileName}`}
                    aria-expanded={accountOpen}
                    aria-controls={accountMenuId}
                    onClick={() => setAccountOpen((open) => !open)}
                  >
                    <CircleUserRound size={19} aria-hidden="true" />
                    <span
                      className={`ml-[3px] max-w-[130px] truncate text-[.85rem] leading-[1.2] font-semibold max-xs:max-w-[92px] ${
                        collapsed ? "lg:hidden" : ""
                      }`}
                    >
                      {profileName}
                    </span>
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={`ml-auto transition-transform duration-200 ${accountOpen ? "rotate-180" : ""} ${
                        collapsed ? "lg:hidden" : ""
                      }`}
                    />
                  </button>
                  {accountOpen && (
                    <div
                      id={accountMenuId}
                      className={`
                        absolute bottom-[calc(100%+.5rem)] left-0 right-auto z-[110] w-full max-w-[240px] rounded-xl border border-[#eee6e9] bg-white
                        p-[.4rem] shadow-[0_12px_32px_rgba(56,37,48,.13)] lg:bottom-0 lg:left-[calc(100%+.5rem)] lg:w-[210px]
                        [&_button]:flex [&_button]:w-full [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-[.7rem]
                        [&_button]:rounded-lg [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-3 [&_button]:py-[.8rem]
                        [&_button]:text-left [&_button]:text-[.8rem] [&_button]:font-semibold [&_button]:text-[#514b54]
                        [&_button:hover]:bg-[#fbf3f6] [&_button:hover]:text-[#ae6580] [&_button:disabled]:cursor-wait [&_button:disabled]:opacity-60
                      `}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onProfileClick?.();
                        }}
                      >
                        <CircleUserRound size={17} aria-hidden="true" /> Hồ sơ cá nhân
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onHome?.();
                        }}
                      >
                        <Home size={17} aria-hidden="true" /> Về trang chủ
                      </button>
                      <button
                        type="button"
                        className="!rounded-t-none !border-t !border-[#f0eaed]"
                        onClick={onLogout}
                        disabled={loggingOut}
                      >
                        <LogOut size={17} aria-hidden="true" /> {loggingOut ? "Đang thoát..." : "Đăng xuất"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
