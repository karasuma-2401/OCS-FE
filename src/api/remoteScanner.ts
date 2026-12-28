import { apiClient } from './client';

export interface RemoteScannerSessionCreated {
  sessionId: string;
  pairCode: string;
  pairToken: string;
  expiresAt: string;
}

export interface RemoteScannerScanEvent {
  seq: number;
  barcode: string;
  scannedAt: string;
}

export interface RemoteScannerEventsResponse {
  sessionId: string;
  pairCode: string;
  phoneConnected: boolean;
  phoneLabel?: string | null;
  lastPhoneSeenAt?: string | null;
  expiresAt: string;
  latestSeq: number;
  events: RemoteScannerScanEvent[];
}

export interface ConnectRemoteScannerResponse {
  sessionId: string;
  pairCode: string;
  expiresAt: string;
  connected: boolean;
}

export interface PushRemoteScanResponse {
  seq: number;
  barcode: string;
  scannedAt: string;
}

export const remoteScannerApi = {
  createSession: async (): Promise<RemoteScannerSessionCreated> => {
    const response = await apiClient.post<RemoteScannerSessionCreated>('/remote-scanner/sessions');
    return response.data;
  },

  waitForEvents: async (
    sessionId: string,
    afterSeq: number,
    knownConnected: boolean | undefined,
    signal?: AbortSignal,
  ): Promise<RemoteScannerEventsResponse> => {
    const params: Record<string, string | number | boolean> = { afterSeq };
    if (knownConnected !== undefined) {
      params.knownConnected = knownConnected;
    }
    const response = await apiClient.get<RemoteScannerEventsResponse>(
      `/remote-scanner/sessions/${encodeURIComponent(sessionId)}/events`,
      { params, signal, timeout: 15000 },
    );
    return response.data;
  },

  closeSession: async (sessionId: string): Promise<void> => {
    await apiClient.delete(`/remote-scanner/sessions/${encodeURIComponent(sessionId)}`);
  },

  connectPhone: async (
    sessionId: string,
    pairToken: string,
    deviceLabel?: string,
  ): Promise<ConnectRemoteScannerResponse> => {
    const response = await apiClient.post<ConnectRemoteScannerResponse>(
      `/remote-scanner/sessions/${encodeURIComponent(sessionId)}/connect`,
      { pairToken, deviceLabel },
    );
    return response.data;
  },

  pushScan: async (
    sessionId: string,
    pairToken: string,
    barcode: string,
    clientScanId?: string,
  ): Promise<PushRemoteScanResponse> => {
    const response = await apiClient.post<PushRemoteScanResponse>(
      `/remote-scanner/sessions/${encodeURIComponent(sessionId)}/scans`,
      { pairToken, barcode, clientScanId },
    );
    return response.data;
  },

  disconnectPhone: async (sessionId: string, pairToken: string): Promise<void> => {
    await apiClient.post(
      `/remote-scanner/sessions/${encodeURIComponent(sessionId)}/disconnect`,
      { pairToken },
    );
  },
};
