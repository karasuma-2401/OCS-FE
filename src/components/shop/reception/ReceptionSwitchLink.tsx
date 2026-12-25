import { ArrowRight } from 'lucide-react';

/** Dòng chữ chuyển giữa tiếp nhận ký gửi và mua đứt, đặt ngang tiêu đề khung thông tin ở bước 1. */
export function ReceptionSwitchLink({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick}
    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-sm text-sm font-semibold text-brand-highlight hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink-focus disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60">
    {label}<ArrowRight size={14} aria-hidden="true" />
  </button>;
}
