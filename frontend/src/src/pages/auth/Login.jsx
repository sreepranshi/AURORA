import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AuroraLogo } from '../../components/common/AuroraLogo';
import { Button } from '../../components/common/Button';
import { FormInputField, FormSelectField } from '../../components/common/FormField';
import { GeometricGridBackground } from '../../components/common/GeometricGridBackground';
import { StatusBanner } from '../../components/common/StatusBanner';
import {
  ACCESS_ROLES,
  ACCESS_ROLE_OPTIONS,
  ROLE_DASHBOARD_ROUTES,
} from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { validateLoginCredentials } from '../../utils/validation';

export function Login() {
  const navigate = useNavigate();
  const { session, loading, login } = useAuth();
  const redirectTimerRef = useRef(null);

  const [userId, setUserId] = useState('USR-ADM-014');
  const [password, setPassword] = useState('');
  const [accessRole, setAccessRole] = useState(ACCESS_ROLES.ADMIN);
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Login — AURORA Threat Database';
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  if (!loading && session && session.status === 'Active' && !submitting) {
    const target = ROLE_DASHBOARD_ROUTES[session.role] ?? '/admin/dashboard';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateLoginCredentials({ userId, password });
    if (!validation.valid) {
      setFeedback({ tone: 'error', message: validation.message });
      return;
    }

    if (!isSupabaseConfigured) {
      setFeedback({
        tone: 'error',
        message: 'Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const authenticated = await login(userId, accessRole, password);
      setFeedback({
        tone: 'success',
        message: `Authenticated as ${authenticated.role}. Routing to Dashboard...`,
      });

      const destination = ROLE_DASHBOARD_ROUTES[authenticated.role] ?? '/admin/dashboard';
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
      redirectTimerRef.current = window.setTimeout(() => {
        navigate(destination, { replace: true });
      }, 300);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err?.message || 'Authentication failed. Check your credentials and role.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-surface">
      <GeometricGridBackground />

      {/* Top minimal classification bar */}
      <header className="relative z-10 w-full px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            AURORA Intelligence Core · v4.2
          </span>
        </div>
        <span className="font-mono text-mono-sm text-outline">TLS 1.3 · Encrypted Session</span>
      </header>

      {/* Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-gutter-xl py-section">
        <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-md p-gutter-xl sm:p-section flex flex-col gap-gutter-xl">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-surface-container-high border border-outline-variant flex items-center justify-center">
              <AuroraLogo size={28} />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-lg text-on-surface">AURORA</h1>
              <p className="font-body text-body-md text-on-surface-variant">
                Centralized Threat Database &amp; Intelligence Platform
              </p>
            </div>
          </div>

          {/* Authentication Form: Exactly 3 primary inputs */}
          <form className="flex flex-col gap-gutter-lg" onSubmit={handleSubmit} method="post">
            <FormInputField
              id="user-id"
              name="userId"
              label="User ID"
              icon="badge"
              variant="text"
              monospace
              required
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="Enter User ID (e.g. USR-ADM-014) or Email"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            />

            <FormInputField
              id="password-input"
              name="password"
              label="Password"
              icon="lock"
              variant="password"
              required
              autoComplete="current-password"
              enterKeyHint="done"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <FormSelectField
              id="access-role"
              name="accessRole"
              label="Type of Access"
              icon="admin_panel_settings"
              value={accessRole}
              onChange={(e) => setAccessRole(e.target.value)}
              options={ACCESS_ROLE_OPTIONS}
            />

            {feedback && <StatusBanner tone={feedback.tone} message={feedback.message} />}

            <Button type="submit" variant="primary" icon="login" fullWidth disabled={submitting}>
              {submitting ? 'Authenticating...' : 'Authenticate to AURORA'}
            </Button>
          </form>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 w-full px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant/50">
        <span className="font-body text-label-md text-outline">
          AURORA Threat Intelligence Operations
        </span>
        <span className="font-mono text-mono-sm text-outline">Authorized Personnel Only</span>
      </footer>
    </div>
  );
}
