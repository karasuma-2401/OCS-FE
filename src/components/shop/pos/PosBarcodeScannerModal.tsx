import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Flashlight,
  Keyboard,
  RefreshCw,
  Smartphone,
  Unplug,
  Wifi,
} from 'lucide-react';
import { Button, Modal } from '@/components/shared';
import { useRemoteScannerSession } from '@/hooks/useRemoteScannerSession';
import {
  createScanLatch,
  formatCameraErrorMessage,
  renderQrCodeSvgMarkup,
  setCameraTorch,
} from '@/utils/barcodeReader';
import { startLiveBarcodeScanner, type LiveScannerHandle } from '@/utils/liveBarcodeScanner';
import { posAudio } from './posAudio';

export type ScannerInputMode = 'phone' | 'camera';
export type ExternalRemoteScannerSession = ReturnType<typeof useRemoteScannerSession>;

export interface PosBarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
  /** Optional persistent remote session owned by parent (e.g. POS keeps pairing alive after closing modal). */
  externalRemoteSession?: ExternalRemoteScannerSession;
  /** Quét liền nhiều món: không tự đóng sau mỗi mã, hiện kết quả của mã vừa quét. */
  continuous?: { doneLabel: string; hint: React.ReactNode; feedback?: React.ReactNode };
}

const SCANNER_MODE_STORAGE_KEY = 'ocs:scanner-mode';

