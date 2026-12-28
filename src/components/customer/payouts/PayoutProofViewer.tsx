import React, { useEffect, useState } from 'react';
import { FileText, Download, Maximize2, AlertCircle, ExternalLink } from 'lucide-react';
import { customerPayoutsApi } from '@/api/customerPayouts';
import { Skeleton } from '@/components/shared/Skeleton';
import { ImageLightboxModal } from '@/components/shared/ImageLightboxModal';

interface PayoutProofViewerProps {
  payoutId: string;
  payoutNumber: string;
  bankTransactionReference?: string | null;
  className?: string;
}

export const PayoutProofViewer: React.FC<PayoutProofViewerProps> = ({
  payoutId,
  payoutNumber,
  bankTransactionReference,
  className = '',
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setLoading(true);
    setError(false);

    const controller = new AbortController();

    customerPayoutsApi
      .proof(payoutId, controller.signal)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (controller.signal.aborted || !active) return;
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [payoutId]);

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-ink">
          <FileText size={15} className="text-brand-highlight" aria-hidden="true" />
          <span>Chứng từ chuyển khoản thực tế</span>
        </div>
        {bankTransactionReference && (
          <span className="inline-flex items-center rounded-md border border-brand-border-soft bg-white px-2 py-0.5 text-[11px] font-medium text-muted">
            Mã GD: <strong className="ml-1 text-ink">{bankTransactionReference}</strong>
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-brand-border-soft bg-surface-dashboard p-6">
          <div className="space-y-2 text-center">
            <Skeleton className="mx-auto h-32 w-48 rounded-lg" />
            <p className="text-xs text-muted">Đang tải chứng từ thanh toán...</p>
          </div>
        </div>
      ) : error || !imageUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-brand-border-soft bg-surface-dashboard/60 p-4 text-xs text-muted">
          <AlertCircle size={18} className="shrink-0 text-state-warning-icon" />
          <div>
            <p className="font-semibold text-ink">Chưa có ảnh chứng từ hoặc không thể tải</p>
            <p className="text-muted">
              {bankTransactionReference
                ? `Vui lòng đối chiếu với mã giao dịch ngân hàng: ${bankTransactionReference}`
                : 'Cửa hàng chưa đính kèm ảnh ủy nhiệm chi hoặc chứng từ không khả dụng.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative group overflow-hidden rounded-xl border border-brand-border-soft bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Phóng to chứng từ chuyển khoản ${payoutNumber}`}
            className="relative flex max-h-60 w-full cursor-pointer items-center justify-center overflow-hidden bg-surface-dashboard/60 p-2 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-highlight"
          >
            <img
              src={imageUrl}
              alt={`Chứng từ chuyển khoản ${payoutNumber}`}
              className="max-h-56 max-w-full rounded object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-ink/40 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border-soft bg-white/95 px-3 py-1.5 text-xs font-semibold text-brand-ink shadow-xs">
                <Maximize2 size={14} aria-hidden="true" />
                Phóng to
              </span>
            </span>
          </button>
          <div className="flex items-center justify-between border-t border-brand-border-soft bg-white px-3 py-2 text-xs text-muted">
            <span>Bấm vào ảnh để xem chi tiết cỡ lớn</span>
            <div className="flex items-center gap-3">
              <a
                href={imageUrl}
                download={`chung-tu-${payoutNumber}.png`}
                className="inline-flex items-center gap-1 font-semibold text-text-secondary hover:text-brand-highlight hover:underline"
              >
                <Download size={12} aria-hidden="true" />
                Tải ảnh
              </a>
              <button
                type="button"
                className="inline-flex items-center gap-1 font-semibold text-brand-highlight hover:underline"
                onClick={() => setLightboxOpen(true)}
              >
                Xem chi tiết <ExternalLink size={12} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <ImageLightboxModal
        open={lightboxOpen && Boolean(imageUrl)}
        onClose={() => setLightboxOpen(false)}
        src={imageUrl || ''}
        alt={`Chứng từ chuyển khoản ${payoutNumber}`}
        title={`Chứng từ chuyển khoản - Lệnh ${payoutNumber}`}
        badgeText={bankTransactionReference ? `Mã GD: ${bankTransactionReference}` : undefined}
        downloadName={`chung-tu-${payoutNumber}.png`}
      />
    </div>
  );
};
