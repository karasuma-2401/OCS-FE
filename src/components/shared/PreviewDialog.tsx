import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Download,
  ExternalLink,
  FileText,
  GripHorizontal,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { twMerge } from "tailwind-merge";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Button } from "./Button";

type PreviewWindowPreset = "compact" | "standard" | "wide";
type ResizeDirection = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

interface WindowRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PREVIEW_WINDOW_PRESETS: Record<
  PreviewWindowPreset,
  { label: string; width: string; height: string }
> = {
  compact: {
    label: "Nhỏ gọn",
    width: "min(92vw, 768px)",
    height: "min(64dvh, 580px)",
  },
  standard: {
    label: "Tiêu chuẩn",
    width: "min(94vw, 1024px)",
    height: "min(78dvh, 760px)",
  },
  wide: {
    label: "Mở rộng",
    width: "min(96vw, 1360px)",
    height: "min(88dvh, 900px)",
  },
};

const PRESET_ORDER: PreviewWindowPreset[] = ["compact", "standard", "wide"];
const MIN_WIDTH = 480;
const MIN_HEIGHT = 360;
const VIEWPORT_PADDING = 8;

const RESIZE_HANDLES: Array<{
  direction: ResizeDirection;
  label: string;
  className: string;
}> = [
  {
    direction: "n",
    label: "Kéo cạnh trên để chỉnh chiều cao",
    className:
      "top-0 right-3 left-3 z-20 h-1.5 cursor-ns-resize transition-colors hover:bg-brand-pink/30",
  },
  {
    direction: "s",
    label: "Kéo cạnh dưới để chỉnh chiều cao",
    className:
      "right-3 bottom-0 left-3 z-20 h-1.5 cursor-ns-resize transition-colors hover:bg-brand-pink/30",
  },
  {
    direction: "w",
    label: "Kéo cạnh trái để chỉnh chiều rộng",
    className:
      "top-3 bottom-3 left-0 z-20 w-1.5 cursor-ew-resize transition-colors hover:bg-brand-pink/30",
  },
  {
    direction: "e",
    label: "Kéo cạnh phải để chỉnh chiều rộng",
    className:
      "top-3 right-0 bottom-3 z-20 w-1.5 cursor-ew-resize transition-colors hover:bg-brand-pink/30",
  },
  {
    direction: "nw",
    label: "Kéo góc trên-trái để thay đổi kích thước khung xem",
    className:
      "top-0 left-0 z-30 size-3 cursor-nwse-resize rounded-tl-2xl transition-colors hover:bg-brand-pink/40",
  },
  {
    direction: "ne",
    label: "Kéo góc trên-phải để thay đổi kích thước khung xem",
    className:
      "top-0 right-0 z-30 size-3 cursor-nesw-resize rounded-tr-2xl transition-colors hover:bg-brand-pink/40",
  },
  {
    direction: "sw",
    label: "Kéo góc dưới-trái để thay đổi kích thước khung xem",
    className:
      "bottom-0 left-0 z-30 size-3 cursor-nesw-resize rounded-bl-2xl transition-colors hover:bg-brand-pink/40",
  },
  {
    direction: "se",
    label: "Kéo góc dưới-phải để thay đổi kích thước khung xem trước",
    className:
      "right-0 bottom-0 z-30 flex size-5 cursor-nwse-resize items-end justify-end rounded-br-2xl p-1 text-muted hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-brand-pink-focus",
  },
];

function clamp(value: number, min: number, max: number): number {
  if (max <= min) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatPreviewFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export interface PreviewDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  badgeText?: string;
  icon?: ReactNode;
  iconTone?: "pdf" | "image";
  closeAriaLabel?: string;
  actions?: ReactNode;
  contentClassName?: string;
  children:
    | ReactNode
    | ((state: { isFullscreen: boolean; isInteracting: boolean }) => ReactNode);
}

