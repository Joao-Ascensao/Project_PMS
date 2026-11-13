import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, sessionFromTokens, setOnSessionExpired, setSession } from '../api/client';
import { authApi } from '../api/endpoints';
import type { Me } from '../api/types';
import { loadSession } from './sessionStorage';

type Status = 'loading' | 'offline' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: Status;
  user: Me | null;
  offlineMessage: string;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; confirmPassword: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  retry: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<Me | null>(null);
  const [offlineMessage, setOfflineMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  const logout = useCallback(async () => {
    await setSession(null);
    setUser(null);
    setStatus('signedOut');
  }, []);

  // Se o token deixar de ser válido a meio, volta ao login.
  useEffect(() => setOnSessionExpired(() => void logout()), [logout]);

  // Ao abrir a app: recupera a sessão guardada no telemóvel.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSession();
      if (!saved) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      await setSession(saved);
      try {
        const me = await authApi.me();
        if (cancelled) return;
        setUser(me);
        setStatus('signedIn');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 0) {
          setOfflineMessage(error.message);
          setStatus('offline');
        } else {
          await logout();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, logout]);

  const finishSignIn = useCallback(async (tokens: Awaited<ReturnType<typeof authApi.login>>) => {
    await setSession(sessionFromTokens(tokens));
    const me = await authApi.me();
    setUser(me);
    setStatus('signedIn');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      offlineMessage,
      login: async (email, password) => finishSignIn(await authApi.login(email, password)),
      register: async (data) => finishSignIn(await authApi.register(data)),
      logout,
      refreshUser: async () => setUser(await authApi.me()),
      retry: () => {
        setStatus('loading');
        setAttempt((n) => n + 1);
      },
    }),
    [status, user, offlineMessage, finishSignIn, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth tem de ser usado dentro de <AuthProvider>.');
  return context;
}

export function firstName(name: string | undefined) {
  return name?.trim().split(/\s+/)[0] ?? '';
}
