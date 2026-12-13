import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export function ActivitiesPage(): React.JSX.Element {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paidOnly, setPaidOnly] = useState(false);

  const query = useQuery({
    queryKey: ['admin', 'activities', q, status, paidOnly],
    queryFn: () =>
      adminApi.listActivities({
        q: q || undefined,
        status: status || undefined,
        paidOnly,
      }),
  });

  return (
    <div>
      <PageHeader
        title="Activity Management"
        subtitle="Audit live meetups, capacity fill rates, public venue safety, and paid curated experiences."
      />

      <div className="card-surface p-4 mb-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search activity title or venue..."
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
          <option value="PUBLISHED">Published</option>
          <option value="FULL">Full</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={paidOnly}
            onChange={(e) => setPaidOnly(e.target.checked)}
          />
          Paid Experiences Only
        </label>
      </div>

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading activities...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="event" title="No activities matched" message="Adjust filters to inspect other plans." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">Plan &amp; Venue</th>
                <th className="px-4 py-3">Host</th>
                <th className="px-4 py-3">Pricing</th>
                <th className="px-4 py-3">Capacity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Moderate</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((act) => (
                <tr key={act.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{act.title}</p>
                    <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      {act.venueName} · {act.neighborhoodName} · {act.categoryName}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <Link to={`/users/${act.hostUserId}`} className="underline" style={{ color: 'var(--primary)' }}>
                      {act.hostName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono-code text-xs">
                    {act.costType === 'PAID_EXPERIENCE' ? `₹${act.costAmountInr ?? 0}` : act.costType}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-xs">
                    {act.joinedCount}/{act.maxParticipants}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge label={act.status} tone={toneForStatus(act.status)} />
                      {act.moderationPaused ? <StatusBadge label="PAUSED" tone="error" /> : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/activities/${act.id}/moderate`}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                    >
                      Moderate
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

export function ActivityModeratePage(): React.JSX.Element {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const listQuery = useQuery({
    queryKey: ['admin', 'activities', 'all'],
    queryFn: () => adminApi.listActivities({}),
  });
  const activity = (listQuery.data ?? []).find((a) => a.id === id);

  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const moderateMutation = useMutation({
    mutationFn: (action: 'PAUSE' | 'RESTORE' | 'CANCEL') =>
      adminApi.moderateActivity(id, { action, reason: reason.trim() }),
    onSuccess: () => {
      setNotice('Activity moderation action applied and logged.');
      void qc.invalidateQueries({ queryKey: ['admin', 'activities'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => {
      setNotice(err instanceof Error ? err.message : 'Moderation action failed.');
    },
  });

  return (
    <div>
      <PageHeader
        title={activity ? `Moderate · ${activity.title}` : 'Activity Moderation'}
        subtitle="Verify public venue policy compliance, pause visibility, request edits, or cancel takedowns."
        actions={
          <Link to="/activities" className="px-4 py-2 rounded-full text-sm border" style={{ borderColor: 'var(--outline-variant)' }}>
            ← Back to Activities
          </Link>
        }
      />

      {notice ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)', borderColor: 'var(--secondary)' }}>
          {notice}
        </div>
      ) : null}

      <div className="card-surface p-6 max-w-2xl space-y-5">
        {activity ? (
          <div className="space-y-2 pb-4 border-b" style={{ borderColor: 'var(--outline-variant)' }}>
            <div className="flex items-center gap-2">
              <StatusBadge label={activity.status} tone={toneForStatus(activity.status)} />
              {activity.moderationPaused ? <StatusBadge label="MODERATION PAUSED" tone="error" /> : null}
            </div>
            <p className="font-display text-lg font-bold">{activity.title}</p>
            <p className="text-sm" style={{ color: 'var(--on-surface-variant)' }}>
              Venue: {activity.venueName} ({activity.neighborhoodName}) · Host: {activity.hostName}
            </p>
            <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
              Start: {formatIstDateTime(activity.startTime)} · {activity.joinedCount}/{activity.maxParticipants} spots
            </p>
          </div>
        ) : (
          <p className="text-xs font-mono-code">Target Activity ID: {id}</p>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1.5">Operator Reason / Venue Edit Request Note</label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Example: Specify named public cafe or park instead of residential lane..."
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={moderateMutation.isPending || reason.trim().length < 4}
            onClick={() => moderateMutation.mutate('RESTORE')}
            className="px-4 py-2.5 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--success)', color: '#fff' }}
          >
            Approve &amp; Restore Listing
          </button>
          <button
            type="button"
            disabled={moderateMutation.isPending || reason.trim().length < 4}
            onClick={() => moderateMutation.mutate('PAUSE')}
            className="px-4 py-2.5 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--warning-container)', color: 'var(--warning)' }}
          >
            Pause &amp; Request Public Venue Edit
          </button>
          <button
            type="button"
            disabled={moderateMutation.isPending || reason.trim().length < 4}
            onClick={() => moderateMutation.mutate('CANCEL')}
            className="px-4 py-2.5 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--error)', color: '#fff' }}
          >
            Unpublish &amp; Cancel Activity
          </button>
        </div>
      </div>
    </div>
  );
}

export function CommunitiesPage(): React.JSX.Element {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'communities'], queryFn: adminApi.listCommunities });
  const catsQuery = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.listCategories });
  const hoodsQuery = useQuery({ queryKey: ['admin', 'neighborhoods'], queryFn: adminApi.listNeighborhoods });
  const adminsQuery = useQuery({ queryKey: ['admin', 'users', 'admins'], queryFn: () => adminApi.listUsers({}) });

  const [seedOpen, setSeedOpen] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState('Be respectful, meet at public venues only, zero commercial spam.');
  const [categoryId, setCategoryId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [adminUserId, setAdminUserId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED' }) =>
      adminApi.updateCommunityStatus(id, status),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'communities'] }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createSeedCommunity({
        name: name.trim(),
        slug: (slug || name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        description: description.trim(),
        rulesText: rulesText.trim(),
        categoryId: categoryId || (catsQuery.data?.[0]?.id ?? ''),
        neighborhoodId: neighborhoodId || undefined,
        adminUserId: adminUserId || (adminsQuery.data?.[0]?.id ?? ''),
      }),
    onSuccess: () => {
      setSeedOpen(false);
      setName('');
      setSlug('');
      setDescription('');
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'communities'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Unable to create community.'),
  });

  return (
    <div>
      <PageHeader
        title="Community Management"
        subtitle="Manage official curated Pune hobby circles and user-created communities."
        actions={
          <button
            type="button"
            onClick={() => setSeedOpen(true)}
            className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            <AdminIcon name="add" />
            Create Seed Circle
          </button>
        }
      />

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading communities...</div>
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">Circle Name</th>
                <th className="px-4 py-3">Category / Area</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((cm) => (
                <tr key={cm.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{cm.name}</p>
                    <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                      /{cm.slug}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {cm.categoryName} · {cm.neighborhoodName ?? 'All Pune'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={cm.isSeedCurated ? 'Official Seed' : 'Member Circle'} tone={cm.isSeedCurated ? 'primary' : 'neutral'} />
                  </td>
                  <td className="px-4 py-3 font-mono-code text-xs">{cm.memberCount}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={cm.status} tone={toneForStatus(cm.status)} />
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    {cm.status !== 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => statusMutation.mutate({ id: cm.id, status: 'ACTIVE' })}
                        className="px-3 py-1 rounded-full text-xs font-semibold"
                        style={{ backgroundColor: 'var(--success-container)', color: 'var(--success)' }}
                      >
                        Activate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => statusMutation.mutate({ id: cm.id, status: 'PAUSED' })}
                        className="px-3 py-1 rounded-full text-xs font-semibold"
                        style={{ backgroundColor: 'var(--warning-container)', color: 'var(--warning)' }}
                      >
                        Pause
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ id: cm.id, status: 'ARCHIVED' })}
                      className="px-3 py-1 rounded-full text-xs font-semibold border"
                      style={{ borderColor: 'var(--outline-variant)' }}
                    >
                      Archive
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={seedOpen} title="Create Official Pune Seed Community" onClose={() => setSeedOpen(false)}>
        <div className="space-y-3">
          {errorMsg ? (
            <div className="p-2.5 rounded-xl text-xs" style={{ backgroundColor: 'var(--error-container)', color: 'var(--on-error-container)' }}>
              {errorMsg}
            </div>
          ) : null}
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Circle Name (e.g., Koregaon Park Sketchers)"
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Slug (auto-derived if empty)"
            className="w-full px-3 py-2 rounded-xl border text-sm font-mono-code"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Community description..."
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <textarea
            rows={2}
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
            placeholder="Community safety rules..."
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="px-3 py-2 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            >
              <option value="">Select Category</option>
              {(catsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={neighborhoodId}
              onChange={(e) => setNeighborhoodId(e.target.value)}
              className="px-3 py-2 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            >
              <option value="">All Pune</option>
              {(hoodsQuery.data ?? []).map((n) => (
                <option key={n.id} value={n.id}>{n.name}</option>
              ))}
            </select>
          </div>
          <select
            value={adminUserId}
            onChange={(e) => setAdminUserId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          >
            <option value="">Lead Community Admin User</option>
            {(adminsQuery.data ?? []).slice(0, 20).map((u) => (
              <option key={u.id} value={u.id}>{u.displayName} ({u.email})</option>
            ))}
          </select>
          <button
            type="button"
            disabled={createMutation.isPending || name.trim().length < 3 || description.trim().length < 10}
            onClick={() => createMutation.mutate()}
            className="w-full py-2.5 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            {createMutation.isPending ? 'Creating...' : 'Create Official Circle'}
          </button>
        </div>
      </AdminModal>
    </div>
  );
}

export function ReviewsModerationPage(): React.JSX.Element {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'reviews'], queryFn: adminApi.listReviews });
  const modMutation = useMutation({
    mutationFn: ({ id, moderationStatus }: { id: string; moderationStatus: 'VISIBLE' | 'FLAGGED' | 'REMOVED' }) =>
      adminApi.moderateReview(id, { moderationStatus }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'reviews'] }),
  });

  return (
    <div>
      <PageHeader
        title="Reviews Moderation"
        subtitle="Audit flagged experience reviews and keep host rating averages clean from spam or abuse."
      />

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading reviews...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="reviews" title="No reviews to moderate" message="Submitted experience reviews appear here." />
      ) : (
        <div className="space-y-3">
          {(query.data ?? []).map((rev) => (
            <div key={rev.id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge label={`${rev.rating} ★`} tone="secondary" />
                  <StatusBadge label={rev.moderationStatus} tone={toneForStatus(rev.moderationStatus)} />
                  <span className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                    {formatIstDateTime(rev.createdAt)}
                  </span>
                </div>
                <p className="font-semibold text-sm">
                  {rev.reviewerName} → Host {rev.hostName} ({rev.activityTitle})
                </p>
                <p className="text-sm" style={{ color: 'var(--on-surface-variant)' }}>
                  {rev.comment || 'No written comment.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => modMutation.mutate({ id: rev.id, moderationStatus: 'VISIBLE' })}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold"
                  style={{ backgroundColor: 'var(--success-container)', color: 'var(--success)' }}
                >
                  Keep Visible
                </button>
                <button
                  type="button"
                  onClick={() => modMutation.mutate({ id: rev.id, moderationStatus: 'FLAGGED' })}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold"
                  style={{ backgroundColor: 'var(--warning-container)', color: 'var(--warning)' }}
                >
                  Flag Review
                </button>
                <button
                  type="button"
                  onClick={() => modMutation.mutate({ id: rev.id, moderationStatus: 'REMOVED' })}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold"
                  style={{ backgroundColor: 'var(--error-container)', color: 'var(--on-error-container)' }}
                >
                  Remove Spam
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
