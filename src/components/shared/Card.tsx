import type { HTMLAttributes, ReactNode } from "react";
import { ErrorState } from "./ErrorState";
import { SkeletonLoading } from "./Skeleton";
import { joinClasses } from "./joinClasses";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  loading?: boolean;
  error?: ReactNode;
  disabled?: boolean;
}

export function Card({
  title,
  description,
  actions,
  loading = false,
  error,
  disabled = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <section
      {...props}
      aria-busy={loading || undefined}
      aria-disabled={disabled || undefined}
      className={joinClasses(
        "flex flex-col gap-4 rounded-card border border-brand-lavender/60 bg-paper p-4 shadow-[var(--shadow-card)] sm:p-6",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
    >
      {(title || description || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-2">
            {title && <h2 className="text-lg font-semibold leading-[1.33] text-ink">{title}</h2>}
            {description && (
              <p className="text-sm leading-normal text-muted">{description}</p>
            )}
          </div>
          {actions}
        </header>
      )}
      {error ? (
        <ErrorState
          title="Không thể tải nội dung"
          description={error}
          className="border-0 px-4 py-6 shadow-none"
        />
      ) : loading ? (
        <SkeletonLoading variant="list" count={2} />
      ) : (
        children
      )}
    </section>
  );
}

/** Data table panels meet their header at 0px; table rows may grow with their content. */
export function DataTableCard({ className, ...props }: CardProps) {
  // Phần cuối (bảng, khung trống, báo lỗi) có nền riêng nên phải bo theo góc dưới của Card; thanh ghim thì giữ vuông.
  return <Card {...props} className={joinClasses("!gap-0 !p-0 [&>:last-child:not(.sticky)]:!rounded-b-card", className)} />;
}