/** Draggable, resizable, preset-sized floating preview dialog for PDFs and proof images. */
export function PreviewDialog({
  open,
  onClose,
  title,
  badgeText,
  icon,
  iconTone = "pdf",
  closeAriaLabel = "Đóng cửa sổ",
  actions,
  contentClassName,
  children,
}: PreviewDialogProps) {
  const [sizePreset, setSizePreset] = useState<PreviewWindowPreset>("standard");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [customRect, setCustomRect] = useState<WindowRect | null>(null);
  const [activeInteraction, setActiveInteraction] = useState<
    "move" | "resize" | null
  >(null);

  const frameRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  const interactionCleanupRef = useRef<(() => void) | null>(null);
  onCloseRef.current = onClose;

  useEffect(() => {
    return () => {
      interactionCleanupRef.current?.();
      interactionCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current?.focus({ preventScroll: true });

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

  useEffect(() => {
    if (!customRect || isFullscreen || typeof window === "undefined") return;
    const handleWindowResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setCustomRect((prev) => {
        if (!prev) return prev;
        const width = Math.round(
          clamp(prev.width, MIN_WIDTH, vw - VIEWPORT_PADDING * 2),
        );
        const height = Math.round(
          clamp(prev.height, MIN_HEIGHT, vh - VIEWPORT_PADDING * 2),
        );
        const left = Math.round(
          clamp(prev.left, VIEWPORT_PADDING, vw - width - VIEWPORT_PADDING),
        );
        const top = Math.round(
          clamp(prev.top, VIEWPORT_PADDING, vh - height - VIEWPORT_PADDING),
        );
        if (
          left === prev.left &&
          top === prev.top &&
          width === prev.width &&
          height === prev.height
        ) {
          return prev;
        }
        return { left, top, width, height };
      });
    };

    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, [customRect, isFullscreen]);

  if (!open || typeof document === "undefined") return null;

  const handleSelectPreset = (preset: PreviewWindowPreset) => {
    setSizePreset(preset);
    setCustomRect(null);
    setIsFullscreen(false);
  };

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  const startPointerInteraction = (
    mode: "move" | "resize",
    onMove: (dx: number, dy: number, startRect: DOMRect) => void,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (isFullscreen || typeof window === "undefined") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const frameEl = frameRef.current;
    if (!frameEl) return;

    event.preventDefault();
    event.stopPropagation();

    interactionCleanupRef.current?.();

    const startRect = frameEl.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;

    setActiveInteraction(mode);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      onMove(
        moveEvent.clientX - startX,
        moveEvent.clientY - startY,
        startRect,
      );
    };

    const stopInteraction = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopInteraction);
      window.removeEventListener("pointercancel", stopInteraction);
      interactionCleanupRef.current = null;
      setActiveInteraction(null);
    };

    interactionCleanupRef.current = stopInteraction;
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopInteraction);
    window.addEventListener("pointercancel", stopInteraction);
  };

  const handleStartMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isFullscreen || typeof window === "undefined") return;
    if (window.innerWidth < 640) return;
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, [data-no-drag="true"]',
      )
    ) {
      return;
    }

    startPointerInteraction(
      "move",
      (dx, dy, startRect) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const width = Math.round(startRect.width);
        const height = Math.round(startRect.height);
        const left = Math.round(
          clamp(
            startRect.left + dx,
            VIEWPORT_PADDING,
            vw - width - VIEWPORT_PADDING,
          ),
        );
        const top = Math.round(
          clamp(
            startRect.top + dy,
            VIEWPORT_PADDING,
            vh - height - VIEWPORT_PADDING,
          ),
        );

        setCustomRect({ left, top, width, height });
      },
      event,
    );
  };

  const handleStartResize = (
    direction: ResizeDirection,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    const resizesEast = direction.includes("e");
    const resizesWest = direction.includes("w");
    const resizesSouth = direction.includes("s");
    const resizesNorth = direction.includes("n");

    startPointerInteraction(
      "resize",
      (dx, dy, startRect) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const rightEdge = startRect.left + startRect.width;
        const bottomEdge = startRect.top + startRect.height;

        let nextLeft = startRect.left;
        let nextWidth = startRect.width;
        let nextTop = startRect.top;
        let nextHeight = startRect.height;

        if (resizesEast) {
          nextWidth = clamp(
            startRect.width + dx,
            MIN_WIDTH,
            vw - startRect.left - VIEWPORT_PADDING,
          );
        } else if (resizesWest) {
          const maxLeft = rightEdge - MIN_WIDTH;
          nextLeft = clamp(startRect.left + dx, VIEWPORT_PADDING, maxLeft);
          nextWidth = rightEdge - nextLeft;
        }

        if (resizesSouth) {
          nextHeight = clamp(
            startRect.height + dy,
            MIN_HEIGHT,
            vh - startRect.top - VIEWPORT_PADDING,
          );
        } else if (resizesNorth) {
          const maxTop = bottomEdge - MIN_HEIGHT;
          nextTop = clamp(startRect.top + dy, VIEWPORT_PADDING, maxTop);
          nextHeight = bottomEdge - nextTop;
        }

        setCustomRect({
          left: Math.round(nextLeft),
          top: Math.round(nextTop),
          width: Math.round(nextWidth),
          height: Math.round(nextHeight),
        });
      },
      event,
    );
  };

  const activePreset = PREVIEW_WINDOW_PRESETS[sizePreset];
  const isInteracting = activeInteraction !== null;

  const dialogStyle: CSSProperties | undefined = isFullscreen
    ? undefined
    : customRect
      ? {
          position: "fixed",
          left: `${customRect.left}px`,
          top: `${customRect.top}px`,
          margin: 0,
          width: `min(calc(100vw - 1rem), ${customRect.width}px)`,
          height: `min(calc(100dvh - 1rem), ${customRect.height}px)`,
        }
      : {
          width: activePreset.width,
          height: activePreset.height,
        };

  const iconBadgeClass =
    iconTone === "pdf"
      ? "border-state-danger-border bg-state-danger-soft text-state-danger-icon"
      : "border-brand-lavender/60 bg-brand-pink-light text-brand-highlight";

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-ink/55 p-2 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={dialogStyle}
        className={twMerge(
          "animate-inv-modal-in flex flex-col overflow-hidden bg-white shadow-2xl outline-none",
          !isInteracting &&
            "transition-[width,height] duration-150 ease-out motion-reduce:transition-none",
          isFullscreen
            ? "fixed inset-0 m-0 h-dvh max-h-dvh w-dvw rounded-none border-0"
            : "max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] rounded-2xl border border-brand-lavender/50",
        )}
      >
        <div
          ref={frameRef}
          className={twMerge(
            "relative flex h-full min-h-0 w-full flex-col",
            isInteracting && "select-none",
          )}
        >
          <div
            onPointerDown={handleStartMove}
            onDoubleClick={(event) => {
              const target = event.target as HTMLElement | null;
              if (target?.closest('button, a, [data-no-drag="true"]')) return;
              handleToggleFullscreen();
            }}
            title={
              !isFullscreen
                ? "Giữ chuột để kéo di chuyển cửa sổ · Nhấp đúp để toàn màn hình"
                : undefined
            }
            className={twMerge(
              "flex shrink-0 items-center justify-between gap-3 border-b border-brand-border-soft bg-white px-4 py-3 sm:px-5",
              !isFullscreen && "rounded-t-2xl sm:cursor-grab",
              activeInteraction === "move" && "sm:cursor-grabbing",
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {!isFullscreen && (
                <GripHorizontal
                  className="hidden size-4 shrink-0 text-muted/60 sm:block"
                  aria-hidden="true"
                />
              )}
              <span
                className={twMerge(
                  "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border",
                  iconBadgeClass,
                )}
              >
                {icon ?? <FileText className="size-4" aria-hidden="true" />}
              </span>
              <div className="min-w-0">
                <h3
                  className="truncate text-sm font-semibold tracking-tight text-brand-ink"
                  title={title}
                >
                  {title}
                </h3>
              </div>
              {badgeText && (
                <span className="hidden shrink-0 items-center rounded-md border border-brand-border-soft bg-surface-dashboard px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-text-secondary md:inline-flex">
                  {badgeText}
                </span>
              )}
            </div>

            <div
              className="flex shrink-0 items-center gap-1.5 sm:gap-2"
              data-no-drag="true"
            >
              {customRect && !isFullscreen && (
                <span
                  className="hidden items-center rounded-md border border-brand-border-soft bg-surface-dashboard px-2 py-1 text-[11px] font-medium tabular-nums text-text-secondary lg:inline-flex"
                  title="Kích thước cửa sổ tùy chỉnh"
                >
                  {customRect.width} × {customRect.height}
                </span>
              )}

              <div
                role="group"
                aria-label="Chọn kích thước cửa sổ xem trước"
                className="hidden select-none items-center rounded-lg border border-brand-border-soft bg-surface-dashboard/90 p-0.5 sm:inline-flex"
              >
                {PRESET_ORDER.map((presetKey) => {
                  const isActive =
                    !isFullscreen && !customRect && sizePreset === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleSelectPreset(presetKey)}
                      className={twMerge(
                        "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-pink-focus",
                        isActive
                          ? "border border-brand-lavender/60 bg-white text-brand-ink shadow-2xs"
                          : "border border-transparent text-text-secondary hover:text-brand-ink",
                      )}
                    >
                      {PREVIEW_WINDOW_PRESETS[presetKey].label}
                    </button>
                  );
                })}
              </div>

              {actions}

              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={isFullscreen}
                aria-label={
                  isFullscreen
                    ? "Thu nhỏ cửa sổ xem trước"
                    : "Mở toàn màn hình"
                }
                startIcon={
                  isFullscreen ? (
                    <Minimize2 className="size-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="size-3.5 shrink-0" aria-hidden="true" />
                  )
                }
                onClick={handleToggleFullscreen}
                className="min-h-8 h-8 gap-0 rounded-lg px-2.5 py-1 text-xs md:gap-1.5"
              >
                <span className="hidden md:inline">
                  {isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}
                </span>
              </Button>

              <span
                className="hidden h-5 w-px bg-brand-border-soft sm:block"
                aria-hidden="true"
              />

              <button
                type="button"
                aria-label={closeAriaLabel}
                onClick={onClose}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition hover:bg-brand-pink-light hover:text-brand-highlight focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className={twMerge(
              "relative flex min-h-0 flex-1 flex-col",
              isFullscreen
                ? "bg-surface-dashboard p-0"
                : "bg-surface-dashboard/80 p-2.5 sm:p-3.5",
            )}
          >
            <div
              className={twMerge(
                "flex min-h-0 h-full w-full flex-1 flex-col overflow-hidden bg-white",
                isFullscreen
                  ? "rounded-none border-0"
                  : "rounded-xl border border-brand-border-soft shadow-2xs",
                contentClassName,
              )}
            >
              {typeof children === "function"
                ? children({ isFullscreen, isInteracting })
                : children}
            </div>

            {isInteracting && (
              <div className="absolute inset-0 z-10" aria-hidden="true" />
            )}

            {activeInteraction === "resize" && customRect && (
              <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-brand-ink-deep/85 px-3 py-1 text-xs font-medium tabular-nums text-white shadow-md backdrop-blur-xs">
                {customRect.width} × {customRect.height} px
              </div>
            )}
          </div>

          {!isFullscreen &&
            RESIZE_HANDLES.map((handle) => {
              const isCornerGrip = handle.direction === "se";
              if (isCornerGrip) {
                return (
                  <button
                    key={handle.direction}
                    type="button"
                    aria-label={handle.label}
                    title={handle.label}
                    onPointerDown={(event) =>
                      handleStartResize(handle.direction, event)
                    }
                    className={twMerge(
                      "hidden absolute sm:flex",
                      handle.className,
                    )}
                  >
                    <svg
                      viewBox="0 0 12 12"
                      className="size-3"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M10.5 3.5 3.5 10.5M10.5 7.5 7.5 10.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                );
              }

              return (
                <div
                  key={handle.direction}
                  role="presentation"
                  data-resize-handle={handle.direction}
                  aria-hidden="true"
                  title={handle.label}
                  onPointerDown={(event) =>
                    handleStartResize(handle.direction, event)
                  }
                  className={twMerge(
                    "hidden absolute sm:block",
                    handle.className,
                  )}
                />
              );
            })}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export interface PdfPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  previewUrl: string;
  fileName?: string;
  fileSize?: number;
  externalUrl?: string;
  downloadName?: string;
}

