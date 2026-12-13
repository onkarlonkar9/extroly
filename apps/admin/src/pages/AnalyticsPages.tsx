import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/adminApi';
import {
  HorizontalBarRow,
  KpiCard,
  MiniBarChart,
  PageHeader,
  StatusBadge,
  toneForStatus,
} from '../components/AdminUi';

export function AnalyticsOverviewPage(): React.JSX.Element {
  const query = useQuery({ queryKey: ['admin', 'analytics', 'overview'], queryFn: adminApi.getAnalyticsOverview });
  const data = query.data;
  const maxZone = Math.max(1, ...(data?.zoneBreakdown.map((z) => z.activitiesCount) ?? [1]));

  return (
    <div>
      <PageHeader
        title="City Analytics Overview"
        subtitle="Pune activity health, attendance fill rates, and neighborhood zone distribution."
      />
      {!data ? (
        <div className="card-surface p-8 text-sm">Loading city overview...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="7d Active Meetups" value={data.metrics.weeklyActiveMeetups} icon="event" />
            <KpiCard label="Avg Attendance Fill" value={`${data.metrics.avgAttendanceFillPct}%`} icon="groups" tone="success" />
            <KpiCard label="30d Friend Connections" value={data.metrics.connections30d} icon="handshake" tone="secondary" />
            <KpiCard label="Active City Nodes" value={data.metrics.activeCities} icon="location_on" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-6">
              <h2 className="font-display text-base font-semibold mb-3">14-Day Meetup Schedule Density</h2>
              <MiniBarChart data={data.dailyMeetups.map((d) => ({ label: d.date, value: d.count }))} />
            </div>
            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Pune Zone Activity Distribution</h2>
              {data.zoneBreakdown.map((z) => (
                <HorizontalBarRow
                  key={z.zone}
                  label={z.zone}
                  value={z.activitiesCount}
                  max={maxZone}
                  meta={`${z.activitiesCount} plans · ${z.joinedTotal} spots filled`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalyticsActivitiesPage(): React.JSX.Element {
  const query = useQuery({ queryKey: ['admin', 'analytics', 'activities'], queryFn: adminApi.getAnalyticsActivities });
  const data = query.data;

  return (
    <div>
      <PageHeader
        title="Activity Analytics"
        subtitle="Category completion rates, capacity utilization, and cancellation breakdown."
      />
      {!data ? (
        <div className="card-surface p-8 text-sm">Loading activity metrics...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Total Plans Created" value={data.summary.totalActivities} icon="event" />
            <KpiCard label="Completed Plans" value={data.summary.completedActivities} icon="check_circle" tone="success" />
            <KpiCard label="Cancelled Plans" value={data.summary.cancelledActivities} icon="cancel" tone="error" />
            <KpiCard label="Avg Fill Rate" value={`${data.summary.avgFillRatePct}%`} icon="bar_chart" tone="secondary" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card-surface overflow-x-auto lg:col-span-2">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                  <tr>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Plans</th>
                    <th className="px-4 py-3">Avg Fill</th>
                    <th className="px-4 py-3">Cancelled</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
                  {data.categoryBreakdown.map((c) => (
                    <tr key={c.categoryName}>
                      <td className="px-4 py-3 font-semibold">{c.categoryName}</td>
                      <td className="px-4 py-3 font-mono-code text-xs">{c.totalPlans}</td>
                      <td className="px-4 py-3 font-mono-code text-xs">{c.avgFillPct}%</td>
                      <td className="px-4 py-3 font-mono-code text-xs">{c.cancelledCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Cancellation Reasons</h2>
              {data.cancellationReasons.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>No cancellations logged.</p>
              ) : (
                data.cancellationReasons.map((r) => (
                  <div key={r.reason} className="flex items-center justify-between text-xs p-2.5 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                    <span className="font-semibold">{r.reason}</span>
                    <StatusBadge label={String(r.count)} tone="warning" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalyticsGrowthPage(): React.JSX.Element {
  const query = useQuery({ queryKey: ['admin', 'analytics', 'growth'], queryFn: adminApi.getAnalyticsGrowth });
  const data = query.data;

  return (
    <div>
      <PageHeader
        title="User Growth Analytics"
        subtitle="Member onboarding funnel from signup -> email OTP -> completed profile -> first plan joined."
      />
      {!data ? (
        <div className="card-surface p-8 text-sm">Loading growth funnel...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Registered Accounts" value={data.funnel.totalUsers} icon="group_add" />
            <KpiCard label="Onboarding Completed" value={data.funnel.onboardingCompletedUsers} icon="task_alt" tone="success" />
            <KpiCard label="Activated Members" value={data.funnel.firstPlanJoinedUsers} icon="celebration" tone="secondary" />
            <KpiCard label="Live Auth Sessions" value={data.activeSessionsCount} icon="devices" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Activation Conversion Funnel</h2>
              <HorizontalBarRow label="1. Total Signups" value={data.funnel.totalUsers} max={Math.max(1, data.funnel.totalUsers)} />
              <HorizontalBarRow label="2. Email Verified" value={data.funnel.emailVerifiedUsers} max={Math.max(1, data.funnel.totalUsers)} />
              <HorizontalBarRow label="3. Profile Onboarded" value={data.funnel.onboardingCompletedUsers} max={Math.max(1, data.funnel.totalUsers)} />
              <HorizontalBarRow label="4. Joined First Meetup" value={data.funnel.firstPlanJoinedUsers} max={Math.max(1, data.funnel.totalUsers)} />
              <HorizontalBarRow label="5. Verified Paid Hosts" value={data.funnel.verifiedHosts} max={Math.max(1, data.funnel.totalUsers)} />
            </div>

            <div className="card-surface p-6">
              <h2 className="font-display text-base font-semibold mb-3">14-Day Member Acquisition</h2>
              <MiniBarChart
                data={data.dailySignups.map((d) => ({ label: d.date, value: d.count }))}
                barColor="var(--secondary)"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalyticsBookingsPage(): React.JSX.Element {
  const analyticsQuery = useQuery({ queryKey: ['admin', 'analytics', 'bookings'], queryFn: adminApi.getAnalyticsBookings });
  const bookingsQuery = useQuery({ queryKey: ['admin', 'bookings', 'recent'], queryFn: adminApi.listBookings });
  const data = analyticsQuery.data;

  return (
    <div>
      <PageHeader
        title="Booking Analytics"
        subtitle="Paid ticket volume, cancellation refund rates, check-in attendance completion, and ledger."
      />
      {!data ? (
        <div className="card-surface p-8 text-sm">Loading booking analytics...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Total Bookings" value={data.summary.totalBookings} icon="confirmation_number" />
            <KpiCard label="Confirmed Tickets" value={data.summary.confirmedBookings} icon="check_circle" tone="success" />
            <KpiCard label="Refund Rate" value={`${data.summary.refundRatePct}%`} icon="currency_rupee" tone="warning" />
            <KpiCard label="Check-in Rate" value={`${data.summary.checkInRatePct}%`} icon="qr_code_scanner" tone="secondary" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Top Booked Paid Experiences</h2>
              {data.topExperiences.map((exp) => (
                <div key={exp.activityId} className="flex items-center justify-between p-3 rounded-xl text-xs" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <span className="font-semibold text-sm">{exp.title}</span>
                  <span className="font-mono-code">
                    {exp.bookingsCount} orders · ₹{exp.revenueInr.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>

            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Refund Policy Mix</h2>
              {data.refundPolicyMix.map((m) => (
                <HorizontalBarRow
                  key={m.policy}
                  label={m.policy.replace('_', ' ')}
                  value={m.count}
                  max={Math.max(1, data.summary.totalBookings)}
                  meta={`${m.count} bookings`}
                />
              ))}
            </div>
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3">Guest / Host</th>
                  <th className="px-4 py-3">Total (Fee)</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
                {(bookingsQuery.data ?? []).slice(0, 15).map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono-code text-xs">{b.bookingCode}</td>
                    <td className="px-4 py-3 font-semibold">{b.activityTitle}</td>
                    <td className="px-4 py-3 text-xs">{b.guestName} · Host {b.hostName}</td>
                    <td className="px-4 py-3 font-mono-code text-xs">₹{b.totalAmountInr} (fee ₹{b.platformFeeInr})</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={b.status} tone={toneForStatus(b.status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalyticsRevenuePage(): React.JSX.Element {
  const query = useQuery({ queryKey: ['admin', 'analytics', 'revenue'], queryFn: adminApi.getAnalyticsRevenue });
  const data = query.data;

  return (
    <div>
      <PageHeader
        title="Revenue & Payout Analytics"
        subtitle="Gross booking volume, 5% EXTROLY platform fee take-rate, and pending host payout obligations."
        actions={
          <Link
            to="/hosts"
            className="px-4 py-2 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            Settle Host Payouts →
          </Link>
        }
      />
      {!data ? (
        <div className="card-surface p-8 text-sm">Loading revenue ledger...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Gross GMV (INR)" value={`₹${data.summary.grossVolumeInr.toLocaleString('en-IN')}`} icon="payments" />
            <KpiCard label="Platform Fee (5%)" value={`₹${data.summary.platformFeeRevenueInr.toLocaleString('en-IN')}`} icon="trending_up" tone="success" />
            <KpiCard label="Pending Host Payouts" value={`₹${data.summary.pendingPayoutsInr.toLocaleString('en-IN')}`} icon="schedule" tone="warning" />
            <KpiCard label="Settled Payouts" value={`₹${data.summary.settledPayoutsInr.toLocaleString('en-IN')}`} icon="verified" tone="secondary" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-6">
              <h2 className="font-display text-base font-semibold mb-3">14-Day Daily GMV (INR)</h2>
              <MiniBarChart
                data={data.dailyRevenue.map((d) => ({ label: d.date, value: d.grossInr }))}
              />
            </div>

            <div className="card-surface p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Top Revenue Hosts</h2>
              {data.topHosts.map((h) => (
                <div key={h.hostUserId} className="flex items-center justify-between p-3 rounded-xl text-xs" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <Link to={`/users/${h.hostUserId}`} className="font-semibold text-sm underline" style={{ color: 'var(--primary)' }}>
                    {h.hostName}
                  </Link>
                  <span className="font-mono-code">
                    {h.bookingsCount} orders · ₹{h.grossInr.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
