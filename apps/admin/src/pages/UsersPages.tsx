import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserRole, UserStatus } from '@extroly/contracts';
import { adminApi } from '../lib/adminApi';
import {
  AdminIcon,
  AdminModal,
  EmptyCard,
  PageHeader,
  StatusBadge,
  formatIstDateTime,
  toneForStatus,
} from '../components/AdminUi';

export function UsersPage(): React.JSX.Element {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [onlyHosts, setOnlyHosts] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ['admin', 'users', q, status, role, onlyHosts],
    queryFn: () =>
      adminApi.listUsers({
        q: q || undefined,
        status: status || undefined,
        role: role || undefined,
        onlyHosts,
      }),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      await adminApi.exportUsersCsv({
        q: q || undefined,
        status: status || undefined,
        role: role || undefined,
        onlyHosts,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle="Inspect member standing, verified host status, activity reliability, and export compliance rosters."
        actions={
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            <AdminIcon name="download" />
            {exporting ? 'Exporting CSV...' : 'Export CSV'}
          </button>
        }
      />

      <div className="card-surface p-4 mb-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by display name or email..."
          className="flex-1 min-w-[220px] px-3.5 py-2 rounded-full border text-sm"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 rounded-full text-xs border"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="UNVERIFIED">Unverified</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="BANNED">Banned</option>
        </select>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2 rounded-full text-xs border"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        >
          <option value="">All Roles</option>
          <option value="MEMBER">Member</option>
          <option value="COMMUNITY_ADMIN">Community Admin</option>
          <option value="MODERATOR">Moderator</option>
          <option value="ADMIN">Admin</option>
        </select>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={onlyHosts}
            onChange={(e) => setOnlyHosts(e.target.checked)}
          />
          Hosts Only
        </label>
      </div>

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading members...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="group" title="No members matched" message="Try broadening your search filters." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3">Role / Trust</th>
                <th className="px-4 py-3">Standing</th>
                <th className="px-4 py-3">Hosted / Joined</th>
                <th className="px-4 py-3 text-right">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{u.displayName}</p>
                    <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                      {u.email}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.neighborhoodName ?? 'Pune'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge label={u.role} tone={toneForStatus(u.role)} />
                      {u.verifiedHostBadge ? <StatusBadge label="Verified Host" tone="success" /> : null}
                      {u.isVerifiedIdentity ? <StatusBadge label="KYC" tone="secondary" /> : null}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={u.status} tone={toneForStatus(u.status)} />
                  </td>
                  <td className="px-4 py-3 font-mono-code text-xs">
                    {u.hostedCompletedCount} hosted · {u.attendedCount} joined
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/users/${u.id}`}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold border"
                      style={{ borderColor: 'var(--outline-variant)' }}
                    >
                      Inspect →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function UserDetailPage(): React.JSX.Element {
  const { userId = '' } = useParams();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['admin', 'users', 'inspect', userId],
    queryFn: () => adminApi.inspectUser(userId),
    enabled: Boolean(userId),
  });

  const [targetStatus, setTargetStatus] = useState<UserStatus | ''>('');
  const [targetRole, setTargetRole] = useState<UserRole | ''>('');
  const [suspendHours, setSuspendHours] = useState(72);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const actMutation = useMutation({
    mutationFn: () =>
      adminApi.actOnUser(userId, {
        status: targetStatus || undefined,
        role: targetRole || undefined,
        reason: reason.trim(),
        suspendHours: targetStatus === 'SUSPENDED' ? suspendHours : undefined,
      }),
    onSuccess: () => {
      setReason('');
      setNotice('User account action saved & sessions synced.');
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => {
      setNotice(err instanceof Error ? err.message : 'Action failed.');
    },
  });

  const data = query.data;

  return (
    <div>
      <PageHeader
        title={data ? `Member Dossier · ${data.user.displayName}` : 'Member Inspection'}
        subtitle="Reliability history, KYC verifications, hosted plans, and role/standing controls."
        actions={
          <Link
            to="/users"
            className="px-4 py-2 rounded-full text-sm border"
            style={{ borderColor: 'var(--outline-variant)' }}
          >
            ← Back to Users
          </Link>
        }
      />

      {notice ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)', borderColor: 'var(--secondary)' }}>
          {notice}
        </div>
      ) : null}

      {query.isLoading || !data ? (
        <div className="card-surface p-8 text-sm">Loading member inspection...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">{data.user.displayName}</h2>
                  <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                    {data.user.email} · Joined {formatIstDateTime(data.user.createdAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <StatusBadge label={data.user.status} tone={toneForStatus(data.user.status)} />
                  <StatusBadge label={data.user.role} tone="primary" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Hosted Completed</p>
                  <p className="font-display text-lg font-bold">{data.user.hostedCompletedCount}</p>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Plans Attended</p>
                  <p className="font-display text-lg font-bold">{data.user.attendedCount}</p>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Reports Received</p>
                  <p className="font-display text-lg font-bold">{data.reportStats.received}</p>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Reports Filed</p>
                  <p className="font-display text-lg font-bold">{data.reportStats.filed}</p>
                </div>
              </div>
            </div>

            <div className="card-surface p-6 space-y-3">
              <h3 className="font-display text-base font-semibold">
                Recent Hosted Activities ({data.hostedActivities.length})
              </h3>
              {data.hostedActivities.map((act) => (
                <div key={act.id} className="flex items-center justify-between p-3 rounded-xl text-xs" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <div>
                    <p className="font-semibold text-sm">{act.title}</p>
                    <p style={{ color: 'var(--on-surface-variant)' }}>
                      {formatIstDateTime(act.startTime)} · {act.joinedCount}/{act.maxParticipants} joined
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={act.status} tone={toneForStatus(act.status)} />
                    <Link to={`/activities/${act.id}/moderate`} className="underline" style={{ color: 'var(--primary)' }}>
                      Moderate
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {(data.moderationActions ?? []).length > 0 ? (
              <div className="card-surface p-6 space-y-3">
                <h3 className="font-display text-base font-semibold">Moderation History</h3>
                {(data.moderationActions ?? []).map((m) => (
                  <div key={m.id} className="p-3 rounded-xl text-xs space-y-1" style={{ backgroundColor: 'var(--surface-low)' }}>
                    <div className="flex items-center justify-between">
                      <StatusBadge label={m.actionType} tone="warning" />
                      <span className="font-mono-code">{formatIstDateTime(m.createdAt)}</span>
                    </div>
                    <p>{m.reason}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="card-surface p-6 space-y-4 h-fit">
            <h3 className="font-display text-base font-semibold">Operator Account Controls</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Change Account Status</label>
              <select
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value as UserStatus | '')}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
              >
                <option value="">Keep Current ({data.user.status})</option>
                <option value="ACTIVE">Restore Active Standing</option>
                <option value="SUSPENDED">Suspend Temporarily</option>
                <option value="BANNED">Permanent Ban</option>
              </select>
            </div>
            {targetStatus === 'SUSPENDED' ? (
              <div>
                <label className="block text-xs font-semibold mb-1">Suspension Hours</label>
                <input
                  type="number"
                  min={1}
                  max={8760}
                  value={suspendHours}
                  onChange={(e) => setSuspendHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border text-sm"
                  style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                />
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-semibold mb-1">Assign Role</label>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as UserRole | '')}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
              >
                <option value="">Keep Current ({data.user.role})</option>
                <option value="MEMBER">MEMBER</option>
                <option value="COMMUNITY_ADMIN">COMMUNITY_ADMIN</option>
                <option value="MODERATOR">MODERATOR</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Audit Note / Reason</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Required reason logged in admin_audit_logs..."
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
              />
            </div>
            <button
              type="button"
              disabled={actMutation.isPending || reason.trim().length < 3 || (!targetStatus && !targetRole)}
              onClick={() => actMutation.mutate()}
              className="w-full py-2.5 rounded-full text-sm font-semibold disabled:opacity-50"
              style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
            >
              {actMutation.isPending ? 'Saving Action...' : 'Apply Account Action'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilteredStandingListPage({
  targetStatus,
  title,
  subtitle,
  actionLabel,
  emptyTitle,
}: {
  targetStatus: 'SUSPENDED' | 'BANNED';
  title: string;
  subtitle: string;
  actionLabel: string;
  emptyTitle: string;
}): React.JSX.Element {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['admin', 'users', 'standing', targetStatus],
    queryFn: () => adminApi.listUsers({ status: targetStatus }),
  });

  const [restoreUserId, setRestoreUserId] = useState<string | null>(null);
  const [restoreReason, setRestoreReason] = useState('Reviewed appeal and restored active member standing.');

  const restoreMutation = useMutation({
    mutationFn: () =>
      adminApi.actOnUser(restoreUserId ?? '', {
        status: 'ACTIVE',
        reason: restoreReason.trim(),
      }),
    onSuccess: () => {
      setRestoreUserId(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />
      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading list...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="verified_user" title={emptyTitle} message="No accounts currently in this enforcement state." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Standing Reason</th>
                <th className="px-4 py-3">Until / Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <Link to={`/users/${u.id}`} className="font-semibold underline" style={{ color: 'var(--primary)' }}>
                      {u.displayName}
                    </Link>
                    <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                      {u.email}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.statusReason ?? 'Policy violation'}</td>
                  <td className="px-4 py-3 text-xs font-mono-code">
                    {u.suspendedUntil ? formatIstDateTime(u.suspendedUntil) : 'Permanent'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setRestoreUserId(u.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)' }}
                    >
                      {actionLabel}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(restoreUserId)} title={actionLabel} onClose={() => setRestoreUserId(null)}>
        <div className="space-y-4">
          <textarea
            rows={3}
            value={restoreReason}
            onChange={(e) => setRestoreReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRestoreUserId(null)}
              className="px-4 py-2 rounded-full text-sm border"
              style={{ borderColor: 'var(--outline-variant)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={restoreMutation.isPending || restoreReason.trim().length < 4}
              onClick={() => restoreMutation.mutate()}
              className="px-4 py-2 rounded-full text-sm font-semibold"
              style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
            >
              Confirm Restore
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}

export function SuspensionsPage(): React.JSX.Element {
  return (
    <FilteredStandingListPage
      targetStatus="SUSPENDED"
      title="Suspension Management"
      subtitle="Active temporary account suspensions with expiry countdowns and early-lift workflow."
      actionLabel="Lift Suspension Early"
      emptyTitle="No active suspensions"
    />
  );
}

export function BannedUsersPage(): React.JSX.Element {
  return (
    <FilteredStandingListPage
      targetStatus="BANNED"
      title="Banned Users Registry"
      subtitle="Permanently banned accounts across Pune and appeal reinstatement controls."
      actionLabel="Review Appeal & Restore"
      emptyTitle="No banned accounts"
    />
  );
}
