import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "./Button";
import { InlineError } from "./InlineError";

export interface ImagePickerProps {
  label: string;
  /** Ảnh đầu tiên là ảnh bìa. */
  value: File[];
  onChange: (files: File[]) => void;
  accept?: string[];
  maxFiles?: number;
  maxFileSizeMb?: number;
  helperText?: ReactNode;
  disabled?: boolean;
  className?: string;
}

function ImagePreview({ file, alt }: { file: File; alt: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img src={src} alt={alt} className="aspect-square w-full rounded-xl border border-brand-border-soft bg-surface-dashboard object-cover" />;
}

/** Chọn nhiều ảnh từ thiết bị, xem trước, xóa và đổi ảnh bìa. Component không tự tải ảnh lên máy chủ. */
export function ImagePicker({
  label,
  value,
  onChange,
  accept = ["image/jpeg", "image/png"],
  maxFiles = 5,
  maxFileSizeMb = 2,
  helperText,
  disabled = false,
  className,
}: ImagePickerProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  const addFiles = (files: File[]) => {
    if (!files.length) return;
    const problems: string[] = [];
    const valid = files.filter((file) => {
      if (!accept.includes(file.type) || !file.size) problems.push(`${file.name} không đúng định dạng.`);
      else if (file.size > maxFileSizeMb * 1024 * 1024) problems.push(`${file.name} vượt quá ${maxFileSizeMb} MB.`);
      else return true;
      return false;
    });
    const available = maxFiles - value.length;
    if (valid.length > available) problems.push(`Chỉ được chọn tối đa ${maxFiles} ảnh.`);
    setError(problems.join(" "));
    if (valid.length && available > 0) onChange([...value, ...valid.slice(0, available)]);
  };

  const update = (files: File[]) => {
    setError("");
    onChange(files);
  };

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={helperText ? `${id}-helper` : undefined} className={className}>
      <span id={`${id}-label`} className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink">{label}</span>
      <div className="space-y-3 rounded-xl border border-border bg-paper p-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={accept.join(",")}
            disabled={disabled}
            tabIndex={-1}
            aria-label={label}
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              // Cho phép chọn lại chính tệp vừa xóa.
              event.currentTarget.value = "";
              addFiles(files);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={disabled || value.length >= maxFiles}
            startIcon={<ImagePlus size={16} aria-hidden="true" />}
            onClick={() => inputRef.current?.click()}
          >
            Chọn ảnh
          </Button>
          <span className="text-xs font-semibold text-ink" role="status">{value.length}/{maxFiles} ảnh</span>
          {helperText && <span id={`${id}-helper`} className="text-xs text-muted">{helperText}</span>}
        </div>
        {value.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {value.map((file, index) => (
              <li key={`${file.name}-${file.lastModified}-${index}`} className="relative min-w-0 text-center">
                <ImagePreview file={file} alt={`${label} ${index + 1}`} />
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Xóa ảnh ${index + 1}`}
                  onClick={() => update(value.filter((_, i) => i !== index))}
                  className="absolute right-1.5 top-1.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-state-danger shadow-sm transition hover:bg-state-danger-soft disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <X size={14} aria-hidden="true" />
                </button>
                {index === 0 ? (
                  <span className="mt-1 block py-1 text-xs font-semibold text-brand-highlight">Ảnh bìa</span>
                ) : (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Đặt ảnh ${index + 1} làm ảnh bìa`}
                    onClick={() => update([file, ...value.filter((_, i) => i !== index)])}
                    className="mt-1 cursor-pointer rounded-md px-1.5 py-1 text-xs font-semibold text-muted transition hover:text-brand-highlight hover:underline disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    Đặt làm bìa
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <div className="mt-1.5" role="alert"><InlineError>{error}</InlineError></div>}
    </div>
  );
}
