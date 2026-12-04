import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearLegacyMockStorage,
  loginWithCredentials,
  logoutSession,
  restoreAuthenticatedSession,
} from '../services/authService';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext(undefined);

const TIMEOUT_MS_MAP = {
  '15 minutes': 15 * 60 * 1000,
  '30 minutes': 30 * 60 * 1000,
  '60 minutes': 60 * 60 * 1000,
  '4 hours': 4 * 60 * 60 * 1000,
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const activeRole = session?.role ?? null;

  const hydrate = useCallback(async () => {
    try {
      const restored = await restoreAuthenticatedSession();
      setSession(restored);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    clearLegacyMockStorage();
    hydrate();

    if (!supabase) return undefined;

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setLoading(false);
      } else if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        hydrate();
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [hydrate]);

  const logout = useCallback(async () => {
    await logoutSession();
    setSession(null);
  }, []);

  // Enforce configured session inactivity timeout
  useEffect(() => {
    if (!session) return undefined;
    const timeoutMs = TIMEOUT_MS_MAP[session.sessionTimeout] ?? TIMEOUT_MS_MAP['30 minutes'];
    let timerId = window.setTimeout(() => {
      logout();
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        logout();
      }, timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [session, logout]);

  const login = async (userId, role, password) => {
    const nextSession = await loginWithCredentials({ userId, password, role });
    setSession(nextSession);
    return nextSession;
  };

  const updateProfileName = (displayName, extra = {}) => {
    setSession((prev) => {
      if (!prev) return prev;
      const trimmed = String(displayName ?? '').trim();
      if (!trimmed) return { ...prev, ...extra };
      const parts = trimmed.split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : trimmed.slice(0, 2).toUpperCase();
      return { ...prev, ...extra, displayName: trimmed, initials };
    });
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        activeRole,
        login,
        logout,
        updateProfileName,
        refreshSession: hydrate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
