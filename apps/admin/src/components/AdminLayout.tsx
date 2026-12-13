import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/adminApi';
import { AdminIcon, StatusBadge } from './AdminUi';
import type { AuthMe } from '@extroly/contracts';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: string;
    end?: boolean;
    badgeKey?: 'reports' | 'verifications';
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
      { to: '/analytics', label: 'City Analytics', icon: 'monitoring', end: true },
      { to: '/analytics/activities', label: 'Activity Metrics', icon: 'bar_chart' },
      { to: '/analytics/growth', label: 'User Growth', icon: 'trending_up' },
      { to: '/analytics/bookings', label: 'Bookings Funnel', icon: 'confirmation_number' },
      { to: '/analytics/revenue', label: 'Revenue & GMV', icon: 'payments' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/users', label: 'Users', icon: 'group', end: true },
      {
        to: '/verifications/users',
        label: 'Verifications',
        icon: 'verified_user',
        badgeKey: 'verifications',
      },
      { to: '/hosts', label: 'Hosts & Payouts', icon: 'workspace_premium' },
      { to: '/users/suspensions', label: 'Suspensions', icon: 'pause_circle' },
      { to: '/users/banned', label: 'Banned Users', icon: 'block' },
    ],
  },
  {
    label: 'Content & Safety',
    items: [
      { to: '/activities', label: 'Activities', icon: 'event' },
      { to: '/reports', label: 'Reports Queue', icon: 'flag', badgeKey: 'reports' },
      { to: '/incidents', label: 'P0 Incidents', icon: 'health_and_safety' },
      { to: '/communities', label: 'Communities', icon: 'groups' },
      { to: '/reviews', label: 'Reviews Queue', icon: 'reviews' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/notifications', label: 'Broadcasts & Support', icon: 'campaign' },
      { to: '/audit-logs', label: 'Audit Logs', icon: 'receipt_long' },
      { to: '/settings', label: 'System Settings', icon: 'settings' },
    ],
  },
];

export function AdminLayout({
  user,
  onSignOut,
  darkMode,
  onToggleDark,
}: {
  user: AuthMe;
  onSignOut: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}): React.JSX.Element {
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const dashQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: adminApi.getDashboard,
    staleTime: 30_000,
  });

  const openReportsCount = dashQuery.data?.metrics.openReports ?? 0;
  const pendingVerificationsCount = dashQuery.data?.metrics.pendingVerifications ?? 0;

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    navigate(`/users?q=${encodeURIComponent(globalSearch.trim())}`);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full gap-5 p-4 overflow-y-auto">
      <div className="flex items-center justify-between px-2 pt-1">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <AdminIcon name="shield_person" />
          </div>
          <span className="font-display text-lg font-bold" style={{ color: 'var(--on-surface)' }}>
            Extroly
          </span>
        </div>
        <span
          className="px-2 py-0.5 rounded-full text-[11px] font-mono-code font-semibold"
          style={{
            backgroundColor: 'var(--secondary-container)',
            color: 'var(--on-secondary-container)',
          }}
        >
          {user.role}
        </span>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 flex flex-col gap-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <span
              className="px-3 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--on-surface-variant)' }}
            >
              {group.label}
            </span>
            {group.items.map((item) => {
              const badgeCount =
                item.badgeKey === 'reports'
                  ? openReportsCount
                  : item.badgeKey === 'verifications'
                    ? pendingVerificationsCount
                    : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      isActive ? 'shadow-xs' : 'hover:opacity-85'
                    }`
                  }
                  style={({ isActive }) =>
                    isActive
                      ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                      : { color: 'var(--on-surface-variant)' }
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5 truncate">
                        <AdminIcon name={item.icon} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 ? (
                        <span
                          className="text-xs font-mono-code font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: isActive
                              ? 'rgba(255,255,255,0.2)'
                              : item.badgeKey === 'reports'
                                ? 'var(--error-container)'
                                : 'var(--secondary-container)',
                            color: isActive
                              ? '#fff'
                              : item.badgeKey === 'reports'
                                ? 'var(--error)'
                                : 'var(--primary)',
                          }}
                        >
                          {badgeCount}
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div
        className="pt-3 border-t flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--outline-variant)' }}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate" style={{ color: 'var(--on-surface)' }}>
            {user.displayName}
          </p>
          <p className="text-[11px] truncate" style={{ color: 'var(--on-surface-variant)' }}>
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:opacity-80"
          style={{
            borderColor: 'var(--outline-variant)',
            color: 'var(--on-surface)',
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Desktop persistent left rail matching Stitch Group 16 */}
      <aside
        className="hidden lg:block w-64 shrink-0 border-r sticky top-0 h-screen"
        style={{
          backgroundColor: 'var(--surface-lowest)',
          borderColor: 'var(--outline-variant)',
        }}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 h-full border-r"
            style={{
              backgroundColor: 'var(--surface-lowest)',
              borderColor: 'var(--outline-variant)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 border-b px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--surface-lowest)',
            borderColor: 'var(--outline-variant)',
          }}
        >
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{ borderColor: 'var(--outline-variant)' }}
              aria-label="Open navigation"
            >
              <AdminIcon name="menu" />
            </button>
            <form onSubmit={handleGlobalSearchSubmit} className="flex-1 flex items-center gap-2">
              <div
                className="flex-1 flex items-center gap-2 px-3 py-2 rounded-full border"
                style={{
                  backgroundColor: 'var(--surface-low)',
                  borderColor: 'var(--outline-variant)',
                }}
              >
                <AdminIcon name="search" className="text-[18px]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Jump to user by name or email..."
                  className="bg-transparent border-0 outline-none w-full text-sm"
                  style={{ color: 'var(--on-surface)' }}
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {dashQuery.data?.metrics.p0Reports ? (
              <StatusBadge
                label={`${dashQuery.data.metrics.p0Reports} P0 Alert`}
                tone="error"
              />
            ) : (
              <StatusBadge label="Pune Ops Online" tone="success" />
            )}
            <button
              type="button"
              onClick={onToggleDark}
              className="w-9 h-9 rounded-full flex items-center justify-center border"
              style={{
                borderColor: 'var(--outline-variant)',
                backgroundColor: 'var(--surface-low)',
                color: 'var(--on-surface)',
              }}
              aria-label="Toggle dark mode"
              title="Toggle light/dark mode"
            >
              <AdminIcon name={darkMode ? 'light_mode' : 'dark_mode'} />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
