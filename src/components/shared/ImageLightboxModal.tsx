import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { Button } from "./Button";

export interface ImageLightboxModalProps {
  open: boolean;
  src: string;
  alt: string;
  title?: string;
  downloadName?: string;
  onClose: () => void;
}

/** Full-screen image preview dialog with Escape, backdrop click, and explicit close controls. */
export function ImageLightboxModal({
  open,
  src,
  alt,
  title,
  downloadName,
  onClose,
}: ImageLightboxModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onCloseRef.current();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      previousFocus?.focus();
    };
  }, [open]);

  if (!open || !src) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || alt}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-ink/75 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="animate-inv-modal-in flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-paper px-4 py-3 sm:px-5">
          <h3 className="truncate text-sm font-bold text-brand-ink sm:text-base">
            {title || alt}
          </h3>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng xem ảnh"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-text-secondary transition hover:bg-brand-pink-light hover:text-brand-highlight focus-visible:outline-2 focus-visible:outline-brand-highlight"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-ink/90 p-3 sm:p-5">
          <img
            src={src}
            alt={alt}
            className="max-h-[72dvh] max-w-full rounded-lg object-contain shadow-xl"
          />
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-paper px-4 py-3 sm:px-5">
          {downloadName && (
            <a
              href={src}
              download={downloadName}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-control bg-button-pastel px-3 py-2 text-xs font-semibold text-brand-ink transition hover:bg-button-pastel-hover focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
            >
              <Download size={14} aria-hidden="true" />
              <span>Tải ảnh</span>
            </a>
          )}
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
