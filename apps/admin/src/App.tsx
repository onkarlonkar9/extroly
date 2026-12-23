import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthMe } from '@extroly/contracts';
import { AdminLayout } from './components/AdminLayout';
import { adminApi } from './lib/adminApi';
import {
  ADMIN_SESSION_EXPIRED_EVENT,
  clearAdminSession,
  getAdminSession,
} from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { IncidentsPage, ReportDetailPage, ReportsPage } from './pages/ReportsPages';
import {
  BannedUsersPage,
  SuspensionsPage,
  UserDetailPage,
  UsersPage,
} from './pages/UsersPages';
import {
  ActivitiesPage,
  ActivityModeratePage,
  CommunitiesPage,
  ReviewsModerationPage,
} from './pages/ContentModerationPages';
import {
  AnalyticsActivitiesPage,
  AnalyticsBookingsPage,
  AnalyticsGrowthPage,
  AnalyticsOverviewPage,
  AnalyticsRevenuePage,
} from './pages/AnalyticsPages';
import {
  HostsPage,
  HostVerificationDetailPage,
  VerificationsQueuePage,
} from './pages/TrustHostsPages';
import { AuditLogsPage, NotificationsPage, SystemSettingsPage } from './pages/OperationsPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
});

export function App(): React.JSX.Element {
  const [user, setUser] = useState<AuthMe | null>(() => getAdminSession()?.user ?? null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('extroly_admin_dark') === 'true');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('extroly_admin_dark', darkMode ? 'true' : 'false');
  }, [darkMode]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  const handleSignOut = () => {
    const currentSession = getAdminSession();
    if (currentSession?.refreshToken) {
      void adminApi.logout(currentSession.refreshToken).catch(() => undefined);
    }
    clearAdminSession();
    setUser(null);
    queryClient.clear();
  };

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <LoginPage
                  onLoggedIn={(next) => setUser(next.user)}
                />
              )
            }
          />

          <Route
            path="/"
            element={
              user ? (
                <AdminLayout
                  user={user}
                  onSignOut={handleSignOut}
                  darkMode={darkMode}
                  onToggleDark={() => setDarkMode((prev) => !prev)}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="reports/:id" element={<ReportDetailPage />} />
            <Route path="incidents" element={<IncidentsPage />} />

            <Route path="users" element={<UsersPage />} />
            <Route path="users/suspensions" element={<SuspensionsPage />} />
            <Route path="users/banned" element={<BannedUsersPage />} />
            <Route path="users/:userId" element={<UserDetailPage />} />

            <Route path="activities" element={<ActivitiesPage />} />
            <Route path="activities/:id/moderate" element={<ActivityModeratePage />} />
            <Route path="communities" element={<CommunitiesPage />} />
            <Route path="reviews" element={<ReviewsModerationPage />} />

            <Route path="analytics" element={<AnalyticsOverviewPage />} />
            <Route path="analytics/activities" element={<AnalyticsActivitiesPage />} />
            <Route path="analytics/growth" element={<AnalyticsGrowthPage />} />
            <Route path="analytics/bookings" element={<AnalyticsBookingsPage />} />
            <Route path="analytics/revenue" element={<AnalyticsRevenuePage />} />

            <Route path="hosts" element={<HostsPage />} />
            <Route path="verifications/users" element={<VerificationsQueuePage />} />
            <Route path="verifications/hosts/:id" element={<HostVerificationDetailPage />} />

            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="settings" element={<SystemSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
