import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import {
  createMultiFormatReader,
  decodeCanvasWithZxing,
  getCameraZoomCapabilities,
  isTorchSupported,
  pickPreferredBackCameraId,
  type CameraZoomCapabilities,
} from './barcodeReader';

let wasmPrepared = false;

function ensureZxingWasmPrepared() {
  if (wasmPrepared) return;
  wasmPrepared = true;
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => {
        if (path.endsWith('.wasm')) {
          return readerWasmUrl;
        }
        return prefix + path;
      },
    },
  });
}

const NATIVE_BARCODE_FORMATS = [
  'code_128',
  'qr_code',
  'ean_13',
  'ean_8',
  'code_39',
  'itf',
  'upc_a',
] as const;

const WASM_READER_OPTIONS: ReaderOptions = {
  formats: ['Code128', 'QRCode', 'EAN-13', 'EAN-8', 'Code39', 'ITF', 'UPC-A'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  minLineCount: 1,
  maxNumberOfSymbols: 1,
};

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
  onFrameEmpty?: () => void;
  shouldDecode?: () => boolean;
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

export async function startLiveBarcodeScanner({
  videoEl,
  deviceId,
  onDecode,
  onFrameEmpty,
  shouldDecode,
}: StartLiveBarcodeScannerOptions): Promise<LiveScannerHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('NotFoundError: Thiết bị không hỗ trợ truy cập camera.');
  }

  ensureZxingWasmPrepared();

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
  const jsFallbackReader = createMultiFormatReader();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) ?? canvas.getContext('2d');

  let stopped = false;
  let timerId: number | null = null;
  let wasmUnavailable = false;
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

    if (vw > 0 && vh > 0 && videoEl.readyState >= 2 && ctx && (shouldDecode ? shouldDecode() : true)) {
      // Crop strictly to the orange viewfinder box (accounting for CSS object-cover aspect ratio)
      const rect = videoEl.getBoundingClientRect();
      const elemW = rect.width || 400;
      const elemH = rect.height || 300;
      const coverScale = Math.max(elemW / vw, elemH / vh);
      const visibleVw = elemW / coverScale;
      const visibleVh = elemH / coverScale;
      const sw = Math.max(1, Math.min(vw, Math.floor(visibleVw * 0.8)));
      const sh = Math.max(1, Math.min(vh, Math.floor(visibleVh * 0.5)));
      const sx = Math.max(0, Math.floor((vw - sw) / 2));
      const sy = Math.max(0, Math.floor((vh - sh) / 2));

      const targetW = Math.min(sw, 1280);
      const targetH = Math.max(1, Math.round((sh * targetW) / sw));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        grayscaleBuffer = undefined;
      }

      ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, targetW, targetH);

      let decodedText: string | null = null;

      // 1. Hardware BarcodeDetector when available on the cropped canvas
      if (nativeDetector) {
        try {
          const hits = await nativeDetector.detect(canvas);
          decodedText = hits.find((h) => h.rawValue && h.rawValue.trim())?.rawValue?.trim() ?? null;
        } catch {
          // ignore native detector errors
        }
      }

      // 2. ZXing-C++ WASM (handles skewed, curved, low-contrast, and screen Code 128 vastly better)
      if (!decodedText && !stopped && !wasmUnavailable) {
        try {
          const imageData = ctx.getImageData(0, 0, targetW, targetH);
          const results = await readBarcodes(imageData, WASM_READER_OPTIONS);
          const hit = results.find((r) => r.isValid && r.text && r.text.trim());
          if (hit) {
            decodedText = hit.text.trim();
          }
        } catch {
          wasmUnavailable = true;
        }
      }

      // 3. Pure-JS @zxing/library fallback if WASM fails to initialize
      if (!decodedText && !stopped && wasmUnavailable) {
        const decoded = decodeCanvasWithZxing(jsFallbackReader, canvas, grayscaleBuffer);
        grayscaleBuffer = decoded.buffer;
        if (decoded.text) {
          decodedText = decoded.text.trim();
        }
      }

      if (decodedText && !stopped) {
        onDecode(decodedText);
      } else if (!decodedText && !stopped) {
        onFrameEmpty?.();
      }
    }

    if (!stopped) {
      timerId = window.setTimeout(() => void scanFrame(), 85);
    }
  };

  timerId = window.setTimeout(() => void scanFrame(), 90);

  return {
    stop,
    devices,
    activeDeviceId,
    torchSupported,
    zoom,
  };
}
