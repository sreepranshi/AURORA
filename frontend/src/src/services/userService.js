import { requireSupabase } from './supabaseClient';

export const USER_ROLES = ['Admin', 'Analyst', 'Viewer'];
export const USER_STATUSES = ['Active', 'Deactivated'];

function mapProfileRow(row) {
  return {
    id: row.user_code,
    authId: row.id,
    name: row.name,
    initials: row.initials,
    email: row.email,
    role: row.role,
    status: row.status,
    statusDetail: row.status_detail,
    department: row.department,
    lastLogin: row.last_login_label ?? 'Pending first login',
  };
}

async function invokeManageUsers(payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: payload,
  });

  if (error) {
    let message = error.message || 'User management request failed.';
    if (error.context && typeof error.context.json === 'function') {
      try {
        const parsed = await error.context.json();
        if (parsed?.error) message = parsed.error;
      } catch {
        // Keep fallback message
      }
    }
    throw new Error(message);
  }

  if (data && data.ok === false) {
    throw new Error(data.error || 'User management operation rejected.');
  }

  return data;
}

export async function getUsers() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, user_code, name, initials, email, role, status, status_detail, department, last_login_label, created_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load system users.');
  }

  return (data ?? []).map(mapProfileRow);
}

export async function addUser({ name, email, password, role, department }) {
  const result = await invokeManageUsers({
    action: 'create',
    name,
    email,
    password,
    role,
    department,
  });
  const users = await getUsers();
  return {
    newUser: result?.user ? mapProfileRow(result.user) : users[0],
    users,
  };
}

export async function updateUserRole(userId, role) {
  await invokeManageUsers({
    action: 'update_role',
    targetUserId: userId,
    role,
  });
  return getUsers();
}

export async function toggleUserStatus(userId) {
  await invokeManageUsers({
    action: 'toggle_status',
    targetUserId: userId,
  });
  return getUsers();
}
