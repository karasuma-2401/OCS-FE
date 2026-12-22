import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export function UnauthorizedPage() {
  const { user } = useAuth();
  return (
    <div className="customer-state mx-auto grid min-h-[65vh] w-full max-w-[1320px] place-items-center px-4 py-16 sm:px-6 lg:px-8">
      <div className="customer-state__card w-[min(100%,480px)] rounded-card border border-border/70 bg-paper px-8 py-12 text-center shadow-[var(--shadow-card)]">
        <div className="customer-state__icon mx-auto mb-6 grid size-14 shrink-0 place-items-center rounded-card bg-brand-pink-light text-brand-highlight">
          <ShieldAlert size={26} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <span className="landing-eyebrow inline-flex items-center gap-2 text-xs font-semibold text-brand-highlight">403 · Không đủ quyền</span>
        <h1 className="my-3 text-2xl font-semibold tracking-tight text-brand-ink sm:text-3xl">Chưa thể truy cập.</h1>
        <p className="text-sm leading-relaxed text-text-muted">Tài khoản {user?.email || 'của bạn'} không có quyền truy cập vào trang này.</p>
        <p className="customer-state__detail mt-2 text-xs text-text-muted">Vai trò hiện tại: {user?.roles?.join(', ') || 'Chưa phân quyền'}</p>
        <Link to="/" className="landing-button mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-button-pastel px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-button-pastel-hover">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Về trang chủ
        </Link>
      </div>
    </div>
  );
}
