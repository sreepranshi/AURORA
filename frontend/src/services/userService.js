const STORAGE_KEY = 'aurora_users';

export const USER_ROLES = ['Admin', 'Analyst', 'Viewer'];
export const USER_STATUSES = ['Active', 'Deactivated'];

export const INITIAL_USERS = [
  {
    id: 'USR-ADM-014',
    name: 'Elena Rostova',
    initials: 'ER',
    role: 'Admin',
    status: 'Active',
    statusDetail: 'Active · MFA Enforced',
    department: 'Threat Operations',
    lastLogin: '2026-11-30 08:52 UTC',
  },
  {
    id: 'USR-ANL-006',
    name: 'Marcus Vance',
    initials: 'MV',
    role: 'Analyst',
    status: 'Active',
    statusDetail: 'Active · MFA Enforced',
    department: 'Incident Response',
    lastLogin: '2026-11-30 12:18 UTC',
  },
  {
    id: 'USR-VWR-019',
    name: 'Sora Takahashi',
    initials: 'ST',
    role: 'Viewer',
    status: 'Active',
    statusDetail: 'Active · SSO Verified',
    department: 'Executive Advisory',
    lastLogin: '2026-11-30 09:04 UTC',
  },
  {
    id: 'USR-ANL-003',
    name: 'Devon Kestrel',
    initials: 'DK',
    role: 'Analyst',
    status: 'Deactivated',
    statusDetail: 'Deactivated · Access Revoked',
    department: 'Threat Hunting',
    lastLogin: '2026-11-12 16:40 UTC',
  },
];

function computeInitials(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'AU';
}

function saveUsers(users) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage errors
  }
}

export function getUsers() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_USERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_USERS;
  } catch {
    return INITIAL_USERS;
  }
}

export function addUser({ name, role, department }) {
  const existing = getUsers();
  const prefix = role === 'Admin' ? 'ADM' : role === 'Analyst' ? 'ANL' : 'VWR';
  const nextNum =
    existing.reduce((max, u) => {
      const m = /-(\d+)$/.exec(u.id);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 28) + 1;

  const newUser = {
    id: `USR-${prefix}-${String(nextNum).padStart(3, '0')}`,
    name: name.trim(),
    initials: computeInitials(name),
    role,
    status: 'Active',
    statusDetail: 'Active · MFA Enforced',
    department: department?.trim() || 'Threat Operations',
    lastLogin: 'Pending first login',
  };

  const next = [newUser, ...existing];
  saveUsers(next);
  return { newUser, users: next };
}

export function updateUserRole(userId, role) {
  const existing = getUsers();
  const next = existing.map((u) => (u.id === userId ? { ...u, role } : u));
  saveUsers(next);
  return next;
}

export function toggleUserStatus(userId) {
  const existing = getUsers();
  const next = existing.map((u) => {
    if (u.id !== userId) return u;
    const nextStatus = u.status === 'Active' ? 'Deactivated' : 'Active';
    return {
      ...u,
      status: nextStatus,
      statusDetail:
        nextStatus === 'Active' ? 'Active · MFA Enforced' : 'Deactivated · Access Revoked',
    };
  });
  saveUsers(next);
  return next;
}
