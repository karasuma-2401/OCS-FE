import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  EncodeHintType,
  GlobalHistogramBinarizer,
  HTMLCanvasElementLuminanceSource,
  HybridBinarizer,
  MultiFormatReader,
  NotFoundException,
  QRCodeWriter,
} from '@zxing/library';

const SUPPORTED_SCAN_FORMATS = [
  BarcodeFormat.CODE_128,
  BarcodeFormat.QR_CODE,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.UPC_A,
];

const NATIVE_BARCODE_FORMATS = [
  'code_128',
  'qr_code',
  'ean_13',
  'ean_8',
  'code_39',
  'itf',
  'upc_a',
] as const;

interface NativeDetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<NativeDetectedBarcode[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

export interface CameraZoomCapabilities {
  supported: boolean;
  min: number;
  max: number;
  current: number;
}

export interface LiveScannerHandle {
  stop: () => void;
  devices: MediaDeviceInfo[];
  activeDeviceId?: string;
  torchSupported: boolean;
  zoom: CameraZoomCapabilities;
}

export interface StartLiveBarcodeScannerOptions {
  videoEl: HTMLVideoElement;
  deviceId?: string;
  onDecode: (barcode: string) => void;
}

export function createMultiFormatReader(): MultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, SUPPORTED_SCAN_FORMATS);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const reader = new MultiFormatReader();
  reader.setHints(hints);
  return reader;
}

export function pickPreferredBackCameraId(devices: MediaDeviceInfo[]): string | undefined {
  if (devices.length === 0) return undefined;
  const backCam = devices.find((d) => {
    const label = d.label.toLowerCase();
    return (
      label.includes('back') ||
      label.includes('rear') ||
      label.includes('sau') ||
      label.includes('environment')
    );
  });
  return backCam?.deviceId || devices[0]?.deviceId;
}

export function findActiveVideoTrack(videoEl: HTMLVideoElement | null): MediaStreamTrack | null {
  if (!videoEl) return null;
  const stream = videoEl.srcObject;
  if (!(stream instanceof MediaStream)) return null;
  return stream.getVideoTracks()[0] ?? null;
}

export function isTorchSupported(videoEl: HTMLVideoElement | null): boolean {
  const track = findActiveVideoTrack(videoEl);
  if (!track || typeof track.getCapabilities !== 'function') return false;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
    return Boolean(caps.torch);
  } catch {
    return false;
  }
}

