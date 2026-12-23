import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationResolveDecision } from '@extroly/contracts';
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

export function ReportsPage(): React.JSX.Element {
  const [tier, setTier] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [targetType, setTargetType] = useState<string>('');

  const query = useQuery({
    queryKey: ['admin', 'reports', tier, status, targetType],
    queryFn: () =>
      adminApi.listReports({
        tier: tier || undefined,
        status: status || undefined,
        targetType: targetType || undefined,
      }),
  });

  return (
    <div>
      <PageHeader
        title="Report Management"
        subtitle="Prioritized moderation queue sorted by P0 safety tier and unresolved cases."
        actions={
          <Link
            to="/incidents"
            className="px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--error-container)', color: 'var(--on-error-container)' }}
          >
            <AdminIcon name="health_and_safety" />
            P0 Incident Desk
          </Link>
        }
      />

      <div className="card-surface p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['', 'P0', 'P1', 'P2'].map((t) => (
            <button
              key={t || 'ALL'}
              type="button"
              onClick={() => setTier(t)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border"
              style={
                tier === t
                  ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)', borderColor: 'var(--primary)' }
                  : { backgroundColor: 'var(--surface-low)', color: 'var(--on-surface-variant)', borderColor: 'var(--outline-variant)' }
              }
            >
              {t ? `Tier ${t}` : 'All Tiers'}
            </button>
          ))}
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-1.5 rounded-full text-xs border"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="ACTION_TAKEN">Action Taken</option>
          <option value="CLOSED_NO_VIOLATION">Closed (No Violation)</option>
        </select>

        <select
          value={targetType}
          onChange={(e) => setTargetType(e.target.value)}
          className="px-3 py-1.5 rounded-full text-xs border"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        >
          <option value="">All Target Types</option>
          <option value="ACTIVITY">Activity</option>
          <option value="USER">User</option>
          <option value="MESSAGE">Message</option>
          <option value="COMMUNITY">Community</option>
        </select>
      </div>

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading reports queue...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard
          icon="flag"
          title="No reports matching filter"
          message="Safety & community reports appear here in strict P0 -> P2 SLA order."
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">Case / Reason</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Reported By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Filed (IST)</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((rpt) => (
                <tr key={rpt.id} className="hover:opacity-90">
                  <td className="px-4 py-3">
                    <p className="font-mono-code text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                      #{rpt.id.slice(0, 8).toUpperCase()}
                    </p>
                    <p className="font-semibold">{rpt.reason}</p>
                    {rpt.details ? (
                      <p className="text-xs truncate max-w-xs" style={{ color: 'var(--on-surface-variant)' }}>
                        {rpt.details}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={rpt.severityTier} tone={toneForStatus(rpt.severityTier)} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={rpt.targetType} tone="neutral" />
                    {rpt.reportedUserName ? (
                      <p className="text-xs mt-1">{rpt.reportedUserName}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {rpt.reporterName ?? 'Anonymous / Deleted'}
                    <p className="text-[11px]" style={{ color: 'var(--on-surface-variant)' }}>
                      {rpt.attachmentsCount} evidence · {rpt.notesCount} notes
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={rpt.status} tone={toneForStatus(rpt.status)} />
                  </td>
                  <td className="px-4 py-3 text-xs font-mono-code">
                    {formatIstDateTime(rpt.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/reports/${rpt.id}`}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1"
                      style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                    >
                      Inspect Case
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

export function ReportDetailPage(): React.JSX.Element {
  const { id = '' } = useParams();
  const qc = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['admin', 'reports', 'detail', id],
    queryFn: () => adminApi.getReportDetail(id),
    enabled: Boolean(id),
  });

  const [noteInput, setNoteInput] = useState('');
  const [decision, setDecision] = useState<ModerationResolveDecision>('WARNING');
  const [reason, setReason] = useState('');
  const [reporterNote, setReporterNote] = useState(
    'Thank you for reporting. Our moderation team reviewed this case and took appropriate action.',
  );
  const [suspendHours, setSuspendHours] = useState(168);
  const [feedback, setFeedback] = useState<string | null>(null);

  const addNoteMutation = useMutation({
    mutationFn: (text: string) => adminApi.addReportNote(id, text),
    onSuccess: () => {
      setNoteInput('');
      setFeedback('Internal moderation note recorded.');
      void qc.invalidateQueries({ queryKey: ['admin', 'reports', 'detail', id] });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: () =>
      adminApi.resolveReport(id, {
        decision,
        reason: reason.trim(),
        resolutionNoteForReporter: reporterNote.trim(),
        suspensionHours: decision === 'SUSPEND_USER' ? suspendHours : undefined,
      }),
    onSuccess: () => {
      setFeedback('Moderation decision applied and audit logged.');
      void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => {
      setFeedback(err instanceof Error ? err.message : 'Unable to resolve case.');
    },
  });

  const rpt = detailQuery.data;

  return (
    <div>
      <PageHeader
        title={rpt ? `Case #${rpt.id.slice(0, 8).toUpperCase()}` : 'Report Case Inspection'}
        subtitle="Immutable evidence snapshot, attached screenshots, internal moderator notes, and enforcement actions."
        actions={
          <Link
            to="/reports"
            className="px-4 py-2 rounded-full text-sm font-medium border"
            style={{ borderColor: 'var(--outline-variant)' }}
          >
            ← Back to Queue
          </Link>
        }
      />

      {feedback ? (
        <div
          className="mb-4 p-3 rounded-xl text-sm border"
          style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)', borderColor: 'var(--secondary)' }}
        >
          {feedback}
        </div>
      ) : null}

      {detailQuery.isLoading || !rpt ? (
        <div className="card-surface p-8 text-sm">Loading report dossier...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge label={rpt.severityTier} tone={toneForStatus(rpt.severityTier)} />
                  <StatusBadge label={rpt.targetType} tone="neutral" />
                  <StatusBadge label={rpt.status} tone={toneForStatus(rpt.status)} />
                </div>
                <span className="font-mono-code text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                  Filed {formatIstDateTime(rpt.createdAt)}
                </span>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold">{rpt.reason}</h2>
                <p className="text-sm mt-1" style={{ color: 'var(--on-surface-variant)' }}>
                  {rpt.details || 'No additional written details submitted by reporter.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Reporter</p>
                  <p className="font-semibold mt-0.5">{rpt.reporterName ?? 'Anonymous'}</p>
                </div>
                <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-low)' }}>
                  <p style={{ color: 'var(--on-surface-variant)' }}>Reported Account</p>
                  {rpt.reportedUserId ? (
                    <Link
                      to={`/users/${rpt.reportedUserId}`}
                      className="font-semibold mt-0.5 block underline"
                      style={{ color: 'var(--primary)' }}
                    >
                      {rpt.reportedUserName ?? rpt.reportedUserId} →
                    </Link>
                  ) : (
                    <p className="font-semibold mt-0.5">Target ID: {rpt.targetId}</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--on-surface-variant)' }}>
                  Immutable Evidence Snapshot
                </p>
                <pre
                  className="p-3 rounded-xl text-xs font-mono-code overflow-x-auto border"
                  style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                >
                  {JSON.stringify(rpt.evidenceSnapshot, null, 2)}
                </pre>
              </div>

              {rpt.attachments.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--on-surface-variant)' }}>
                    Reporter Evidence Images ({rpt.attachments.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {rpt.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border"
                        style={{ borderColor: 'var(--outline-variant)' }}
                      >
                        <img src={att.url} alt="Report evidence" className="w-full h-36 object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="card-surface p-6 space-y-4">
              <h3 className="font-display text-base font-semibold">
                Internal Case Notes ({rpt.notes.length})
              </h3>
              <div className="space-y-3">
                {rpt.notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl border"
                    style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold">{n.authorName ?? n.authorModeratorId}</span>
                      <span className="font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                        {formatIstDateTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm">{n.note}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (noteInput.trim().length >= 2) addNoteMutation.mutate(noteInput.trim());
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an internal investigation note..."
                  className="flex-1 px-3.5 py-2 rounded-xl border text-sm"
                  style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                />
                <button
                  type="submit"
                  disabled={addNoteMutation.isPending || noteInput.trim().length < 2}
                  className="px-4 py-2 rounded-full text-sm font-semibold"
                  style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                >
                  Save Note
                </button>
              </form>
            </div>
          </div>

          <div className="space-y-6">
            <div className="card-surface p-6 space-y-4">
              <h3 className="font-display text-base font-semibold">Moderation Decision</h3>
              {!['SUBMITTED', 'UNDER_REVIEW'].includes(rpt.status) ? (
                <div className="p-3 rounded-xl text-sm" style={{ backgroundColor: 'var(--surface-low)' }}>
                  Case already closed with status <strong>{rpt.status}</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold">Enforcement Action</label>
                  <select
                    value={decision}
                    onChange={(e) => setDecision(e.target.value as ModerationResolveDecision)}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                  >
                    <option value="WARNING">Issue Formal Warning</option>
                    <option value="SUSPEND_USER">Suspend Account</option>
                    <option value="BAN_USER">Permanent Ban</option>
                    {rpt.targetType === 'ACTIVITY' ? (
                      <>
                        <option value="HIDE_ACTIVITY">Pause Activity Visibility</option>
                        <option value="CANCEL_ACTIVITY">Takedown &amp; Cancel Activity</option>
                      </>
                    ) : null}
                    <option value="DISMISS">Dismiss (No Violation)</option>
                  </select>

                  {decision === 'SUSPEND_USER' ? (
                    <div>
                      <label className="block text-xs font-semibold mb-1">Duration (hours)</label>
                      <select
                        value={suspendHours}
                        onChange={(e) => setSuspendHours(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                      >
                        <option value={24}>24 hours</option>
                        <option value={72}>3 days (72 hours)</option>
                        <option value={168}>7 days (168 hours)</option>
                        <option value={720}>30 days (720 hours)</option>
                      </select>
                    </div>
                  ) : null}

                  <div>
                    <label className="block text-xs font-semibold mb-1">Internal Audit Reason</label>
                    <textarea
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Specific guideline violated or verification finding..."
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                      style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Note for Reporter</label>
                    <textarea
                      rows={2}
                      value={reporterNote}
                      onChange={(e) => setReporterNote(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                      style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={resolveMutation.isPending || reason.trim().length < 5}
                    onClick={() => resolveMutation.mutate()}
                    className="w-full py-2.5 rounded-full text-sm font-semibold disabled:opacity-50"
                    style={{ backgroundColor: 'var(--error)', color: '#ffffff' }}
                  >
                    {resolveMutation.isPending ? 'Applying Decision...' : 'Confirm & Resolve Case'}
                  </button>
                </div>
              )}
            </div>

            <div className="card-surface p-6 space-y-3">
              <h3 className="font-display text-base font-semibold">
                Action Log ({rpt.actions.length})
              </h3>
              {rpt.actions.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                  No enforcement actions recorded yet.
                </p>
              ) : (
                rpt.actions.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl text-xs space-y-1" style={{ backgroundColor: 'var(--surface-low)' }}>
                    <div className="flex items-center justify-between">
                      <StatusBadge label={a.actionType} tone="primary" />
                      <span className="font-mono-code">{formatIstDateTime(a.createdAt)}</span>
                    </div>
                    <p>{a.reason}</p>
                    <p style={{ color: 'var(--on-surface-variant)' }}>By {a.actorName ?? 'Moderator'}</p>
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

export function IncidentsPage(): React.JSX.Element {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['admin', 'reports', 'p0-incidents'],
    queryFn: () => adminApi.listReports({ tier: 'P0' }),
  });

  const [refundModalReportId, setRefundModalReportId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState(
    'Urgent safety takedown: request full ticket refunds for attendees.',
  );
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const refundMutation = useMutation({
    mutationFn: () =>
      adminApi.bulkRefundIncident(refundModalReportId ?? '', { reason: refundReason.trim() }),
    onSuccess: (res) => {
      setRefundModalReportId(null);
      setBannerMsg(
        `Emergency takedown applied. Refunds processed: ${res.refundProcessedCount}; pending with Razorpay: ${res.refundPendingCount}; failed to request: ${res.refundFailedCount}. Total processed/requested: INR ${res.refundAmountInr}.`,
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => {
      setBannerMsg(err instanceof Error ? err.message : 'Bulk refund trigger failed.');
    },
  });

  return (
    <div>
      <PageHeader
        title="P0 Safety Incident Management"
        subtitle="Immediate escalation queue for urgent user incidents, private venue violations, and provider-backed emergency ticket refunds."
      />

      {bannerMsg ? (
        <div
          className="mb-4 p-3 rounded-xl text-sm border"
          style={{ backgroundColor: 'var(--success-container)', color: 'var(--success)', borderColor: 'var(--success)' }}
        >
          {bannerMsg}
        </div>
      ) : null}

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading P0 incidents...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard
          icon="health_and_safety"
          title="No P0 safety incidents"
          message="All urgent Pune P0 safety escalations are cleared."
        />
      ) : (
        <div className="space-y-4">
          {(query.data ?? []).map((inc) => (
            <div key={inc.id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge label="P0 CRITICAL" tone="error" />
                  <StatusBadge label={inc.status} tone={toneForStatus(inc.status)} />
                  <span className="font-mono-code text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                    #{inc.id.slice(0, 8).toUpperCase()}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold">
                  {inc.reason} · Target {inc.targetType}
                </h3>
                <p className="text-sm" style={{ color: 'var(--on-surface-variant)' }}>
                  {inc.details || 'Submitted via emergency safety incident reporter.'}
                </p>
                <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                  Filed {formatIstDateTime(inc.createdAt)} · Reporter: {inc.reporterName ?? 'Member'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/reports/${inc.id}`}
                  className="px-4 py-2 rounded-full text-xs font-semibold border"
                  style={{ borderColor: 'var(--outline-variant)' }}
                >
                  Open Case Dossier
                </Link>
                {inc.status !== 'ACTION_TAKEN' ? (
                  <button
                    type="button"
                    onClick={() => setRefundModalReportId(inc.id)}
                    className="px-4 py-2 rounded-full text-xs font-semibold"
                    style={{ backgroundColor: 'var(--error)', color: '#fff' }}
                  >
                    Takedown &amp; Issue Full Refunds
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminModal
        open={Boolean(refundModalReportId)}
        title="Confirm P0 Bulk Refund & Takedown"
        onClose={() => setRefundModalReportId(null)}
      >
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--on-surface-variant)' }}>
            This marks any confirmed paid bookings on the reported activity as REFUNDED at 100%, pauses/cancels the listing immediately, and logs an immutable admin audit entry.
          </p>
          <textarea
            rows={3}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRefundModalReportId(null)}
              className="px-4 py-2 rounded-full text-sm border"
              style={{ borderColor: 'var(--outline-variant)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={refundMutation.isPending || refundReason.trim().length < 4}
              onClick={() => refundMutation.mutate()}
              className="px-4 py-2 rounded-full text-sm font-semibold"
              style={{ backgroundColor: 'var(--error)', color: '#fff' }}
            >
              {refundMutation.isPending ? 'Processing Refunds...' : 'Execute Bulk Refund'}
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
