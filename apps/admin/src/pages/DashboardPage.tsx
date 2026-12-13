import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/adminApi';
import {
  AdminIcon,
  HorizontalBarRow,
  KpiCard,
  MiniBarChart,
  PageHeader,
  StatusBadge,
} from '../components/AdminUi';

export function DashboardPage(): React.JSX.Element {
  const query = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: adminApi.getDashboard,
  });

  const data = query.data;
  const maxNeighborhood = Math.max(
    1,
    ...(data?.trends.topNeighborhoods.map((n) => n.count) ?? [1]),
  );

  return (
    <div>
      <PageHeader
        title="Operations Overview"
        subtitle="Real-time pulse across Pune circles, moderation safety queues, hosts, and paid bookings."
        actions={
          <>
            <Link
              to="/incidents"
              className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--error-container)',
                color: 'var(--on-error-container)',
              }}
            >
              <AdminIcon name="health_and_safety" />
              P0 Incident Desk ({data?.metrics.p0Reports ?? 0})
            </Link>
            <Link
              to="/verifications/users"
              className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--primary-container)',
                color: '#ffffff',
              }}
            >
              <AdminIcon name="verified_user" />
              KYC Queue ({data?.metrics.pendingVerifications ?? 0})
            </Link>
          </>
        }
      />

      {query.isLoading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card-surface p-6 h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Active Members"
              value={data.metrics.activeUsers30d}
              hint={`${data.metrics.totalUsers} total accounts (${data.metrics.verifiedHosts} verified hosts)`}
              icon="group"
              tone="primary"
            />
            <KpiCard
              label="Open Safety Reports"
              value={data.metrics.openReports}
              hint={`${data.metrics.p0Reports} P0 critical urgent escalations`}
              icon="flag"
              tone={data.metrics.p0Reports > 0 ? 'error' : 'warning'}
            />
            <KpiCard
              label="Live Pune Plans"
              value={data.metrics.liveActivities}
              hint={`${data.metrics.totalActivities} total hosted across ${data.metrics.totalCommunities} circles`}
              icon="event"
              tone="secondary"
            />
            <KpiCard
              label="Gross Booking Volume"
              value={`₹${data.metrics.grossBookingVolumeInr.toLocaleString('en-IN')}`}
              hint={`Platform fee ₹${data.metrics.platformRevenueInr.toLocaleString('en-IN')} · ${data.metrics.totalBookings} confirmed`}
              icon="payments"
              tone="success"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-surface p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-base font-semibold">14-Day Activity Creation</h2>
                <Link to="/analytics/activities" className="text-xs font-semibold" style={{ color: 'var(--primary)' }}>
                  Full Analytics →
                </Link>
              </div>
              <MiniBarChart
                data={data.trends.dailyActivities.map((d) => ({ label: d.date, value: d.count }))}
              />
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="font-display text-base font-semibold">Top Pune Neighborhoods</h2>
              <div className="space-y-3 pt-1">
                {data.trends.topNeighborhoods.map((hood) => (
                  <HorizontalBarRow
                    key={hood.name}
                    label={hood.name}
                    value={hood.count}
                    max={maxNeighborhood}
                    meta={`${hood.count} plans`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-base font-semibold">Daily Signups (14d)</h2>
                <Link to="/analytics/growth" className="text-xs font-semibold" style={{ color: 'var(--primary)' }}>
                  Growth Funnel →
                </Link>
              </div>
              <MiniBarChart
                data={data.trends.dailySignups.map((d) => ({ label: d.date, value: d.count }))}
                barColor="var(--secondary)"
              />
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold">Standing &amp; Compliance Snapshot</h2>
                <StatusBadge label="Live DB" tone="secondary" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/users/suspensions"
                  className="p-4 rounded-xl border flex items-center justify-between"
                  style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}
                >
                  <div>
                    <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      Suspended Accounts
                    </p>
                    <p className="font-display text-xl font-bold mt-0.5">{data.metrics.suspendedUsers}</p>
                  </div>
                  <AdminIcon name="pause_circle" className="text-[22px]" />
                </Link>
                <Link
                  to="/users/banned"
                  className="p-4 rounded-xl border flex items-center justify-between"
                  style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}
                >
                  <div>
                    <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      Banned Users
                    </p>
                    <p className="font-display text-xl font-bold mt-0.5">{data.metrics.bannedUsers}</p>
                  </div>
                  <AdminIcon name="block" className="text-[22px]" />
                </Link>
                <Link
                  to="/reports"
                  className="p-4 rounded-xl border flex items-center justify-between"
                  style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}
                >
                  <div>
                    <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      Open Moderation Cases
                    </p>
                    <p className="font-display text-xl font-bold mt-0.5">{data.metrics.openReports}</p>
                  </div>
                  <AdminIcon name="flag" className="text-[22px]" />
                </Link>
                <Link
                  to="/verifications/users"
                  className="p-4 rounded-xl border flex items-center justify-between"
                  style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}
                >
                  <div>
                    <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      Pending KYC Reviews
                    </p>
                    <p className="font-display text-xl font-bold mt-0.5">{data.metrics.pendingVerifications}</p>
                  </div>
                  <AdminIcon name="verified_user" className="text-[22px]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
