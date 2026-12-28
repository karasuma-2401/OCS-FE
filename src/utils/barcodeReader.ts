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

export interface CameraZoomCapabilities {
  supported: boolean;
  min: number;
  max: number;
  current: number;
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

export function decodeCanvasWithZxing(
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

export interface ScanLatch {
  /** Returns true if the barcode should be emitted now, or false while the same code stays in view. */
  accept: (code: string, now?: number) => boolean;
  /** Notifies the latch that a camera frame had no barcode; clears the latch after `clearAfterMs` of absence. */
  markEmpty: (now?: number) => void;
  /** Clears any latched code immediately (e.g. when switching modes). */
  reset: () => void;
  getLatchedCode: () => string | null;
}

export function createScanLatch(clearAfterMs = 900): ScanLatch {
  let latchedCode: string | null = null;
  let lastSeenAt = 0;

  return {
    accept(rawCode: string, now = Date.now()) {
      const code = rawCode.trim();
      if (!code) return false;
      if (latchedCode === code) {
        lastSeenAt = now;
        return false;
      }
      latchedCode = code;
      lastSeenAt = now;
      return true;
    },
    markEmpty(now = Date.now()) {
      if (latchedCode !== null && now - lastSeenAt >= clearAfterMs) {
        latchedCode = null;
      }
    },
    reset() {
      latchedCode = null;
      lastSeenAt = 0;
    },
    getLatchedCode() {
      return latchedCode;
    },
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