export async function setCameraTorch(videoEl: HTMLVideoElement | null, enabled: boolean): Promise<boolean> {
  const track = findActiveVideoTrack(videoEl);
  if (!track || typeof track.applyConstraints !== 'function') return false;
  try {
    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

export function getCameraZoomCapabilities(videoEl: HTMLVideoElement | null): CameraZoomCapabilities {
  const track = findActiveVideoTrack(videoEl);
  if (!track || typeof track.getCapabilities !== 'function') {
    return { supported: false, min: 1, max: 1, current: 1 };
  }
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & {
      zoom?: { min?: number; max?: number };
    };
    const settings =
      typeof track.getSettings === 'function'
        ? (track.getSettings() as MediaTrackSettings & { zoom?: number })
        : undefined;
    const min = caps.zoom?.min ?? 1;
    const max = caps.zoom?.max ?? 1;
    const current = settings?.zoom ?? 1;
    return {
      supported: Boolean(caps.zoom && max > min && max >= 1.5),
      min,
      max,
      current,
    };
  } catch {
    return { supported: false, min: 1, max: 1, current: 1 };
  }
}

export async function setCameraZoom(videoEl: HTMLVideoElement | null, zoomValue: number): Promise<boolean> {
  const track = findActiveVideoTrack(videoEl);
  if (!track || typeof track.applyConstraints !== 'function') return false;
  try {
    await track.applyConstraints({
      advanced: [{ zoom: zoomValue } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

async function createNativeBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (typeof window === 'undefined') return null;
  const DetectorCtor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor })
    .BarcodeDetector;
  if (!DetectorCtor) return null;

  try {
    if (typeof DetectorCtor.getSupportedFormats === 'function') {
      const supported = await DetectorCtor.getSupportedFormats();
      const formats = NATIVE_BARCODE_FORMATS.filter((fmt) => supported.includes(fmt));
      if (formats.length === 0) return null;
      return new DetectorCtor({ formats });
    }
    return new DetectorCtor({ formats: [...NATIVE_BARCODE_FORMATS] });
  } catch {
    return null;
  }
}

function decodeCanvasWithZxing(
  reader: MultiFormatReader,
  canvas: HTMLCanvasElement,
  grayscaleBuffer: Uint8ClampedArray | undefined,
): { text: string | null; buffer: Uint8ClampedArray } {
  const source = new HTMLCanvasElementLuminanceSource(canvas, true, grayscaleBuffer);
  const nextBuffer = source.getMatrix();
  try {
    const result = reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(source)));
    return { text: result.getText(), buffer: nextBuffer };
  } catch (err) {
    if (err instanceof NotFoundException) {
      try {
        const plainSource = new HTMLCanvasElementLuminanceSource(canvas, false, nextBuffer);
        const result = reader.decodeWithState(
          new BinaryBitmap(new GlobalHistogramBinarizer(plainSource)),
        );
        return { text: result.getText(), buffer: nextBuffer };
      } catch {
        // ignore
      }
    }
    return { text: null, buffer: nextBuffer };
  } finally {
    reader.reset();
  }
}

export async function startLiveBarcodeScanner({
  videoEl,
  deviceId,
  onDecode,
}: StartLiveBarcodeScannerOptions): Promise<LiveScannerHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('NotFoundError: Thiết bị không hỗ trợ truy cập camera.');
  }

  const videoConstraints: MediaTrackConstraints = deviceId
    ? {
        deviceId: { exact: deviceId },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      }
    : {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      };

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: videoConstraints,
  });

  videoEl.srcObject = stream;
  videoEl.setAttribute('playsinline', 'true');
  videoEl.setAttribute('muted', 'true');
  videoEl.muted = true;
  await videoEl.play();

  const track = stream.getVideoTracks()[0] ?? null;
  if (track && typeof track.applyConstraints === 'function') {
    try {
      const caps = track.getCapabilities?.() as
        | (MediaTrackCapabilities & { focusMode?: string[] })
        | undefined;
      if (caps?.focusMode?.includes('continuous')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
        });
      }
    } catch {
      // ignore unsupported focusMode constraints
    }
  }

  let devices: MediaDeviceInfo[] = [];
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    devices = all.filter((d) => d.kind === 'videoinput');
  } catch {
    // ignore enumeration error
  }

  const activeDeviceId = track?.getSettings?.().deviceId ?? deviceId ?? pickPreferredBackCameraId(devices);
  const torchSupported = isTorchSupported(videoEl);
  const zoom = getCameraZoomCapabilities(videoEl);

  const nativeDetector = await createNativeBarcodeDetector();
  const zxingReader = createMultiFormatReader();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) ?? canvas.getContext('2d');

  let stopped = false;
  let timerId: number | null = null;
  let tickCount = 0;
  let grayscaleBuffer: Uint8ClampedArray | undefined;

  const stop = () => {
    stopped = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    for (const t of stream.getTracks()) {
      t.stop();
    }
    if (videoEl.srcObject === stream) {
      videoEl.srcObject = null;
    }
  };

  const scanFrame = async () => {
    if (stopped) return;

    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;

    if (vw > 0 && vh > 0 && videoEl.readyState >= 2) {
      tickCount += 1;

      // 1. Hardware-accelerated BarcodeDetector when supported (Chrome Android / Edge)
      if (nativeDetector) {
        try {
          const hits = await nativeDetector.detect(videoEl);
          const raw = hits.find((h) => h.rawValue && h.rawValue.trim())?.rawValue?.trim();
          if (raw && !stopped) {
            onDecode(raw);
          }
        } catch {
          // Fall through to ZXing fallback on frame error
        }
      }

      // 2. ZXing center-ROI fallback (essential for iOS Safari & desktop browsers, plus extra Code 128 reliability)
      if (!stopped && ctx && (!nativeDetector || tickCount % 4 === 0)) {
        const useFullFrame = tickCount % 3 === 0;
        const sx = useFullFrame ? 0 : Math.floor(vw * 0.1);
        const sy = useFullFrame ? 0 : Math.floor(vh * 0.25);
        const sw = useFullFrame ? vw : Math.floor(vw * 0.8);
        const sh = useFullFrame ? vh : Math.floor(vh * 0.5);

        // Cap canvas width for fast decoding while keeping crisp 1D bar edges
        const targetW = Math.min(sw, 1280);
        const targetH = Math.max(1, Math.round((sh * targetW) / sw));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          grayscaleBuffer = undefined;
        }

        ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, targetW, targetH);
        const decoded = decodeCanvasWithZxing(zxingReader, canvas, grayscaleBuffer);
        grayscaleBuffer = decoded.buffer;
        if (decoded.text && !stopped) {
          onDecode(decoded.text.trim());
        }
      }
    }

    if (!stopped) {
      timerId = window.setTimeout(() => void scanFrame(), nativeDetector ? 90 : 120);
    }
  };

  timerId = window.setTimeout(() => void scanFrame(), 120);

  return {
    stop,
    devices,
    activeDeviceId,
    torchSupported,
    zoom,
  };
}

export function formatCameraErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return 'Trình duyệt yêu cầu kết nối HTTPS để mở camera. Vui lòng mở website bằng đường dẫn HTTPS.';
  }
  if (msg.includes('Permission') || msg.includes('NotAllowedError')) {
    return 'Quyền truy cập camera bị từ chối. Vui lòng cho phép quyền Camera trên trình duyệt để sử dụng.';
  }
  if (msg.includes('NotFoundError') || msg.includes('DevicesNotFoundError')) {
    return 'Không tìm thấy camera hoặc webcam nào trên thiết bị này.';
  }
  if (msg.includes('NotReadableError') || msg.includes('TrackStartError')) {
    return 'Camera đang được ứng dụng khác sử dụng. Vui lòng đóng ứng dụng kia và thử lại.';
  }
  return 'Không thể khởi động camera: ' + msg;
}

export function renderQrCodeSvgMarkup(contents: string): string {
  const writer = new QRCodeWriter();
  const hints = new Map<EncodeHintType, unknown>();
  hints.set(EncodeHintType.MARGIN, 1);
  const matrix = writer.encode(contents, BarcodeFormat.QR_CODE, 0, 0, hints);
  const width = matrix.getWidth();
  const height = matrix.getHeight();
  const segments: string[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (matrix.get(x, y)) {
        segments.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" class="h-full w-full" role="img" aria-label="QR Code"><rect width="${width}" height="${height}" fill="#ffffff"/><path d="${segments.join('')}" fill="#111827"/></svg>`;
}
