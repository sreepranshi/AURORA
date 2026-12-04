import { useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Loader } from '../../components/common/Loader';
import { StatusBanner } from '../../components/common/StatusBanner';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import {
  SESSION_TIMEOUT_OPTIONS,
  TIMESTAMP_STANDARDS,
  getSettings,
  saveSettings,
} from '../../services/settingsService';

export function Settings() {
  const { session, activeRole, updateProfileName } = useAuth();

  const [formState, setFormState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  useEffect(() => {
    document.title = 'Settings — AURORA Threat Database';
    if (!session) return undefined;

    let active = true;
    setLoading(true);
    setErrorNotice('');

    getSettings(session)
      .then((data) => {
        if (active) setFormState(data);
      })
      .catch((err) => {
        if (active) setErrorNotice(err?.message || 'Unable to load workspace settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session?.authUserId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formState || !session) return;

    setSaving(true);
    setSavedNotice('');
    setErrorNotice('');
    try {
      await saveSettings(session, formState);
      updateProfileName(formState.displayName, {
        email: formState.email,
        sessionTimeout: formState.sessionTimeout,
        timestampStandard: formState.timestampStandard,
        criticalAlerts: formState.criticalAlerts,
        hardwareMfa: formState.hardwareMfa,
      });
      setSavedNotice('Workspace preferences saved to database.');
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to save workspace preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell pageTitle="Settings" activeRole={activeRole}>
      {/* Page Header */}
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">
          Account &amp; Workspace Settings
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Manage your profile identity, authentication security, and operational preferences.
        </p>
      </div>

      {errorNotice && <StatusBanner tone="error" message={errorNotice} />}

      {loading || !formState ? (
        <Loader label="Loading Workspace Settings..." />
      ) : (
        <form onSubmit={handleSubmit} className="max-w-4xl flex flex-col gap-gutter-lg">
          {/* Card 1: Profile Information */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface pb-gutter-md border-b border-outline-variant">
              Profile Information
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Display Name
                </span>
                <input
                  type="text"
                  required
                  value={formState.displayName}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, displayName: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">User ID</span>
                <input
                  type="text"
                  readOnly
                  value={formState.userId}
                  className="w-full rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-md text-outline cursor-not-allowed focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Operational Email
                </span>
                <input
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) => setFormState((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">Access Role</span>
                <input
                  type="text"
                  readOnly
                  value={formState.role}
                  className="w-full rounded-sm bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-primary cursor-not-allowed focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Card 2: Security & Authentication */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface pb-gutter-md border-b border-outline-variant">
              Security &amp; Authentication
            </h2>

            <div className="flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="setting-hardware-mfa"
                    className="font-title text-title-md text-on-surface cursor-pointer"
                  >
                    Hardware MFA (FIDO2 / WebAuthn)
                  </label>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Require physical security key verification on every new session.
                  </span>
                </div>
                <input
                  id="setting-hardware-mfa"
                  type="checkbox"
                  checked={formState.hardwareMfa}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, hardwareMfa: e.target.checked }))
                  }
                  className="w-5 h-5 rounded-sm bg-surface-container-lowest border-outline-variant text-primary focus:ring-primary focus:ring-offset-surface-container cursor-pointer shrink-0"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="setting-session-timeout"
                    className="font-title text-title-md text-on-surface"
                  >
                    Session Timeout
                  </label>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Automatically lock workspace after inactivity.
                  </span>
                </div>
                <select
                  id="setting-session-timeout"
                  value={formState.sessionTimeout}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, sessionTimeout: e.target.value }))
                  }
                  className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {SESSION_TIMEOUT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Card 3: Application Preferences */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface pb-gutter-md border-b border-outline-variant">
              Application Preferences
            </h2>

            <div className="flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="setting-critical-alerts"
                    className="font-title text-title-md text-on-surface cursor-pointer"
                  >
                    Critical Severity Alerts
                  </label>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Show immediate in-app notifications when Critical threats are logged.
                  </span>
                </div>
                <input
                  id="setting-critical-alerts"
                  type="checkbox"
                  checked={formState.criticalAlerts}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, criticalAlerts: e.target.checked }))
                  }
                  className="w-5 h-5 rounded-sm bg-surface-container-lowest border-outline-variant text-primary focus:ring-primary focus:ring-offset-surface-container cursor-pointer shrink-0"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="setting-timestamp-standard"
                    className="font-title text-title-md text-on-surface"
                  >
                    Timestamp Standard
                  </label>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Display all intelligence logs in UTC or local operator time.
                  </span>
                </div>
                <select
                  id="setting-timestamp-standard"
                  value={formState.timestampStandard}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, timestampStandard: e.target.value }))
                  }
                  className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {TIMESTAMP_STANDARDS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {savedNotice && <StatusBanner tone="success" message={savedNotice} />}

          <div className="flex items-center justify-end">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </Button>
          </div>
        </form>
      )}
    </DashboardShell>
  );
}
