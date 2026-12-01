import { createContext, useContext, useState } from 'react';
import { ACCESS_ROLES } from '../config/permissions';
import { clearSession, createSession, readStoredSession } from '../services/authService';

const ROLE_RANK = {
  [ACCESS_ROLES.VIEWER]: 1,
  [ACCESS_ROLES.ANALYST]: 2,
  [ACCESS_ROLES.ADMIN]: 3,
};

const AuthContext = createContext(undefined);

function persistSession(nextSession) {
  try {
    sessionStorage.setItem('aurora_auth_session', JSON.stringify(nextSession));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());

  const activeRole = session?.viewRole ?? session?.role ?? ACCESS_ROLES.ADMIN;

  const login = (userId, role) => {
    const nextSession = createSession({ userId, role });
    setSession(nextSession);
    return nextSession;
  };

  const setViewRole = (nextRole) => {
    setSession((prev) => {
      if (!prev) return prev;
      const maxRank = ROLE_RANK[prev.role] ?? 1;
      const targetRank = ROLE_RANK[nextRole] ?? 1;
      if (targetRank > maxRank) return prev;
      const next = { ...prev, viewRole: nextRole };
      persistSession(next);
      return next;
    });
  };

  const updateProfileName = (displayName) => {
    setSession((prev) => {
      if (!prev) return prev;
      const trimmed = displayName.trim();
      if (!trimmed) return prev;
      const parts = trimmed.split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : trimmed.slice(0, 2).toUpperCase();
      const next = { ...prev, displayName: trimmed, initials };
      persistSession(next);
      return next;
    });
  };

  const logout = () => {
    clearSession();
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{ session, activeRole, login, logout, setViewRole, updateProfileName }}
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
