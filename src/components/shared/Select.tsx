import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { InlineError } from "./InlineError";
import { joinClasses } from "./joinClasses";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode;
  error?: ReactNode;
  helperText?: ReactNode;
  loading?: boolean;
}

export function Select({
  id,
  label,
  error,
  helperText,
  loading = false,
  disabled = false,
  className,
  children,
  "aria-describedby": ariaDescribedBy,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const helperId = `${selectId}-helper`;
  const describedBy =
    [
      ariaDescribedBy,
      error ? errorId : undefined,
      helperText && !error ? helperId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium leading-normal text-ink"
        >
          {label}
        </label>
      )}
      <div className="flex flex-col gap-1">
        <div className="relative">
          <select
            {...props}
            id={selectId}
            disabled={disabled || loading}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            aria-busy={loading || undefined}
            className={twMerge(
              joinClasses(
                "h-11 w-full appearance-none rounded-control border bg-white px-3.5 py-2.5 pr-10 text-sm leading-normal text-ink outline-none transition-colors focus:ring-2 disabled:cursor-not-allowed disabled:bg-surface-dashboard disabled:opacity-70",
                error
                  ? "border-state-danger focus:border-state-danger focus:ring-state-danger/20"
                  : "border-border hover:border-brand-lavender focus:border-brand-pink-focus focus:ring-brand-pink/25",
                className,
              ),
            )}
          >
            {children}
          </select>
          {loading ? (
            <LoaderCircle
              className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-brand-highlight motion-reduce:animate-none"
              aria-label="Đang tải"
            />
          ) : (
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
          )}
        </div>
        {helperText && !error && (
          <p id={helperId} className="text-xs leading-normal text-muted">
            {helperText}
          </p>
        )}
        {error && (
          <div id={errorId}>
            <InlineError>{error}</InlineError>
          </div>
        )}
      </div>
    </div>
  );
}
