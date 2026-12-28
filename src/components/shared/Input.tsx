import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { InlineError } from "./InlineError";
import { joinClasses } from "./joinClasses";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  variant?: 'default' | 'filter';
  error?: ReactNode;
  helperText?: ReactNode;
  loading?: boolean;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

export function Input({
  id,
  label,
  variant = 'default',
  error,
  helperText,
  loading = false,
  disabled = false,
  startAdornment,
  endAdornment,
  className,
  "aria-describedby": ariaDescribedBy,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;
  const describedBy =
    [
      ariaDescribedBy,
      error ? errorId : undefined,
      helperText && !error ? helperId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={joinClasses("flex w-full flex-col", variant === 'filter' ? "gap-1.5" : "gap-2")}>
      {label && (
        <label
          htmlFor={inputId}
          className={joinClasses("block text-xs text-ink", variant === 'filter' ? "font-semibold leading-4" : "font-medium leading-normal")}
        >
          {label}
        </label>
      )}
      <div className="flex flex-col gap-1">
        <div className="relative">
          {startAdornment && (
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
              {startAdornment}
            </span>
          )}
          <input
            {...props}
            id={inputId}
            disabled={disabled || loading}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            aria-busy={loading || undefined}
            className={twMerge(
              joinClasses(
                "h-11 w-full rounded-control border bg-white px-3.5 py-2.5 text-sm leading-normal text-ink outline-none transition-colors placeholder:text-muted placeholder:opacity-100 focus:ring-2 disabled:cursor-not-allowed disabled:bg-surface-dashboard disabled:opacity-70",
                variant === 'filter' && "!py-2 !leading-5",
                error
                  ? "border-state-danger focus:border-state-danger focus:ring-state-danger/20"
                  : "border-border hover:border-brand-lavender focus:border-brand-pink-focus focus:ring-brand-pink/25",
                startAdornment ? "pl-10" : undefined,
                endAdornment || loading ? "pr-10" : undefined,
                className,
              ),
            )}
          />
          {loading ? (
            <LoaderCircle
              className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-brand-highlight motion-reduce:animate-none"
              aria-label="Đang tải"
            />
          ) : (
            endAdornment && (
              <span className="absolute inset-y-0 right-3 flex items-center text-muted">
                {endAdornment}
              </span>
            )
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
