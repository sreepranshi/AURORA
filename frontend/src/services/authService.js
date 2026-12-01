import { ACCESS_ROLES } from '../config/permissions';

const STORAGE_KEY = 'aurora_auth_session';

const DEFAULT_PROFILE_BY_ROLE = {
  [ACCESS_ROLES.ADMIN]: {
    displayName: 'Elena Rostova',
    initials: 'ER',
    defaultUserId: 'USR-ADM-014',
  },
  [ACCESS_ROLES.ANALYST]: {
    displayName: 'Marcus Vance',
    initials: 'MV',
    defaultUserId: 'USR-ANL-042',
  },
  [ACCESS_ROLES.VIEWER]: {
    displayName: 'Sora Takahashi',
    initials: 'ST',
    defaultUserId: 'USR-VWR-109',
  },
};

export function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function createSession({ userId, role }) {
  const profile = DEFAULT_PROFILE_BY_ROLE[role] ?? DEFAULT_PROFILE_BY_ROLE[ACCESS_ROLES.ADMIN];
  const session = {
    userId: userId.trim() || profile.defaultUserId,
    role,
    viewRole: role,
    displayName: profile.displayName,
    initials: profile.initials,
    authenticatedAt: new Date().toISOString(),
  };

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage failures in restricted contexts
  }

  return session;
}

export function clearSession() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}
