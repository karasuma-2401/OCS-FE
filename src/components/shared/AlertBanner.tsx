import type { HTMLAttributes, ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Megaphone,
  TriangleAlert,
  X,
} from "lucide-react";
import { joinClasses } from "./joinClasses";

export type AlertBannerVariant =
  | "success"
  | "info"
  | "warning"
  | "error"
  | "brand";

export interface AlertBannerAction {
  label: string;
  onClick: () => void;
}

export interface AlertBannerProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: AlertBannerVariant;
  title?: ReactNode;
  description?: ReactNode;
  message?: ReactNode;
  icon?: ReactNode;
  action?: AlertBannerAction | ReactNode;
  onClose?: () => void;
  compact?: boolean;
  live?: boolean;
}

const bannerVariants: Record<
  AlertBannerVariant,
  {
    containerClass: string;
    iconClass: string;
    titleClass: string;
    bodyClass: string;
    actionClass: string;
    icon: ReactNode;
  }
> = {
  success: {
    containerClass: "border-state-success-border bg-state-success-soft",
    iconClass: "text-state-success",
    titleClass: "text-state-success-deep",
    bodyClass: "text-state-success-strong",
    actionClass:
      "border-state-success-border bg-surface-default text-state-success-deep hover:bg-state-success-muted",
    icon: <CheckCircle2 size={17} strokeWidth={2} aria-hidden="true" />,
  },
  info: {
    containerClass: "border-state-info-border bg-state-info-soft",
    iconClass: "text-state-info",
    titleClass: "text-state-info",
    bodyClass: "text-state-info-strong",
    actionClass:
      "border-state-info-border bg-surface-default text-state-info hover:bg-state-info-muted",
    icon: <Info size={17} strokeWidth={2} aria-hidden="true" />,
  },
  warning: {
    containerClass: "border-state-warning-border bg-state-warning-soft",
    iconClass: "text-state-warning",
    titleClass: "text-state-warning-strong",
    bodyClass: "text-state-warning",
    actionClass:
      "border-state-warning-border bg-surface-default text-state-warning-strong hover:bg-state-warning-muted",
    icon: <TriangleAlert size={17} strokeWidth={2} aria-hidden="true" />,
  },
  error: {
    containerClass: "border-state-danger-border bg-state-danger-soft",
    iconClass: "text-state-danger",
    titleClass: "text-state-danger",
    bodyClass: "text-state-danger-strong",
    actionClass:
      "border-state-danger-border bg-surface-default text-state-danger hover:bg-state-danger-muted",
    icon: <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />,
  },
  brand: {
    containerClass: "border-brand-pink-light bg-brand-pink-surface",
    iconClass: "text-brand-highlight",
    titleClass: "text-brand-ink",
    bodyClass: "text-text-secondary",
    actionClass:
      "border-brand-pink-light bg-surface-default text-brand-highlight hover:bg-brand-pink-surface",
    icon: <Megaphone size={17} strokeWidth={1.75} aria-hidden="true" />,
  },
};

function isActionObject(
  action: AlertBannerAction | ReactNode,
): action is AlertBannerAction {
  return (
    typeof action === "object" &&
    action !== null &&
    "label" in action &&
    "onClick" in action
  );
}

export function AlertBanner({
  variant = "info",
  title,
  description,
  message,
  icon,
  action,
  onClose,
  compact = false,
  live = true,
  children,
  className,
  ...props
}: AlertBannerProps) {
  const isError = variant === "error";
  const selected = bannerVariants[variant];
  const bodyContent = description ?? message ?? children;

  return (
    <div
      {...props}
      role={live ? (isError ? "alert" : "status") : undefined}
      aria-live={live ? (isError ? "assertive" : "polite") : undefined}
      className={joinClasses(
        "flex w-full items-start gap-3 rounded-xl border transition-colors",
        compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3.5 text-sm",
        selected.containerClass,
        className,
      )}
    >
      <span className={joinClasses("mt-0.5 shrink-0", selected.iconClass)}>
        {icon ?? selected.icon}
      </span>

      <div className="min-w-0 flex-1 break-words">
        {title && (
          <p
            className={joinClasses(
              "font-semibold leading-snug tracking-[-0.01em]",
              compact ? "text-xs" : "text-[13.5px]",
              selected.titleClass,
            )}
          >
            {title}
          </p>
        )}
        {bodyContent && (
          <div
            className={joinClasses(
              "leading-relaxed",
              title ? "mt-0.5" : "",
              compact ? "text-xs" : "text-[13px]",
              selected.bodyClass,
            )}
          >
            {bodyContent}
          </div>
        )}
        {action && (
          <div className="mt-2.5">
            {isActionObject(action) ? (
              <button
                type="button"
                onClick={action.onClick}
                className={joinClasses(
                  "inline-flex min-h-8 items-center rounded-lg border px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
                  selected.actionClass,
                )}
              >
                {action.label}
              </button>
            ) : (
              action
            )}
          </div>
        )}
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="-mr-1 -mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-black/[0.04] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          <X size={15} strokeWidth={1.9} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