export function PdfPreviewDialog({
  open,
  onClose,
  previewUrl,
  fileName,
  fileSize,
  externalUrl,
  downloadName,
}: PdfPreviewDialogProps) {
  useDocumentTitle(open && previewUrl ? fileName : null);

  if (!open || !previewUrl) return null;

  const resolvedTitle = fileName || "Xem trước tài liệu PDF";
  const sizeBadge =
    typeof fileSize === "number" && fileSize > 0
      ? formatPreviewFileSize(fileSize)
      : undefined;

  const actions =
    externalUrl || downloadName ? (
      <>
        {downloadName && (
          <a
            href={previewUrl}
            download={downloadName}
            className="inline-flex h-8 min-h-8 items-center gap-1.5 rounded-lg bg-button-pastel px-2.5 text-xs font-semibold text-brand-ink transition hover:bg-button-pastel-hover focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Tải xuống</span>
          </a>
        )}
        {externalUrl && (
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 min-h-8 items-center gap-1.5 rounded-lg border border-brand-border-soft bg-white px-2.5 text-xs font-medium text-brand-ink transition hover:bg-brand-pink-surface focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Tab mới</span>
          </a>
        )}
      </>
    ) : undefined;

  return (
    <PreviewDialog
      open={open}
      onClose={onClose}
      title={resolvedTitle}
      badgeText={sizeBadge}
      iconTone="pdf"
      closeAriaLabel="Đóng xem PDF"
      actions={actions}
    >
      {({ isInteracting }) => (
        <iframe
          src={previewUrl}
          title={fileName || "Xem trước PDF"}
          className={twMerge(
            "h-full w-full border-0",
            isInteracting && "pointer-events-none",
          )}
        />
      )}
    </PreviewDialog>
  );
}
