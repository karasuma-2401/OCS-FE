import { Download, Image as ImageIcon } from "lucide-react";
import { Button } from "./Button";
import { PreviewDialog } from "./PreviewDialog";

export interface ImageLightboxModalProps {
  open: boolean;
  src: string;
  alt: string;
  title?: string;
  badgeText?: string;
  downloadName?: string;
  onClose: () => void;
}

/** Draggable, resizable, preset-sized image proof preview dialog. */
export function ImageLightboxModal({
  open,
  src,
  alt,
  title,
  badgeText,
  downloadName,
  onClose,
}: ImageLightboxModalProps) {
  if (!open || !src) return null;

  return (
    <PreviewDialog
      open={open}
      onClose={onClose}
      title={title || alt}
      badgeText={badgeText}
      iconTone="image"
      icon={<ImageIcon className="size-4" aria-hidden="true" />}
      closeAriaLabel="Đóng xem ảnh"
      contentClassName="items-center justify-center overflow-auto bg-brand-ink-deep/95 p-3 sm:p-5"
      actions={
        <>
          {downloadName && (
            <a
              href={src}
              download={downloadName}
              className="inline-flex h-8 min-h-8 items-center gap-1.5 rounded-lg bg-button-pastel px-2.5 text-xs font-semibold text-brand-ink transition hover:bg-button-pastel-hover focus-visible:outline-2 focus-visible:outline-brand-pink-focus"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Tải ảnh</span>
            </a>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="hidden h-8 min-h-8 px-2.5 text-xs sm:inline-flex"
          >
            Đóng
          </Button>
        </>
      }
    >
      <img
        src={src}
        alt={alt}
        className="max-h-full max-w-full rounded-lg object-contain shadow-xl"
      />
    </PreviewDialog>
  );
}
