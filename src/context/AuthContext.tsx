import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { User, RoleCode, LoginResponse } from '@/types';
import { getMe, logout as apiLogout, login as apiLogin, type LoginRequest } from '@/api/auth';
import { notificationApi } from '@/api/notificationApi';
import { hasShopAccess } from '@/auth/permissions';
import { clearFirebaseRegistration } from '@/config/firebase';
import { setUnauthorizedHandler, clearCsrfToken } from '@/api/client';

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous';

export interface AuthContextType {
  status: AuthStatus;
  user: User | null;
  expiresAt: string | null;
  isAuthenticated: boolean;
  isChecking: boolean;
  canUseShop: boolean;
  bootstrapError: boolean;
  setAuthenticatedUser: (user: User, expiresAt: string) => void;
  login: (credentials: LoginRequest) => Promise<LoginResponse>;
  logout: (onBeforeClear?: () => void) => Promise<void>;
  retryBootstrap: () => Promise<void>;
  revalidateSession: () => Promise<void>;
  hasRole: (role: RoleCode) => boolean;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_SYNC_CHANNEL = 'ocs_auth_sync';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [bootstrapError, setBootstrapError] = useState(false);
  const inFlightCheckRef = useRef<Promise<void> | null>(null);
  const lastCheckedAtRef = useRef(0);

  // Broadcast helper
  const postSyncMessage = useCallback((action: 'LOGIN' | 'LOGOUT') => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
        channel.postMessage(action);
        channel.close();
      }
    } catch {
      // Ignore broadcast errors
    }
  }, []);

  // Check current session against /me
  const checkAuth = useCallback(async (foreground = false) => {
    if (inFlightCheckRef.current) {
      return inFlightCheckRef.current;
    }
    if (foreground) {
      setStatus('checking');
      setBootstrapError(false);
    }
    const task = (async () => {
      try {
        const data = await getMe();
        lastCheckedAtRef.current = Date.now();
        setUser(data.user);
        setExpiresAt(data.expiresAt);
        setStatus('authenticated');
      } catch (err: unknown) {
        const error = err as { response?: { status?: number } };
        if (error.response?.status === 401) {
          lastCheckedAtRef.current = Date.now();
          setUser(null);
          setExpiresAt(null);
          setStatus('anonymous');
        } else {
          // Network error / timeout / 5xx: do NOT assume cookie was revoked
          if (foreground) {
            setBootstrapError(true);
            setStatus('anonymous');
          }
        }
      } finally {
        inFlightCheckRef.current = null;
      }
    })();
    inFlightCheckRef.current = task;
    return task;
  }, []);

  // Initial bootstrap on mount
  useEffect(() => {
    void checkAuth(true);
  }, [checkAuth]);

  // Hook into apiClient 401 interceptor
  useEffect(() => {
    setUnauthorizedHandler(() => {
      localStorage.removeItem('ocs_active_fcm_token');
      void clearFirebaseRegistration();
      setUser(null);
      setExpiresAt(null);
      setStatus('anonymous');
      clearCsrfToken();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  // Multi-tab synchronization
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      channel.onmessage = (event: MessageEvent<string>) => {
        if (event.data === 'LOGOUT') {
          localStorage.removeItem('ocs_active_fcm_token');
          void clearFirebaseRegistration();
          setUser(null);
          setExpiresAt(null);
          setStatus('anonymous');
          clearCsrfToken();
        } else if (event.data === 'LOGIN') {
          void checkAuth(true);
        }
      };
    } catch {
      // BroadcastChannel not available
    }

    return () => {
      channel?.close();
    };
  }, [checkAuth]);

  // Tab visibility and focus: check if session has expired or needs revalidation
  useEffect(() => {
    const handleRevalidation = () => {
      if (document.visibilityState === 'visible' && status === 'authenticated') {
        if (expiresAt) {
          const expiryTime = new Date(expiresAt).getTime();
          const now = Date.now();
          if (now >= expiryTime) {
            void checkAuth();
            return;
          }
        }
        if (Date.now() - lastCheckedAtRef.current < 25_000) {
          return;
        }
        // Periodic background revalidation
        void checkAuth();
      }
    };

    document.addEventListener('visibilitychange', handleRevalidation);
    window.addEventListener('focus', handleRevalidation);

    return () => {
      document.removeEventListener('visibilitychange', handleRevalidation);
      window.removeEventListener('focus', handleRevalidation);
    };
  }, [status, expiresAt, checkAuth]);

  useEffect(() => {
    if (status !== 'authenticated' || !expiresAt) return;
    const delay = Math.max(0, new Date(expiresAt).getTime() - Date.now());
    const timer = window.setTimeout(() => void checkAuth(), Math.min(delay, 2147483647));
    return () => window.clearTimeout(timer);
  }, [status, expiresAt, checkAuth]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkAuth();
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [status, checkAuth]);

  // Set user after successful login
  const setAuthenticatedUser = useCallback((newUser: User, newExpiresAt: string) => {
    lastCheckedAtRef.current = Date.now();
    setUser(newUser);
    setExpiresAt(newExpiresAt);
    setStatus('authenticated');
    setBootstrapError(false);
    postSyncMessage('LOGIN');
  }, [postSyncMessage]);

  // Login action
  const login = useCallback(async (credentials: LoginRequest): Promise<LoginResponse> => {
    const response = await apiLogin(credentials);
    setAuthenticatedUser(response.user, response.expiresAt);
    return response;
  }, [setAuthenticatedUser]);

  // Logout action
  const logout = useCallback(async (onBeforeClear?: () => void): Promise<void> => {
    const activeFcmToken = localStorage.getItem('ocs_active_fcm_token');

    if (activeFcmToken) {
      await Promise.race([
        notificationApi.unregisterFcmToken(activeFcmToken).catch(() => {}),
        new Promise<void>(resolve => window.setTimeout(resolve, 1500)),
      ]);
    }

    try {
      await apiLogout();
    } catch (error) {
      // Password changes and deactivation already revoke the current session.
      if ((error as { response?: { status?: number } }).response?.status !== 401) throw error;
    }

    localStorage.removeItem('ocs_active_fcm_token');
    await Promise.race([
      clearFirebaseRegistration().catch(() => {}),
      new Promise<void>(resolve => window.setTimeout(resolve, 1500)),
    ]);

    // Navigate away in the same batch before clearing auth state so ProtectedRoute
    // does not hijack an intentional logout into /login?from=<previous-route>.
    onBeforeClear?.();
    setUser(null);
    setExpiresAt(null);
    setStatus('anonymous');
    clearCsrfToken();
    postSyncMessage('LOGOUT');
  }, [postSyncMessage]);

  // Retry bootstrap action
  const retryBootstrap = useCallback(async () => {
    await checkAuth(true);
  }, [checkAuth]);

  const revalidateSession = useCallback(async () => {
    await checkAuth();
  }, [checkAuth]);

  // Role check helper
  const hasRole = useCallback((role: RoleCode): boolean => {
    return user?.roles?.includes(role) ?? false;
  }, [user]);

  const hasPermission = useCallback((permission: string): boolean => {
    return user?.permissions?.includes(permission) ?? false;
  }, [user]);

  const canUseShop = hasShopAccess(user?.permissions ?? []);

  const isAuthenticated = status === 'authenticated' && !!user;
  const isChecking = status === 'checking';

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        expiresAt,
        isAuthenticated,
        isChecking,
        canUseShop,
        bootstrapError,
        setAuthenticatedUser,
        login,
        logout,
        retryBootstrap,
        revalidateSession,
        hasRole,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
