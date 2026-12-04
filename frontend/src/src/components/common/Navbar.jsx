import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNotificationsFeed } from '../../services/incidentService';
import { supabase } from '../../services/supabaseClient';
import { MaterialIcon } from './MaterialIcon';

const TONE_DOT = {
  error: 'bg-error',
  warning: 'bg-warning',
  info: 'bg-info',
};

export function Navbar({
  pageTitle = 'Dashboard',
  breadcrumbs,
  activeRole = 'Admin',
  userProfile,
  searchQuery = '',
  onSearchChange,
  onOpenMobileNav,
  mobileNavOpen = false,
  onLogout,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);

  useEffect(() => {
    let active = true;
    getNotificationsFeed()
      .then((items) => {
        if (active) setNotifications(items);
      })
      .catch(() => {
        if (active) setNotifications([]);
      });

    if (!supabase) return () => { active = false; };

    const channel = supabase
      .channel('aurora-security-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'security_notifications' },
        () => {
          getNotificationsFeed().then((items) => {
            if (active) setNotifications(items);
          });
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handleOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  return (
    <header className="h-16 bg-surface-container-low border-b border-outline-variant px-gutter-lg sm:px-gutter-xl flex items-center justify-between gap-gutter-lg sticky top-0 z-20">
      {/* Left: Mobile drawer button + Breadcrumbs */}
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          aria-expanded={mobileNavOpen}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
        >
          <MaterialIcon name="menu" className="text-[20px]" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-sm text-on-surface-variant truncate">
          <span className="font-mono text-mono-sm text-outline">AURORA</span>
          {(breadcrumbs && breadcrumbs.length > 0 ? breadcrumbs : [{ label: pageTitle }]).map(
            (crumb, index, list) => {
              const isLast = index === list.length - 1;
              return (
                <Fragment key={crumb.label}>
                  <MaterialIcon name="chevron_right" className="text-[16px] text-outline shrink-0" />
                  {crumb.to && !isLast ? (
                    <Link
                      to={crumb.to}
                      className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={`${
                        isLast && crumb.mono ? 'font-mono text-mono-md text-primary' : 'font-label text-label-lg text-on-surface'
                      } truncate`}
                    >
                      {crumb.label}
                    </span>
                  )}
                </Fragment>
              );
            }
          )}
        </nav>
      </div>

      {/* Global Search & User Controls */}
      <div className="flex items-center gap-gutter-md">
        <search className="relative w-72 hidden lg:flex items-center">
          <MaterialIcon
            name="search"
            className="text-outline text-[18px] absolute left-3 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search threats & incidents..."
            aria-label="Global search"
            className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-9 pr-gutter-md py-1.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </search>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
          >
            <MaterialIcon name="notifications" className="text-[19px]" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary font-mono text-mono-sm tabular-nums">
                {notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="region"
              aria-label="Recent notifications"
              className="absolute right-0 mt-2 w-80 bg-surface-container border border-outline-variant rounded-md shadow-lg overflow-hidden z-30"
            >
              <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between">
                <span className="font-title text-title-md text-on-surface">Security Alerts</span>
                <span className="font-mono text-mono-sm text-primary">
                  {notifications.length} active
                </span>
              </div>
              {notifications.length === 0 ? (
                <div className="px-gutter-lg py-gutter-lg font-body text-label-md text-on-surface-variant">
                  No recent security alerts.
                </div>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {notifications.map((item) => (
                    <li key={item.id} className="px-gutter-lg py-gutter-md hover:bg-surface-container-high transition-colors duration-state-change">
                      <div className="flex items-start gap-gutter-sm">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${TONE_DOT[item.tone] ?? 'bg-primary'}`}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <span className="font-label text-label-md text-on-surface truncate">
                              {item.title}
                            </span>
                            <span className="font-mono text-mono-sm text-outline shrink-0">
                              {item.time}
                            </span>
                          </div>
                          <p className="font-body text-label-md text-on-surface-variant">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Role Indicator */}
        <span
          id="topbar-role-badge"
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full bg-primary/15 border border-primary/30 text-primary font-label text-label-md"
        >
          {activeRole}
        </span>

        {/* User Profile */}
        <div className="flex items-center gap-gutter-sm pl-gutter-sm border-l border-outline-variant">
          <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-label text-label-md shrink-0">
            {userProfile.initials}
          </div>
          <div className="hidden xl:flex flex-col">
            <span className="font-label text-label-md text-on-surface leading-tight">
              {userProfile.displayName}
            </span>
            <span className="font-mono text-mono-sm text-outline leading-tight">
              {userProfile.userId}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          aria-label="Logout"
          className="inline-flex items-center justify-center w-9 h-9 rounded-sm text-on-surface-variant hover:bg-surface-container-high hover:text-error transition-colors duration-state-change"
        >
          <MaterialIcon name="logout" className="text-[19px]" />
        </button>
      </div>
    </header>
  );
}
