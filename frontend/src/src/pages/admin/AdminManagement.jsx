import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/common/DataTable';
import { Loader } from '../../components/common/Loader';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { ModalDialog } from '../../components/common/ModalDialog';
import { StatusBadge } from '../../components/common/StatusBadge';
import { StatusBanner } from '../../components/common/StatusBanner';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../hooks/usePermissions';
import {
  USER_ROLES,
  USER_STATUSES,
  addUser,
  getUsers,
  toggleUserStatus,
  updateUserRole,
} from '../../services/userService';

export function AdminManagement() {
  const { session, activeRole } = useAuth();
  const { canEditUserRole } = usePermissions(activeRole);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Analyst',
    department: 'Threat Operations',
  });
  const [addError, setAddError] = useState('');
  const [addSubmitting, setAddSubmitting] = useState(false);

  const [editUserTarget, setEditUserTarget] = useState(null);
  const [editRoleValue, setEditRoleValue] = useState('Analyst');
  const [roleError, setRoleError] = useState('');
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [statusSubmittingId, setStatusSubmittingId] = useState(null);
  const [actionNotice, setActionNotice] = useState('');

  const fetchUsers = useCallback(async () => {
    setLoadError('');
    try {
      const list = await getUsers();
      setUsers(list);
      setSelectedUserId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load operator accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'User Management — AURORA Threat Database';
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const localQuery = filterQuery.trim().toLowerCase();
    const navbarQuery = globalSearch.trim().toLowerCase();
    const matchesQuery = (u, q) =>
      u.id.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      (u.email ?? '').toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q);

    return users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (localQuery && !matchesQuery(u, localQuery)) return false;
      if (navbarQuery && !matchesQuery(u, navbarQuery)) return false;
      return true;
    });
  }, [users, filterQuery, globalSearch, roleFilter, statusFilter]);

  const selectedUser =
    users.find((u) => u.id === selectedUserId) ?? filteredUsers[0] ?? users[0] ?? null;

  const canModifyStatus = (target) =>
    Boolean(target) && target.role !== 'Admin' && target.id !== session?.userId;

  const handleOpenAddModal = () => {
    setAddForm({
      name: '',
      email: '',
      password: '',
      role: 'Analyst',
      department: 'Threat Operations',
    });
    setAddError('');
    setAddModalOpen(true);
  };

  const handleAddSubmit = async (event) => {
    event.preventDefault();
    if (!addForm.name.trim()) {
      setAddError('Username is required.');
      return;
    }
    if (!addForm.email.trim() || !addForm.email.includes('@')) {
      setAddError('A valid email address is required.');
      return;
    }
    if (addForm.password.length < 8) {
      setAddError('Initial password must be at least 8 characters.');
      return;
    }

    setAddSubmitting(true);
    setAddError('');
    try {
      const { newUser, users: updated } = await addUser(addForm);
      setUsers(updated);
      setSelectedUserId(newUser?.id ?? updated[0]?.id ?? null);
      setRoleFilter('All');
      setStatusFilter('All');
      setFilterQuery('');
      setAddModalOpen(false);
      setActionNotice(
        `Provisioned account ${newUser?.id ?? ''} (${newUser?.name ?? addForm.name}).`
      );
    } catch (err) {
      setAddError(err?.message || 'Unable to provision new account.');
    } finally {
      setAddSubmitting(false);
    }
  };

  const handleOpenEditRole = (user) => {
    if (!canEditUserRole(user) || user.id === session?.userId) {
      setRoleError('Admin roles and your own role are protected and cannot be modified.');
      return;
    }
    setRoleError('');
    setEditUserTarget(user);
    setEditRoleValue(user.role);
  };

  const handleSaveRole = async (event) => {
    event.preventDefault();
    if (!editUserTarget) return;
    setRoleSubmitting(true);
    setRoleError('');
    try {
      const updated = await updateUserRole(editUserTarget.id, editRoleValue);
      setUsers(updated);
      setActionNotice(`Updated role for ${editUserTarget.name} to ${editRoleValue}.`);
      setEditUserTarget(null);
    } catch (err) {
      setRoleError(err?.message || 'Unable to update role.');
    } finally {
      setRoleSubmitting(false);
    }
  };

  const handleToggleStatus = async (userId) => {
    setRoleError('');
    setStatusSubmittingId(userId);
    try {
      const updated = await toggleUserStatus(userId);
      setUsers(updated);
      setSelectedUserId(userId);
      const updatedTarget = updated.find((u) => u.id === userId);
      if (updatedTarget) {
        setActionNotice(`${updatedTarget.name} (${updatedTarget.id}) is now ${updatedTarget.status}.`);
      }
    } catch (err) {
      setRoleError(err?.message || 'Unable to update account status.');
    } finally {
      setStatusSubmittingId(null);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'User ID',
      render: (row) => (
        <span
          className={`font-mono text-mono-sm tabular-nums whitespace-nowrap ${
            row.status === 'Deactivated' ? 'text-outline' : 'text-primary'
          }`}
        >
          {row.id}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Username',
      render: (row) => (
        <span
          className={`font-body text-body-md font-medium ${
            row.status === 'Deactivated' ? 'text-on-surface-variant' : 'text-on-surface'
          }`}
        >
          {row.name}
        </span>
      ),
    },
    {
      key: 'role',
      label: 'Assigned Role',
      render: (row) => <StatusBadge kind="role" value={row.role} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          kind="status"
          value={row.status}
          tone={row.status === 'Active' ? 'success' : 'error'}
        />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => {
        const isBusy = statusSubmittingId === row.id;
        return (
          <div
            className="inline-flex items-center justify-end gap-gutter-md whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
          >
            {row.status === 'Active' ? (
              <>
                {canEditUserRole(row) && row.id !== session?.userId ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleOpenEditRole(row)}
                    className="font-label text-label-md text-primary hover:underline disabled:opacity-50"
                  >
                    Edit
                  </button>
                ) : (
                  <span
                    title="Admin roles cannot be modified"
                    className="font-mono text-mono-sm text-outline cursor-not-allowed"
                  >
                    Locked
                  </span>
                )}
                {canModifyStatus(row) ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleStatus(row.id)}
                    className="font-label text-label-md text-error hover:underline disabled:opacity-50"
                  >
                    {isBusy ? 'Updating...' : 'Deactivate'}
                  </button>
                ) : null}
              </>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleToggleStatus(row.id)}
                className="font-label text-label-md text-primary hover:underline disabled:opacity-50"
              >
                {isBusy ? 'Updating...' : 'Restore'}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DashboardShell
      pageTitle="User Management"
      activeRole={activeRole}
      searchQuery={globalSearch}
      onSearchChange={setGlobalSearch}
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">User Management</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Admin-only access control for provisioning accounts, assigning roles, and managing
            active sessions.
          </p>
        </div>

        <Button type="button" variant="primary" icon="person_add" onClick={handleOpenAddModal}>
          Add User
        </Button>
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}
      {loadError && <StatusBanner tone="error" message={loadError} />}
      {roleError && <StatusBanner tone="warning" message={roleError} />}

      {/* Filter Bar */}
      <section
        aria-label="User filters"
        className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg"
      >
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-gutter-md">
          <div className="relative flex-1 flex items-center">
            <MaterialIcon
              name="search"
              className="text-outline text-[18px] absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search by User ID or username..."
              aria-label="Search by User ID or username"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md lg:w-auto">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Roles</option>
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Statuses</option>
              {USER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <Loader label="Loading Operator Directory..." />
      ) : (
        /* Main 2-Column Split: Users Table (8 cols) + Selected User Inspector Card (4 cols) */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <div className="lg:col-span-8">
            <DataTable
              columns={columns}
              rows={filteredUsers}
              emptyMessage="No users match the active filters."
              onRowClick={(row) => setSelectedUserId(row.id)}
            />
          </div>

          {selectedUser && (
            <aside
              aria-label="Selected user details"
              className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg"
            >
              <div className="flex items-center gap-gutter-md">
                <div className="w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline text-title-lg shrink-0">
                  {selectedUser.initials}
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="font-title text-title-lg text-on-surface truncate">
                    {selectedUser.name}
                  </h2>
                  <span className="font-mono text-mono-sm text-primary">
                    {selectedUser.id} · {selectedUser.role}
                  </span>
                </div>
              </div>

              <div className="pt-gutter-lg border-t border-outline-variant flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-outline">Account Status</span>
                  <span
                    className={`font-label text-label-md ${
                      selectedUser.status === 'Active' ? 'text-success' : 'text-error'
                    }`}
                  >
                    {selectedUser.statusDetail}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-outline">Department</span>
                  <span className="font-body text-body-md text-on-surface">
                    {selectedUser.department}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-outline">Last Login</span>
                  <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                    {selectedUser.lastLogin}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!canEditUserRole(selectedUser) || selectedUser.id === session?.userId}
                  title={
                    canEditUserRole(selectedUser) && selectedUser.id !== session?.userId
                      ? 'Edit user role'
                      : 'Admin roles cannot be modified'
                  }
                  onClick={() => handleOpenEditRole(selectedUser)}
                >
                  {canEditUserRole(selectedUser) && selectedUser.id !== session?.userId
                    ? 'Edit Role'
                    : 'Role Locked'}
                </Button>

                {selectedUser.status === 'Active' ? (
                  <Button
                    type="button"
                    variant="danger"
                    disabled={!canModifyStatus(selectedUser) || statusSubmittingId === selectedUser.id}
                    onClick={() => handleToggleStatus(selectedUser.id)}
                  >
                    {statusSubmittingId === selectedUser.id ? 'Updating...' : 'Deactivate'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={statusSubmittingId === selectedUser.id}
                    onClick={() => handleToggleStatus(selectedUser.id)}
                  >
                    {statusSubmittingId === selectedUser.id ? 'Updating...' : 'Restore'}
                  </Button>
                )}
              </div>
            </aside>
          )}
        </section>
      )}

      {/* Add User Modal */}
      <ModalDialog
        open={addModalOpen}
        titleId="add-user-modal-title"
        title="Provision New User"
        subtitle="Create an authenticated AURORA operator account and assign role privileges."
        onClose={() => !addSubmitting && setAddModalOpen(false)}
      >
        <form onSubmit={handleAddSubmit} className="flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Full Name</span>
            <input
              type="text"
              required
              autoFocus
              value={addForm.name}
              onChange={(e) => setAddForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Aria Lindqvist"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Operational Email
              </span>
              <input
                type="email"
                required
                value={addForm.email}
                onChange={(e) => setAddForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="operator@aurora-intel.org"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Initial Password
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={addForm.password}
                onChange={(e) => setAddForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Min. 8 characters"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Assigned Role
              </span>
              <select
                value={addForm.role}
                onChange={(e) => setAddForm((prev) => ({ ...prev, role: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Department</span>
              <input
                type="text"
                value={addForm.department}
                onChange={(e) => setAddForm((prev) => ({ ...prev, department: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          {addError && <StatusBanner tone="error" message={addError} />}

          <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
            <Button
              type="button"
              variant="secondary"
              disabled={addSubmitting}
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon="person_add" disabled={addSubmitting}>
              {addSubmitting ? 'Provisioning...' : 'Provision Account'}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Role Modal */}
      {editUserTarget && (
        <ModalDialog
          open={Boolean(editUserTarget)}
          titleId="edit-role-modal-title"
          title={`Edit Role · ${editUserTarget.name}`}
          subtitle={`Modify access privileges for ${editUserTarget.id}.`}
          onClose={() => !roleSubmitting && setEditUserTarget(null)}
        >
          <form onSubmit={handleSaveRole} className="flex flex-col gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Assigned Role
              </span>
              <select
                autoFocus
                value={editRoleValue}
                onChange={(e) => setEditRoleValue(e.target.value)}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <Button
                type="button"
                variant="secondary"
                disabled={roleSubmitting}
                onClick={() => setEditUserTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon="save" disabled={roleSubmitting}>
                {roleSubmitting ? 'Saving...' : 'Save Role'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      )}
    </DashboardShell>
  );
}
