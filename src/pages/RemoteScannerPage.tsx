import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Flashlight,
  Keyboard,
  RefreshCw,
  ScanBarcode,
  Smartphone,
  Wifi,
  WifiOff,
  ZoomIn,
} from 'lucide-react';
import { remoteScannerApi } from '@/api/remoteScanner';
import { parseProblemDetails } from '@/api/auth';
import { Button } from '@/components/shared';
import { posAudio } from '@/components/shop/pos/posAudio';
import {
  createScanLatch,
  formatCameraErrorMessage,
  setCameraTorch,
  setCameraZoom,
  type CameraZoomCapabilities,
} from '@/utils/barcodeReader';
import { startLiveBarcodeScanner, type LiveScannerHandle } from '@/utils/liveBarcodeScanner';

interface ScannedHistoryItem {
  id: string;
  barcode: string;
  sentAt: string;
  status: 'sending' | 'sent' | 'error';
  error?: string;
}

export const RemoteScannerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session')?.trim() ?? '';
  const pairToken = searchParams.get('token')?.trim() ?? '';

  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerHandleRef = useRef<LiveScannerHandle | null>(null);
  const scanLatchRef = useRef(createScanLatch(2500));
  const [latchedCode, setLatchedCode] = useState<string | null>(null);

  const [pairCode, setPairCode] = useState<string>('');
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'retrying' | 'expired'>('connecting');
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [cameraLoading, setCameraLoading] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [zoomCaps, setZoomCaps] = useState<CameraZoomCapabilities>({
    supported: false,
    min: 1,
    max: 1,
    current: 1,
  });
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const [manualInput, setManualInput] = useState('');
  const [flashBanner, setFlashBanner] = useState<{ code: string; key: number } | null>(null);
  const [history, setHistory] = useState<ScannedHistoryItem[]>([]);

  const detectDeviceLabel = () => {
    if (typeof navigator === 'undefined') return 'Điện thoại';
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return 'iPhone';
    if (/iPad/i.test(ua)) return 'iPad';
    if (/Android/i.test(ua)) return 'Android';
    return 'Thiết bị di động';
  };

  // Pair & heartbeat with PC session (only expire on explicit 404/401, retry on transient glitches)
  const connectToSession = useCallback(async () => {
    if (!sessionId || !pairToken) {
      setConnectionState('expired');
      setConnectionError('Đường dẫn ghép cặp không hợp lệ hoặc bị thiếu thông tin.');
      return false;
    }

    try {
      const res = await remoteScannerApi.connectPhone(sessionId, pairToken, detectDeviceLabel());
      setPairCode(res.pairCode);
      setConnectionState('connected');
      setConnectionError(null);
      return true;
    } catch (err) {
      const problem = parseProblemDetails(err);
      if (problem.status === 404 || problem.status === 401 || problem.status === 403) {
        setConnectionState('expired');
        setConnectionError(
          problem.detail || problem.title || 'Phiên quét đã hết hạn hoặc đã bị đóng trên máy tính.',
        );
      } else {
        setConnectionState('retrying');
        setConnectionError(null);
      }
      return false;
    }
  }, [sessionId, pairToken]);

  useEffect(() => {
    let active = true;
    void connectToSession();

    const heartbeat = window.setInterval(() => {
      if (active && sessionId && pairToken) {
        void connectToSession();
      }
    }, 20000);

    return () => {
      active = false;
      window.clearInterval(heartbeat);
      if (sessionId && pairToken) {
        void remoteScannerApi.disconnectPhone(sessionId, pairToken).catch(() => {});
      }
    };
  }, [connectToSession, sessionId, pairToken]);

  const sendBarcode = useCallback(
    async (rawCode: string, bypassLatch = false) => {
      const code = rawCode.trim();
      if (!code || !sessionId || !pairToken) return;
      // Ignore the pairing QR URL itself if camera briefly sees it on the PC screen
      if (!bypassLatch && code.includes('/remote-scan?') && code.includes('session=')) {
        return;
      }

      if (!bypassLatch && !scanLatchRef.current.accept(code)) {
        return;
      }
      setLatchedCode(scanLatchRef.current.getLatchedCode());

      const now = Date.now();

      const clientScanId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${now}-${Math.random().toString(36).slice(2, 8)}`;

      posAudio.playScanBeep();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(55);
      }

      setFlashBanner({ code, key: now });

      const sentAt = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setHistory((prev) => [
        { id: clientScanId, barcode: code, sentAt, status: 'sending' as const },
        ...prev.slice(0, 9),
      ]);

      try {
        await remoteScannerApi.pushScan(sessionId, pairToken, code, clientScanId);
        setConnectionState('connected');
        setHistory((prev) =>
          prev.map((item) => (item.id === clientScanId ? { ...item, status: 'sent' } : item)),
        );
      } catch (err) {
        const problem = parseProblemDetails(err);
        const msg = problem.detail || problem.title || 'Không gửi được mã lên máy tính.';
        if (problem.status === 404 || problem.status === 401 || problem.status === 403) {
          setConnectionState('expired');
          setConnectionError(msg);
        } else {
          setConnectionState('retrying');
        }
        setHistory((prev) =>
          prev.map((item) =>
            item.id === clientScanId ? { ...item, status: 'error', error: msg } : item,
          ),
        );
      }
    },
    [sessionId, pairToken],
  );

  const stopCamera = useCallback(() => {
    setTorchEnabled(false);
    setTorchAvailable(false);
    setZoomLevel(1);
    setZoomCaps({ supported: false, min: 1, max: 1, current: 1 });
    if (scannerHandleRef.current) {
      scannerHandleRef.current.stop();
      scannerHandleRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (explicitDeviceId?: string) => {
      stopCamera();
      setCameraLoading(true);
      setCameraError(null);

      try {
        if (!videoRef.current) return;
        const handle = await startLiveBarcodeScanner({
          videoEl: videoRef.current,
          deviceId: explicitDeviceId,
          onDecode: (code) => {
            void sendBarcode(code);
          },
          onFrameEmpty: () => {
            const before = scanLatchRef.current.getLatchedCode();
            scanLatchRef.current.markEmpty();
            if (before !== null && scanLatchRef.current.getLatchedCode() === null) {
              setLatchedCode(null);
            }
          },
        });
        scannerHandleRef.current = handle;
        setDevices(handle.devices);
        setSelectedDeviceId(handle.activeDeviceId);
        setTorchAvailable(handle.torchSupported);
        setZoomCaps(handle.zoom);

        // Auto-apply gentle 1.5x zoom on rear phone camera so clothing tags & screen barcodes fill the frame crisply
        if (handle.zoom.supported && handle.zoom.max >= 1.5) {
          const initialZoom = Math.min(1.5, handle.zoom.max);
          const applied = await setCameraZoom(videoRef.current, initialZoom);
          setZoomLevel(applied ? initialZoom : 1);
        } else {
          setZoomLevel(1);
        }

        setCameraLoading(false);
      } catch (err) {
        setCameraLoading(false);
        setCameraError(formatCameraErrorMessage(err));
      }
    },
    [sendBarcode, stopCamera],
  );

  useEffect(() => {
    if (connectionState === 'expired') {
      stopCamera();
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionState === 'expired']);

  const handleToggleTorch = async () => {
    const next = !torchEnabled;
    const ok = await setCameraTorch(videoRef.current, next);
    if (ok) {
      setTorchEnabled(next);
    }
  };

  const handleToggleZoom = async () => {
    if (!zoomCaps.supported) return;
    const targetZoom =
      zoomLevel < 1.4
        ? Math.min(1.5, zoomCaps.max)
        : zoomLevel < 1.9 && zoomCaps.max >= 2
          ? Math.min(2, zoomCaps.max)
          : Math.max(1, zoomCaps.min);
    const ok = await setCameraZoom(videoRef.current, targetZoom);
    if (ok) {
      setZoomLevel(targetZoom);
    }
  };

  const handleSwitchCamera = () => {
    if (devices.length <= 1) return;
    const currentIndex = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % devices.length;
    const nextDevice = devices[nextIndex];
    if (nextDevice) {
      void startCamera(nextDevice.deviceId);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    void sendBarcode(manualInput, true);
    setManualInput('');
  };

  return (
    <div className="min-h-dvh bg-brand-ink-deep text-surface-default flex flex-col">
      {/* Top Status Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3 bg-brand-ink">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-highlight text-white">
            <ScanBarcode className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold tracking-tight truncate">
              Máy Quét Từ Xa OCS
            </h1>
            <p className="text-[11px] text-white/70 truncate">
              {pairCode ? `Mã phiên: #${pairCode}` : 'Đang ghép cặp với máy tính'}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold shrink-0 ${
            connectionState === 'connected'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
              : connectionState === 'expired'
                ? 'bg-red-500/20 text-red-200 border border-red-400/30'
                : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
          }`}
        >
          {connectionState === 'connected' ? (
            <>
              <Wifi className="size-3" aria-hidden="true" />
              <span>Đã nối PC</span>
            </>
          ) : connectionState === 'expired' ? (
            <>
              <WifiOff className="size-3" aria-hidden="true" />
              <span>Hết phiên</span>
            </>
          ) : (
            <>
              <RefreshCw className="size-3 animate-spin" aria-hidden="true" />
              <span>{connectionState === 'retrying' ? 'Đang nối lại...' : 'Đang nối...'}</span>
            </>
          )}
        </span>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col gap-3 p-3.5 max-w-md w-full mx-auto">
        {connectionState === 'expired' ? (
          <div className="my-auto rounded-2xl border border-white/15 bg-white/5 p-6 text-center space-y-3">
            <AlertCircle className="size-10 text-accent mx-auto" aria-hidden="true" />
            <h2 className="text-base font-bold">Phiên quét đã kết thúc</h2>
            <p className="text-xs text-white/75 leading-relaxed">
              {connectionError || 'Phiên quét không tồn tại hoặc đã bị đóng trên máy tính. Lưu ý: nếu bạn chuyển tab trên máy tính khỏi trang POS (khi dùng phiên cũ), hãy quay lại POS để lấy QR mới.'}
            </p>
            {sessionId && pairToken && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void connectToSession()}
                className="mx-auto"
              >
                Thử kết nối lại
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Camera Viewport */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black border border-white/15 shadow-lg flex items-center justify-center">
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                playsInline
                muted
                autoPlay
              />

              {cameraLoading && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 gap-2 z-10">
                  <RefreshCw className="size-6 animate-spin text-accent" aria-hidden="true" />
                  <span className="text-xs font-semibold">Đang bật camera sau...</span>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-brand-ink-deep/95 p-5 text-center gap-3 z-20">
                  <AlertCircle className="size-8 text-accent" aria-hidden="true" />
                  <p className="text-xs text-white/85 leading-relaxed">{cameraError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void startCamera(selectedDeviceId)}
                    className="bg-white text-ink border-white"
                  >
                    Thử bật lại camera
                  </Button>
                </div>
              )}

              {!cameraLoading && !cameraError && (
                <>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative h-36 w-[78%] rounded-xl border-2 border-dashed border-accent/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]">
                      <span className="absolute -top-1 -left-1 size-4 border-t-3 border-l-3 border-accent rounded-tl" />
                      <span className="absolute -top-1 -right-1 size-4 border-t-3 border-r-3 border-accent rounded-tr" />
                      <span className="absolute -bottom-1 -left-1 size-4 border-b-3 border-l-3 border-accent rounded-bl" />
                      <span className="absolute -bottom-1 -right-1 size-4 border-b-3 border-r-3 border-accent rounded-br" />
                      <div className="absolute inset-y-1/2 left-1 right-1 h-0.5 bg-gradient-to-r from-transparent via-accent to-transparent" />
                    </div>
                  </div>

                  {/* Camera Controls Overlay */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                    {zoomCaps.supported && (
                      <button
                        type="button"
                        onClick={() => void handleToggleZoom()}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-sm transition-colors cursor-pointer ${
                          zoomLevel > 1.1
                            ? 'bg-accent text-ink'
                            : 'bg-black/55 text-white border border-white/20'
                        }`}
                        aria-label="Đổi mức phóng to 1x / 1.5x / 2x"
                      >
                        <ZoomIn className="size-3.5" aria-hidden="true" />
                        <span>{zoomLevel >= 1.9 ? '2x' : zoomLevel >= 1.4 ? '1.5x' : '1x'}</span>
                      </button>
                    )}

                    {torchAvailable && (
                      <button
                        type="button"
                        onClick={() => void handleToggleTorch()}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-sm transition-colors cursor-pointer ${
                          torchEnabled
                            ? 'bg-accent text-ink'
                            : 'bg-black/55 text-white border border-white/20'
                        }`}
                        aria-label="Bật hoặc tắt đèn flash"
                      >
                        <Flashlight className="size-3.5" aria-hidden="true" />
                        <span>{torchEnabled ? 'Tắt đèn' : 'Đèn'}</span>
                      </button>
                    )}

                    {devices.length > 1 && (
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        className="inline-flex items-center gap-1 rounded-full bg-black/55 text-white border border-white/20 px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-sm cursor-pointer"
                        aria-label="Đổi camera"
                      >
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                        <span>Đổi cam</span>
                      </button>
                    )}
                  </div>

                  <div className="pointer-events-none absolute bottom-2.5 inset-x-0 flex justify-center px-3">
                    <span className="rounded-full bg-black/65 px-3 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-xs text-center truncate max-w-full">
                      {latchedCode
                        ? `Đang khóa ${latchedCode} • Chĩa sang mã khác`
                        : 'Đưa mã vào khung (mỗi lần soi chỉ nhận 1 lần)'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Instant Scan Feedback Banner */}
            {flashBanner && (
              <div
                key={flashBanner.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-emerald-200"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="size-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-bold truncate">
                    Đã gửi mã: <span className="font-mono text-white">{flashBanner.code}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void sendBarcode(flashBanner.code, true)}
                  className="shrink-0 text-[11px] font-bold text-emerald-200 underline cursor-pointer"
                >
                  Gửi lại
                </button>
              </div>
            )}

            {/* Manual Fallback Input */}
            <form onSubmit={handleManualSubmit} className="space-y-1.5">
              <label className="flex items-center gap-1 text-[11px] font-bold uppercase text-white/70">
                <Keyboard className="size-3" aria-hidden="true" />
                <span>Hoặc nhập mã thủ công:</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Nhập mã barcode..."
                  className="flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white placeholder:text-white/45 focus:border-accent focus:outline-none"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!manualInput.trim()}
                  className="bg-accent text-ink border-accent font-bold enabled:hover:bg-accent/90"
                >
                  Gửi lên PC
                </Button>
              </div>
            </form>

            {/* Recent Scan History */}
            <div className="flex-1 rounded-2xl border border-white/10 bg-white/5 p-3 flex flex-col min-h-32">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-white/65 pb-2 border-b border-white/10">
                <span className="flex items-center gap-1.5">
                  <Smartphone className="size-3.5" aria-hidden="true" />
                  Lịch sử quét gần đây
                </span>
                <span>{history.length} mã</span>
              </div>

              {history.length === 0 ? (
                <div className="my-auto py-4 text-center text-xs text-white/50">
                  Chưa quét mã nào. Hướng camera vào tem sản phẩm để bắt đầu.
                </div>
              ) : (
                <ul className="mt-2 space-y-1.5 overflow-y-auto max-h-48">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-mono font-semibold text-white truncate">
                        {item.barcode}
                      </span>
                      <span className="shrink-0 text-[11px] text-white/65">
                        {item.status === 'sending'
                          ? 'Đang gửi...'
                          : item.status === 'error'
                            ? 'Lỗi'
                            : `${item.sentAt} ✓`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default RemoteScannerPage;
