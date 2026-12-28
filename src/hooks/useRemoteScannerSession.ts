import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  remoteScannerApi,
  type RemoteScannerScanEvent,
  type RemoteScannerSessionCreated,
} from '@/api/remoteScanner';
import { parseProblemDetails } from '@/api/auth';

export type RemoteScannerStatus = 'idle' | 'creating' | 'waiting' | 'connected' | 'error';

export interface UseRemoteScannerSessionOptions {
  onScan: (barcode: string, event: RemoteScannerScanEvent) => void;
  /** Optional sessionStorage key so pairing survives tab switches (e.g. POS -> Inventory -> POS). */
  persistKey?: string;
}

interface PersistedRemoteSession {
  session: RemoteScannerSessionCreated;
  afterSeq: number;
  scanCount: number;
}

export function buildRemoteScannerPairUrl(session: RemoteScannerSessionCreated): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const params = new URLSearchParams({
    session: session.sessionId,
    token: session.pairToken,
  });
  return `${origin}/remote-scan?${params.toString()}`;
}

function loadPersistedSession(persistKey?: string): PersistedRemoteSession | null {
  if (!persistKey || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(persistKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedRemoteSession;
    if (!parsed?.session?.sessionId || !parsed?.session?.pairToken) return null;
    if (new Date(parsed.session.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(persistKey);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function savePersistedSession(persistKey: string | undefined, data: PersistedRemoteSession | null) {
  if (!persistKey || typeof window === 'undefined') return;
  try {
    if (!data) {
      window.sessionStorage.removeItem(persistKey);
    } else {
      window.sessionStorage.setItem(persistKey, JSON.stringify(data));
    }
  } catch {
    // ignore storage errors
  }
}

export function useRemoteScannerSession({ onScan, persistKey }: UseRemoteScannerSessionOptions) {
  const initialPersisted = useMemo(() => loadPersistedSession(persistKey), [persistKey]);

  const [session, setSession] = useState<RemoteScannerSessionCreated | null>(
    () => initialPersisted?.session ?? null,
  );
  const [status, setStatus] = useState<RemoteScannerStatus>(
    () => (initialPersisted ? 'waiting' : 'idle'),
  );
  const [phoneLabel, setPhoneLabel] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scanCount, setScanCount] = useState(() => initialPersisted?.scanCount ?? 0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const sessionIdRef = useRef<string | null>(null);
  sessionIdRef.current = session?.sessionId ?? null;

  const afterSeqRef = useRef<number>(initialPersisted?.afterSeq ?? 0);
  const scanCountRef = useRef<number>(initialPersisted?.scanCount ?? 0);

  const startSession = useCallback(async () => {
    const previousId = sessionIdRef.current;
    if (previousId) {
      void remoteScannerApi.closeSession(previousId).catch(() => {});
    }

    setStatus('creating');
    setErrorMessage(null);
    setPhoneLabel(null);
    setLastScannedCode(null);
    setScanCount(0);
    afterSeqRef.current = 0;
    scanCountRef.current = 0;
    savePersistedSession(persistKey, null);

    try {
      const created = await remoteScannerApi.createSession();
      setSession(created);
      setStatus('waiting');
      savePersistedSession(persistKey, { session: created, afterSeq: 0, scanCount: 0 });
      return created;
    } catch (err) {
      const problem = parseProblemDetails(err);
      setSession(null);
      setStatus('error');
      setErrorMessage(problem.detail || problem.title || 'Không thể khởi tạo phiên kết nối điện thoại.');
      return null;
    }
  }, [persistKey]);

  const stopSession = useCallback(async () => {
    const currentId = sessionIdRef.current;
    setSession(null);
    setStatus('idle');
    setPhoneLabel(null);
    setErrorMessage(null);
    setScanCount(0);
    afterSeqRef.current = 0;
    scanCountRef.current = 0;
    savePersistedSession(persistKey, null);
    if (currentId) {
      await remoteScannerApi.closeSession(currentId).catch(() => {});
    }
  }, [persistKey]);

  // Long-poll events while session is active
  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    let currentAbort: AbortController | null = null;
    let afterSeq = afterSeqRef.current;
    let knownConnected: boolean | undefined = undefined;

    const runLoop = async () => {
      while (!cancelled) {
        currentAbort = new AbortController();
        try {
          const res = await remoteScannerApi.waitForEvents(
            session.sessionId,
            afterSeq,
            knownConnected,
            currentAbort.signal,
          );
          if (cancelled) break;

          knownConnected = res.phoneConnected;
          setStatus(res.phoneConnected ? 'connected' : 'waiting');
          setPhoneLabel(res.phoneLabel ?? null);

          if (res.events.length > 0) {
            for (const ev of res.events) {
              if (ev.seq > afterSeq) {
                afterSeq = ev.seq;
              }
              scanCountRef.current += 1;
              setLastScannedCode(ev.barcode);
              setScanCount(scanCountRef.current);
              afterSeqRef.current = afterSeq;
              savePersistedSession(persistKey, {
                session,
                afterSeq,
                scanCount: scanCountRef.current,
              });
              onScanRef.current(ev.barcode, ev);
            }
          } else if (res.latestSeq > afterSeq) {
            afterSeq = res.latestSeq;
            afterSeqRef.current = afterSeq;
            savePersistedSession(persistKey, {
              session,
              afterSeq,
              scanCount: scanCountRef.current,
            });
          }
        } catch (err) {
          if (cancelled) break;
          const problem = parseProblemDetails(err);
          if (problem.status === 404 || problem.status === 403 || problem.status === 401) {
            setSession(null);
            setStatus('error');
            savePersistedSession(persistKey, null);
            setErrorMessage(problem.detail || problem.title || 'Phiên quét đã hết hạn. Vui lòng tạo mã QR mới.');
            break;
          }
          // Transient timeout/network error: brief backoff then continue
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
    };

    void runLoop();

    return () => {
      cancelled = true;
      currentAbort?.abort();
    };
  }, [session, persistKey]);

  // Only close ephemeral (non-persistent) sessions on unmount
  useEffect(() => {
    if (persistKey) return;
    return () => {
      if (sessionIdRef.current) {
        void remoteScannerApi.closeSession(sessionIdRef.current).catch(() => {});
      }
    };
  }, [persistKey]);

  const pairingUrl = useMemo(
    () => (session ? buildRemoteScannerPairUrl(session) : ''),
    [session],
  );

  return {
    session,
    pairingUrl,
    status,
    phoneLabel,
    lastScannedCode,
    scanCount,
    errorMessage,
    startSession,
    stopSession,
  };
}
