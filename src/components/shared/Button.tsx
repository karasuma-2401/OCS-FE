import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { twMerge } from "tailwind-merge";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "excel";

export type ButtonSize = "sm" | "md" | "lg";

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-2 text-xs leading-[1.33]",
  // Lề dọc nhỏ để cỡ md cao đúng 44px như Input, Select và Combobox khi đứng cùng hàng.
  md: "min-h-11 px-4 py-2 text-sm leading-normal",
  lg: "min-h-12 px-6 py-4 text-base leading-normal",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary: "ocs-button--primary bg-button-pastel text-brand-ink border-brand-pink/40 enabled:hover:bg-button-pastel-hover",
  secondary: "bg-brand-pink text-brand-ink enabled:hover:bg-brand-pink-hover",
  outline: "ocs-button--outline border-[color:color-mix(in_srgb,var(--color-brand-lavender)_60%,var(--color-border))] bg-paper text-brand-ink enabled:hover:border-brand-pink enabled:hover:bg-brand-pink-surface",
  ghost: "bg-transparent text-brand-highlight enabled:hover:bg-brand-pink-light",
  danger: "bg-danger text-white enabled:hover:bg-state-danger-strong",
  excel: "border-2 border-excel bg-paper text-excel enabled:hover:border-excel-hover enabled:hover:bg-excel-surface enabled:hover:text-excel-hover focus-visible:outline-excel",
};

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  loadingText,
  startIcon,
  endIcon,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      {...props}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={twMerge(
        "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control border border-transparent font-sans font-semibold leading-tight transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink-focus enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:duration-[0.01ms]",
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
    >
      {loading ? (
        <LoaderCircle className="shrink-0 animate-[spin_0.8s_linear_infinite] motion-reduce:animate-none" size={16} aria-hidden="true" />
      ) : (
        startIcon
      )}
      <span>{loading && loadingText ? loadingText : children}</span>
      {!loading && endIcon}
    </button>
  );
}

export default Button;
