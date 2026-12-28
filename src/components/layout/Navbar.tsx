import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, CircleUserRound, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { screenPaths } from '@/auth/permissions';
import mascotLogo from '@/assets/images/mascot-logo.png';

const links = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/catalog', label: 'Khám phá', end: false },
  { to: '/consign', label: 'Cách ký gửi', end: false },
  { to: '/appointments', label: 'Lịch hẹn', end: false },
  { to: '/my-consignments', label: 'Theo dõi ký gửi', end: false },
  { to: '/my-withdrawals', label: 'Rút hàng sớm', end: false },
];

export function Navbar() {
  const { user, isAuthenticated, hasRole, hasPermission, logout } = useAuth();
  const isCustomer = isAuthenticated && hasRole('Customer');
  const managementPath = isAuthenticated && (hasRole('Admin') || hasRole('Manager') || hasRole('Staff'))
    ? screenPaths.dashboard : null;
  const visibleLinks = links.filter(link => link.to === '/my-consignments' || link.to === '/my-withdrawals' ? isCustomer : link.to !== '/appointments' || (isCustomer
    && (hasPermission('appointments.create') || hasPermission('appointments.own.read'))));
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuId = useId();

  useEffect(() => {
    if (!accountOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [accountOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await logout(() => {
        setMenuOpen(false);
        setAccountOpen(false);
        navigate('/', { replace: true });
      });
    } catch { setLogoutError(true); } finally { setLoggingOut(false); }
  }

  return (
    <header className="landing-header border-b border-brand-pink-light bg-white">
      <div className={`
        landing-header__inner mx-auto flex min-h-16 w-full max-w-[1320px] items-center
        justify-between gap-6 px-4 py-3 sm:px-6 lg:px-8 max-[600px]:gap-2
      `}>
        <Link className="landing-logo inline-flex items-center gap-2.5 text-[2rem] leading-none font-extrabold tracking-[-.09em] text-brand-ink" to="/" aria-label="OCS - Trang chủ" onClick={() => setMenuOpen(false)}>
          <img src={mascotLogo} alt="" aria-hidden="true" className="size-8 shrink-0 rounded-full object-contain" />
          <span>ocs<span className="text-brand-pink">.</span></span>
        </Link>
        <nav className={`
          landing-nav flex items-center gap-6 max-[1100px]:hidden [&_a]:whitespace-nowrap [&_a]:text-sm
          [&_a]:font-medium [&_a]:text-text-secondary [&_a:hover]:text-brand-highlight
          [&_a[aria-current=page]]:font-semibold [&_a[aria-current=page]]:text-brand-highlight
        `} aria-label="Điều hướng chính">
          {visibleLinks.map((link) => <NavLink key={link.to} to={link.to} end={link.end}>{link.label}</NavLink>)}
        </nav>
        <div className="landing-header__actions flex items-center gap-4 sm:gap-6 max-[600px]:gap-2 max-[600px]:[&_.landing-button]:hidden">
          {isAuthenticated ? <>
            <NotificationBell />
            <div className="landing-account relative shrink-0" ref={accountRef} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAccountOpen(false); }}>
              <button ref={accountButtonRef} type="button" className={`
                landing-account__trigger inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border
                border-[color:color-mix(in_srgb,var(--color-brand-lavender)_60%,var(--color-border))] bg-white px-3 py-2 text-sm font-medium text-brand-ink
                transition-colors duration-150 hover:border-brand-pink hover:bg-brand-pink-surface aria-expanded:border-brand-pink aria-expanded:bg-brand-pink-surface
              `} aria-label={`Tài khoản ${user?.fullName || user?.email || ''}`} aria-expanded={accountOpen} aria-controls={accountMenuId} onClick={() => setAccountOpen((open) => !open)}>
                <CircleUserRound size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="landing-account__name max-w-[130px] truncate whitespace-nowrap max-[600px]:hidden">{user?.fullName || user?.email}</span>
                <ChevronDown size={15} strokeWidth={1.5} aria-hidden="true" className={accountOpen ? 'landing-account__chevron transition-transform duration-150 rotate-180' : 'landing-account__chevron transition-transform duration-150'} />
              </button>
              {accountOpen && <div id={accountMenuId} className="landing-account__menu absolute top-[calc(100%+0.5rem)] right-0 z-[60] w-[212px] rounded-card border border-brand-lavender/60 bg-white p-2 shadow-[var(--shadow-panel)]">
                <Link to="/profile" className={`
                  landing-account__item flex w-full cursor-pointer items-center gap-3 rounded-control border-0
                  bg-transparent px-3 py-2.5 text-left text-sm font-medium text-text-secondary hover:bg-brand-pink-surface
                  hover:text-brand-highlight disabled:cursor-wait disabled:opacity-60
                `} onClick={() => setAccountOpen(false)}><CircleUserRound size={17} strokeWidth={1.5} aria-hidden="true" /> Hồ sơ cá nhân</Link>
                {managementPath && <Link to={managementPath} className="landing-account__item flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm font-medium text-text-secondary hover:bg-brand-pink-surface hover:text-brand-highlight" onClick={() => setAccountOpen(false)}>Trang cửa hàng</Link>}
                <button type="button" className={`
                  landing-account__item flex w-full cursor-pointer items-center gap-3 rounded-control border-0
                  bg-transparent px-3 py-2.5 text-left text-sm font-medium text-text-secondary hover:bg-brand-pink-surface
                  hover:text-brand-highlight disabled:cursor-wait disabled:opacity-60 landing-account__logout rounded-t-none
                  border-t border-border/50
                `} onClick={handleLogout} disabled={loggingOut}><LogOut size={17} strokeWidth={1.5} aria-hidden="true" /> {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}</button>
              </div>}
            </div>
          </> : <Link className={`
            landing-header__login inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent
            text-sm font-medium text-text-secondary hover:text-brand-highlight disabled:opacity-60
          `} to="/login">Đăng nhập</Link>}
          <Link to="/consign" className={`
            landing-button inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-button-pastel px-4
            py-2.5 text-sm font-semibold text-brand-ink transition-colors duration-150
            hover:bg-button-pastel-hover
          `}>Tìm hiểu ký gửi <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" /></Link>
          <button type="button" className="landing-menu-toggle hidden size-11 cursor-pointer items-center justify-center rounded-control border border-[color:color-mix(in_srgb,var(--color-brand-lavender)_60%,var(--color-border))] bg-white text-brand-ink transition-colors duration-150 hover:border-brand-pink hover:bg-brand-pink-surface max-[1100px]:inline-flex" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} aria-controls="customer-mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
      {menuOpen && <nav id="customer-mobile-menu" className={`
        landing-mobile-nav mx-auto hidden w-full max-w-[1320px] gap-1 px-4 pb-4 max-[1100px]:grid
        [&_a]:px-2 [&_a]:py-3 [&_a]:text-sm [&_a]:font-medium [&_a]:text-text-secondary
        [&_a[aria-current=page]]:font-semibold [&_a[aria-current=page]]:text-brand-highlight
      `} aria-label="Điều hướng di động">
        {visibleLinks.map((link) => <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>{link.label}</NavLink>)}
      </nav>}
      {logoutError && <p className="landing-header__error pb-2 text-center text-sm text-state-danger" role="alert">Không thể đăng xuất. Vui lòng thử lại.</p>}
    </header>
  );
}