function resolveInitialScannerMode(): ScannerInputMode {
  if (typeof window === 'undefined') return 'phone';
  try {
    const saved = window.sessionStorage.getItem(SCANNER_MODE_STORAGE_KEY);
    if (saved === 'phone' || saved === 'camera') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  const isTouchMobile =
    window.matchMedia?.('(pointer: coarse)')?.matches || window.innerWidth < 768;
  return isTouchMobile ? 'camera' : 'phone';
}

export const PosBarcodeScannerModal: React.FC<PosBarcodeScannerModalProps> = ({
  open,
  onClose,
  onScanSuccess,
  externalRemoteSession,
  continuous,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerHandleRef = useRef<LiveScannerHandle | null>(null);
  const activeModeRef = useRef<ScannerInputMode>('phone');

  const [mode, setMode] = useState<ScannerInputMode>(resolveInitialScannerMode);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  activeModeRef.current = mode;

  // Camera giữ hàm nhận mã từ lúc khởi động, nên đọc hàm mới nhất qua ref khi quét liên tục.
  const isContinuous = Boolean(continuous);
  const onScanSuccessRef = useRef(onScanSuccess);
  onScanSuccessRef.current = onScanSuccess;
  const scanLatchRef = useRef(createScanLatch(1500));

  // Handle successful detection from local camera or manual input
  const handleDetected = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (cleaned) {
        posAudio.playScanBeep();
        onScanSuccessRef.current(cleaned);
        if (!isContinuous) onClose();
      }
    },
    [isContinuous, onClose],
  );

  // Internal remote session (used when parent does not manage a persistent session)
  const internalRemoteSession = useRemoteScannerSession({
    onScan: useCallback(
      (code: string) => {
        if (externalRemoteSession) return;
        posAudio.playScanBeep();
        onScanSuccessRef.current(code);
        if (!isContinuous) onClose();
      },
      [externalRemoteSession, isContinuous, onClose],
    ),
  });

  const remoteSession = externalRemoteSession ?? internalRemoteSession;
  const isPersistentRemote = Boolean(externalRemoteSession);

  // Clean up local camera stream
  const stopScanner = useCallback(() => {
    setTorchEnabled(false);
    setTorchAvailable(false);
    if (scannerHandleRef.current) {
      scannerHandleRef.current.stop();
      scannerHandleRef.current = null;
    }
  }, []);

  // Initialize and start local camera scanning
  const startScanner = useCallback(
    async (explicitDeviceId?: string) => {
      stopScanner();
      setIsLoading(true);
      setErrorMessage(null);

      try {
        if (!videoRef.current) return;
        const handle = await startLiveBarcodeScanner({
          videoEl: videoRef.current,
          deviceId: explicitDeviceId,
          onDecode: (code) => {
            // Tem còn trong khung thì chỉ tính một lần.
            if (isContinuous && !scanLatchRef.current.accept(code)) return;
            handleDetected(code);
          },
          onFrameEmpty: () => scanLatchRef.current.markEmpty(),
        });
        scannerHandleRef.current = handle;
        setDevices(handle.devices);
        setSelectedDeviceId(handle.activeDeviceId);
        setTorchAvailable(handle.torchSupported);
        setIsLoading(false);
      } catch (err: unknown) {
        setIsLoading(false);
        setErrorMessage(formatCameraErrorMessage(err));
      }
    },
    [handleDetected, isContinuous, stopScanner],
  );

  // Manage camera & remote pairing lifecycle when modal opens/closes or mode changes
  useEffect(() => {
    if (!open) {
      stopScanner();
      setErrorMessage(null);
      setIsLoading(true);
      setManualInput('');
      setCopiedLink(false);
      if (!isPersistentRemote && internalRemoteSession.session) {
        void internalRemoteSession.stopSession();
      }
      return;
    }

    if (mode === 'camera') {
      void startScanner(selectedDeviceId);
    } else {
      stopScanner();
      if (!remoteSession.session && remoteSession.status !== 'creating') {
        void remoteSession.startSession();
      }
    }

    return () => {
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  const handleModeChange = (nextMode: ScannerInputMode) => {
    setMode(nextMode);
    try {
      window.sessionStorage.setItem(SCANNER_MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
  };

  // Handle manual submit inside modal
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualInput.trim()) {
      handleDetected(manualInput.trim());
      if (isContinuous) setManualInput('');
    }
  };

  // Switch to next camera
  const handleSwitchCamera = () => {
    if (devices.length <= 1) return;
    const currentIndex = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % devices.length;
    const nextDevice = devices[nextIndex];
    if (nextDevice) {
      setSelectedDeviceId(nextDevice.deviceId);
      void startScanner(nextDevice.deviceId);
    }
  };

  const handleToggleTorch = async () => {
    const next = !torchEnabled;
    const ok = await setCameraTorch(videoRef.current, next);
    if (ok) {
      setTorchEnabled(next);
    }
  };

  const handleCopyPairingLink = async () => {
    if (!remoteSession.pairingUrl) return;
    try {
      await navigator.clipboard.writeText(remoteSession.pairingUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const qrSvgMarkup = useMemo(() => {
    if (!remoteSession.pairingUrl) return '';
    return renderQrCodeSvgMarkup(remoteSession.pairingUrl);
  }, [remoteSession.pairingUrl]);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5 text-state-warning-icon">
          {mode === 'phone' ? (
            <Smartphone className="size-5" aria-hidden="true" />
          ) : (
            <Camera className="size-5" aria-hidden="true" />
          )}
          <span className="font-extrabold text-ink">Quét mã vạch Barcode</span>
        </div>
      }
      description={
        mode === 'camera'
          ? 'Hướng camera vào mã vạch (Barcode / QR) trên tem mác sản phẩm để tự động nhận diện.'
          : undefined
      }
      className="max-w-md"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          {mode === 'camera' && devices.length > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
              onClick={handleSwitchCamera}
              title="Đổi camera trước / sau"
            >
              Đổi camera
            </Button>
          ) : mode === 'phone' && remoteSession.session ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
              onClick={() => void remoteSession.startSession()}
              title="Tạo mã QR ghép cặp mới"
            >
              Tạo mã mới
            </Button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {mode === 'phone' && isPersistentRemote && remoteSession.session && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                startIcon={<Unplug className="size-3.5" aria-hidden="true" />}
                onClick={() => void remoteSession.stopSession()}
                className="text-state-danger border-state-danger-border enabled:hover:bg-state-danger-soft"
              >
                Ngắt ĐT
              </Button>
            )}

            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              {continuous?.doneLabel ?? (mode === 'phone' && isPersistentRemote && remoteSession.status === 'connected'
                ? 'Thu gọn & tiếp tục bán'
                : 'Đóng')}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Mode Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Chọn thiết bị quét mã vạch"
          className="grid grid-cols-2 gap-1 rounded-xl bg-surface-dashboard p-1 border border-border/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'phone'}
            onClick={() => handleModeChange('phone')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              mode === 'phone'
                ? 'bg-white text-brand-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Smartphone className="size-3.5 text-brand-highlight" aria-hidden="true" />
            <span>Quét bằng điện thoại</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'camera'}
            onClick={() => handleModeChange('camera')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              mode === 'camera'
                ? 'bg-white text-brand-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Camera className="size-3.5 text-brand-highlight" aria-hidden="true" />
            <span>Camera thiết bị này</span>
          </button>
        </div>

        {/* Tab 1: Remote Phone Scanner Pairing */}
        {mode === 'phone' ? (
          <div className="rounded-2xl border border-border bg-surface-dashboard/60 p-4 space-y-3.5">
            {remoteSession.status === 'creating' ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted">
                <RefreshCw className="size-6 animate-spin text-brand-highlight" aria-hidden="true" />
                <span className="text-xs font-semibold">Đang tạo mã ghép cặp...</span>
              </div>
            ) : remoteSession.status === 'error' ? (
              <div className="flex flex-col items-center justify-center py-6 text-center gap-2.5">
                <AlertCircle className="size-8 text-state-danger-strong" aria-hidden="true" />
                <p className="text-xs font-medium text-state-danger max-w-xs">
                  {remoteSession.errorMessage || 'Không thể kết nối phiên quét từ xa.'}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => void remoteSession.startSession()}
                >
                  Thử lại
                </Button>
              </div>
            ) : (
              <>
                {/* Live Pairing Status Banner */}
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    remoteSession.status === 'connected'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {remoteSession.status === 'connected' ? (
                      <Wifi className="size-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="size-3.5 animate-spin text-amber-600 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {remoteSession.status === 'connected'
                        ? `Đã kết nối ${remoteSession.phoneLabel || 'điện thoại'} • Sẵn sàng quét`
                        : 'Đang chờ điện thoại quét mã QR...'}
                    </span>
                  </div>

                  {remoteSession.session && (
                    <span className="shrink-0 rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] font-bold text-ink border border-black/10">
                      #{remoteSession.session.pairCode}
                    </span>
                  )}
                </div>

                {/* QR Code Box */}
                <div className="flex flex-col items-center gap-2.5">
                  <div className="rounded-2xl border border-border bg-white p-3 shadow-xs">
                    {qrSvgMarkup ? (
                      <div
                        className="size-44"
                        aria-label="Mã QR để mở máy quét trên điện thoại"
                        dangerouslySetInnerHTML={{ __html: qrSvgMarkup }}
                      />
                    ) : (
                      <div className="size-44 flex items-center justify-center text-xs text-muted">
                        Đang tạo QR...
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-center text-muted leading-relaxed max-w-xs">
                    Mở <strong>Camera</strong> hoặc ứng dụng quét QR trên điện thoại, quét mã trên để mở trình quét (không cần đăng nhập lại).
                  </p>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    startIcon={
                      copiedLink ? (
                        <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )
                    }
                    onClick={() => void handleCopyPairingLink()}
                  >
                    {copiedLink ? 'Đã sao chép link quét' : 'Sao chép link mở trên điện thoại'}
                  </Button>
                </div>

                {/* Persistent POS Hint & Last Scan Feedback */}
                {remoteSession.status === 'connected' && (
                  <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs space-y-1 min-w-0 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 text-emerald-700 font-semibold min-w-0">
                      <span className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {remoteSession.scanCount > 0
                            ? `Đã nhận ${remoteSession.scanCount} lượt quét`
                            : 'Hãy đưa mã vạch sản phẩm vào camera điện thoại'}
                        </span>
                      </span>
                      {remoteSession.lastScannedCode && (
                        <span
                          title={remoteSession.lastScannedCode}
                          className="min-w-0 truncate font-mono text-[11px] text-ink bg-surface-dashboard px-1.5 py-0.5 rounded"
                        >
                          {remoteSession.lastScannedCode}
                        </span>
                      )}
                    </div>
                    {isPersistentRemote && (
                      <p className="text-[11px] text-muted">
                        {continuous?.hint ?? <>Bạn có thể bấm <strong>Thu gọn & tiếp tục bán</strong> để nhìn giỏ hàng và thanh toán ngay trong khi điện thoại vẫn quét liên tục.</>}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* Tab 2: Local Device Camera Viewport */
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-ink shadow-inner flex items-center justify-center">
            <video
              ref={videoRef}
              className="h-full w-full object-cover"
              playsInline
              muted
              autoPlay
            />

            {isLoading && !errorMessage && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/80 text-surface-default gap-2 z-10">
                <RefreshCw className="size-6 animate-spin text-accent" aria-hidden="true" />
                <span className="text-xs font-semibold">Đang kết nối camera...</span>
              </div>
            )}

            {errorMessage && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-brand-ink-deep/95 text-surface-default p-6 text-center gap-2.5 z-20">
                <AlertCircle className="size-8 text-accent" aria-hidden="true" />
                <p className="text-xs font-medium text-state-warning-muted leading-relaxed max-w-xs">
                  {errorMessage}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void startScanner(selectedDeviceId)}
                    className="text-xs bg-surface-default text-ink border-surface-default enabled:hover:bg-surface-default/90 enabled:hover:border-surface-default"
                  >
                    Thử kết nối lại
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => handleModeChange('phone')}
                    className="text-xs"
                  >
                    Dùng điện thoại quét
                  </Button>
                </div>
              </div>
            )}

            {!isLoading && !errorMessage && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-44 w-64 rounded-xl border-2 border-dashed border-accent/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                  <span className="absolute -top-1 -left-1 size-4 border-t-3 border-l-3 border-accent rounded-tl" />
                  <span className="absolute -top-1 -right-1 size-4 border-t-3 border-r-3 border-accent rounded-tr" />
                  <span className="absolute -bottom-1 -left-1 size-4 border-b-3 border-l-3 border-accent rounded-bl" />
                  <span className="absolute -bottom-1 -right-1 size-4 border-b-3 border-r-3 border-accent rounded-br" />
                  <div className="absolute inset-y-1/2 left-1 right-1 h-0.5 bg-gradient-to-r from-transparent via-accent to-transparent" />
                </div>

                {torchAvailable && (
                  <button
                    type="button"
                    onClick={() => void handleToggleTorch()}
                    className={`pointer-events-auto absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-xs cursor-pointer ${
                      torchEnabled
                        ? 'bg-accent text-ink'
                        : 'bg-ink/65 text-surface-default border border-white/20'
                    }`}
                  >
                    <Flashlight className="size-3.5" aria-hidden="true" />
                    <span>{torchEnabled ? 'Tắt đèn' : 'Đèn'}</span>
                  </button>
                )}

                <div className="absolute bottom-3 text-center">
                  <span className="rounded-full bg-ink/60 px-3 py-1 text-[11px] font-bold text-surface-default backdrop-blur-xs">
                    Căn mã vạch vào giữa khung
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {continuous?.feedback}

        {/* Fallback Manual Input */}
        <form onSubmit={handleManualSubmit} className="space-y-1.5 pt-1">
          <label className="block text-[11px] font-bold text-muted uppercase flex items-center gap-1">
            <Keyboard className="size-3 text-muted" aria-hidden="true" />
            <span>Hoặc nhập mã barcode thủ công:</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Nhập mã vạch sản phẩm..."
              className="flex-1 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted/60 focus:border-brand-highlight focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!manualInput.trim()}
              className="text-xs bg-accent enabled:hover:bg-accent-dark text-surface-default font-bold border-accent"
            >
              Thêm
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
