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
}

export function buildRemoteScannerPairUrl(session: RemoteScannerSessionCreated): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const params = new URLSearchParams({
    session: session.sessionId,
    token: session.pairToken,
  });
  return `${origin}/remote-scan?${params.toString()}`;
}

export function useRemoteScannerSession({ onScan }: UseRemoteScannerSessionOptions) {
  const [session, setSession] = useState<RemoteScannerSessionCreated | null>(null);
  const [status, setStatus] = useState<RemoteScannerStatus>('idle');
  const [phoneLabel, setPhoneLabel] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const sessionIdRef = useRef<string | null>(null);
  sessionIdRef.current = session?.sessionId ?? null;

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

    try {
      const created = await remoteScannerApi.createSession();
      setSession(created);
      setStatus('waiting');
      return created;
    } catch (err) {
      const problem = parseProblemDetails(err);
      setSession(null);
      setStatus('error');
      setErrorMessage(problem.detail || problem.title || 'Không thể khởi tạo phiên kết nối điện thoại.');
      return null;
    }
  }, []);

  const stopSession = useCallback(async () => {
    const currentId = sessionIdRef.current;
    setSession(null);
    setStatus('idle');
    setPhoneLabel(null);
    setErrorMessage(null);
    if (currentId) {
      await remoteScannerApi.closeSession(currentId).catch(() => {});
    }
  }, []);

  // Long-poll events while session is active
  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    let currentAbort: AbortController | null = null;
    let afterSeq = 0;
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
              setLastScannedCode(ev.barcode);
              setScanCount((c) => c + 1);
              onScanRef.current(ev.barcode, ev);
            }
          } else if (res.latestSeq > afterSeq) {
            afterSeq = res.latestSeq;
          }
        } catch (err) {
          if (cancelled) break;
          const problem = parseProblemDetails(err);
          if (problem.status === 404 || problem.status === 403 || problem.status === 401) {
            setSession(null);
            setStatus('error');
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
  }, [session]);

  // Close session on unmount
  useEffect(() => {
    return () => {
      if (sessionIdRef.current) {
        void remoteScannerApi.closeSession(sessionIdRef.current).catch(() => {});
      }
    };
  }, []);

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
