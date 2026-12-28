import { Link } from 'react-router-dom';
import mascotLogo from '@/assets/images/mascot-logo.png';

export function Footer() {
  return (
    <footer className="landing-footer border-t border-brand-pink-light bg-white">
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-6 px-4 py-10 text-xs text-text-muted sm:px-6 lg:px-8">
        <Link className="landing-logo inline-flex items-center gap-2 text-[1.75rem] leading-none font-extrabold tracking-[-.09em] text-brand-ink" to="/" aria-label="OCS - Trang chủ">
          <img src={mascotLogo} alt="" aria-hidden="true" className="size-7 shrink-0 rounded-full object-contain" />
          <span>ocs<span className="text-brand-pink">.</span></span>
        </Link>
        <p className="flex-1 basis-[240px]">Old Clothes Store · Thời trang cho những hành trình tiếp theo.</p>
        <div className="flex items-center gap-6 text-sm font-medium text-text-secondary [&_a:hover]:text-brand-highlight">
          <Link to="/catalog">Khám phá</Link>
          <Link to="/consign">Ký gửi</Link>
        </div>
        <small className="text-xs text-text-muted">© {new Date().getFullYear()} OCS</small>
      </div>
    </footer>
  );
}
