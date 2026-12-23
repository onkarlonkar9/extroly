import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../lib/adminApi';
import {
  AdminModal,
  EmptyCard,
  PageHeader,
  StatusBadge,
  formatIstDateTime,
  toneForStatus,
} from '../components/AdminUi';

export function HostsPage(): React.JSX.Element {
  const qc = useQueryClient();
  const hostsQuery = useQuery({
    queryKey: ['admin', 'users', 'hosts'],
    queryFn: () => adminApi.listUsers({ onlyHosts: true }),
  });
  const payoutsQuery = useQuery({
    queryKey: ['admin', 'payouts'],
    queryFn: () => adminApi.listPayouts(),
  });

  const [settleId, setSettleId] = useState<string | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const settleMutation = useMutation({
    mutationFn: () => adminApi.settlePayout(settleId ?? '', utrInput.trim()),
    onSuccess: (res) => {
      setSettleId(null);
      setUtrInput('');
      setNotice(`Payout settled successfully (UTR: ${res.referenceUtr}).`);
      void qc.invalidateQueries({ queryKey: ['admin', 'payouts'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'analytics', 'revenue'] });
    },
    onError: (err) => {
      setNotice(err instanceof Error ? err.message : 'Unable to settle payout.');
    },
  });

  const verifyPayoutMutation = useMutation({
    mutationFn: (payoutAccountId: string) => adminApi.verifyPayoutAccount(payoutAccountId),
    onSuccess: () => {
      setNotice('UPI destination verified. Confirm the recipient details before making a transfer.');
      void qc.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    },
    onError: (err) => {
      setNotice(err instanceof Error ? err.message : 'Unable to verify payout destination.');
    },
  });

  return (
    <div>
      <PageHeader
        title="Host Management & Payout Settlements"
        subtitle="Audit Pune experience organizers, verified host badges, and settle pending host payouts."
        actions={
          <Link
            to="/verifications/users?type=HOST_VERIFICATION"
            className="px-4 py-2 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            Host KYC Queue
          </Link>
        }
      />

      {notice ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--success-container)', color: 'var(--success)', borderColor: 'var(--success)' }}>
          {notice}
        </div>
      ) : null}

      <div className="space-y-6">
        <div className="card-surface overflow-x-auto">
          <div className="p-4 border-b" style={{ borderColor: 'var(--outline-variant)' }}>
            <h2 className="font-display text-base font-semibold">
              Host Payout Settlement Requests ({payoutsQuery.data?.length ?? 0})
            </h2>
          </div>
          {(payoutsQuery.data ?? []).length === 0 ? (
            <div className="p-6 text-sm" style={{ color: 'var(--on-surface-variant)' }}>
              No host payout requests in the queue yet.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <tr>
                  <th className="px-4 py-3">Host</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Net Payout</th>
                  <th className="px-4 py-3">Status / UTR</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
                {(payoutsQuery.data ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <Link to={`/users/${p.hostUserId}`} className="font-semibold underline" style={{ color: 'var(--primary)' }}>
                        {p.hostName}
                      </Link>
                      <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                        {p.hostEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono-code">
                      {p.method === 'UPI'
                        ? `${p.upiId ?? 'UPI'}${p.payoutAccountVerified ? ' · verified' : ' · unverified'}`
                        : p.bankAccountLast4
                          ? `•••• ${p.bankAccountLast4} (${p.bankIfsc})`
                          : 'Default account'}
                    </td>
                    <td className="px-4 py-3 font-mono-code text-xs font-semibold">
                      ₹{p.netAmountInr} (fee ₹{p.platformFeeInr})
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={p.status} tone={toneForStatus(p.status)} />
                      {p.referenceUtr ? (
                        <p className="text-[11px] font-mono-code mt-1">{p.referenceUtr}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status !== 'SETTLED' && p.method === 'UPI' && p.payoutAccountId && !p.payoutAccountVerified ? (
                        <button
                          type="button"
                          disabled={verifyPayoutMutation.isPending}
                          onClick={() => {
                            if (p.payoutAccountId) verifyPayoutMutation.mutate(p.payoutAccountId);
                          }}
                          className="px-3 py-1.5 rounded-full text-xs font-semibold"
                          style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                        >
                          Verify UPI
                        </button>
                      ) : p.method === 'UPI' && p.payoutAccountVerified && p.status !== 'SETTLED' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSettleId(p.id);
                            setUtrInput('');
                          }}
                          className="px-3 py-1.5 rounded-full text-xs font-semibold"
                          style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                        >
                          Record Transfer
                        </button>
                      ) : p.method === 'BANK_ACCOUNT' ? (
                        <span className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>Bank payout unavailable</span>
                      ) : (
                        <span className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                          {p.status === 'SETTLED' ? formatIstDateTime(p.settledAt) : 'No verified UPI destination'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card-surface overflow-x-auto">
          <div className="p-4 border-b" style={{ borderColor: 'var(--outline-variant)' }}>
            <h2 className="font-display text-base font-semibold">
              Verified &amp; Active Pune Hosts ({hostsQuery.data?.length ?? 0})
            </h2>
          </div>
          {(hostsQuery.data ?? []).length === 0 ? (
            <EmptyCard icon="workspace_premium" title="No hosts found" message="Active organizers appear once they complete hosted sessions." />
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <tr>
                  <th className="px-4 py-3">Host</th>
                  <th className="px-4 py-3">Neighborhood</th>
                  <th className="px-4 py-3">Hosted Plans</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Badges</th>
                  <th className="px-4 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
                {(hostsQuery.data ?? []).map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{h.displayName}</p>
                      <p className="text-xs font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                        {h.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">{h.neighborhoodName ?? 'Pune'}</td>
                    <td className="px-4 py-3 font-mono-code text-xs">{h.hostedCompletedCount}</td>
                    <td className="px-4 py-3 font-mono-code text-xs">
                      {h.ratingAvg !== null ? `${h.ratingAvg.toFixed(1)} ★` : 'New'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {h.verifiedHostBadge ? <StatusBadge label="Verified Host" tone="success" /> : null}
                        <StatusBadge label={h.status} tone={toneForStatus(h.status)} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/users/${h.id}`}
                        className="px-3 py-1.5 rounded-full text-xs border"
                        style={{ borderColor: 'var(--outline-variant)' }}
                      >
                        Dossier →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <AdminModal open={Boolean(settleId)} title="Record completed UPI transfer" onClose={() => setSettleId(null)}>
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--on-surface-variant)' }}>
            Transfer the payout to the verified UPI ID first, then enter the actual bank or UPI reference. This action only records a completed transfer.
          </p>
          <input
            type="text"
            value={utrInput}
            onChange={(e) => setUtrInput(e.target.value)}
            placeholder="Actual transfer reference / UTR"
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono-code"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSettleId(null)}
              className="px-4 py-2 rounded-full text-sm border"
              style={{ borderColor: 'var(--outline-variant)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={settleMutation.isPending || utrInput.trim().length < 4}
              onClick={() => settleMutation.mutate()}
              className="px-4 py-2 rounded-full text-sm font-semibold"
              style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
            >
              Confirm Settlement
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}

export function VerificationsQueuePage(): React.JSX.Element {
  const qc = useQueryClient();
  const [status, setStatus] = useState('PENDING');
  const [type, setType] = useState('');

  const query = useQuery({
    queryKey: ['admin', 'verifications', status, type],
    queryFn: () =>
      adminApi.listVerifications({
        status: status || undefined,
        type: type || undefined,
      }),
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision, rejectionReason }: { id: string; decision: 'APPROVED' | 'REJECTED'; rejectionReason?: string }) =>
      adminApi.decideVerification(id, { decision, rejectionReason }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Identity & Host Verification Queue"
        subtitle="Review KYC submissions, inspect uploaded masked documents, and issue verified badges."
      />

      <div className="card-surface p-4 mb-5 flex flex-wrap gap-3">
        {['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', ''].map((s) => (
          <button
            key={s || 'ALL'}
            type="button"
            onClick={() => setStatus(s)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold border"
            style={
              status === s
                ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)', borderColor: 'var(--primary)' }
                : { backgroundColor: 'var(--surface-low)', color: 'var(--on-surface-variant)', borderColor: 'var(--outline-variant)' }
            }
          >
            {s || 'All Statuses'}
          </button>
        ))}

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-3 py-1.5 rounded-full text-xs border"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        >
          <option value="">All Verification Types</option>
          <option value="IDENTITY_KYC">Identity KYC</option>
          <option value="HOST_VERIFICATION">Host Verification</option>
        </select>
      </div>

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading verifications...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="verified_user" title="Verification queue clear" message="No KYC requests match this filter." />
      ) : (
        <div className="space-y-3">
          {(query.data ?? []).map((v) => (
            <div key={v.id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge label={v.verificationType.replace('_', ' ')} tone="primary" />
                  <StatusBadge label={v.status} tone={toneForStatus(v.status)} />
                  <span className="font-mono-code text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                    {v.documentType} ••••{v.documentLast4}
                  </span>
                </div>
                <p className="font-semibold">
                  {v.userDisplayName ?? v.userId} · {v.userEmail}
                </p>
                {v.notes ? (
                  <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                    Note: {v.notes}
                  </p>
                ) : null}
                <p className="text-[11px] font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
                  Submitted {formatIstDateTime(v.submittedAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/verifications/hosts/${v.id}`}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                  style={{ borderColor: 'var(--outline-variant)' }}
                >
                  Review Docs
                </Link>
                {v.status === 'PENDING' || v.status === 'UNDER_REVIEW' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => decideMutation.mutate({ id: v.id, decision: 'APPROVED' })}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: 'var(--success)', color: '#fff' }}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideMutation.mutate({
                          id: v.id,
                          decision: 'REJECTED',
                          rejectionReason: 'Document or selfie did not match clearly. Please resubmit.',
                        })
                      }
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: 'var(--error-container)', color: 'var(--on-error-container)' }}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HostVerificationDetailPage(): React.JSX.Element {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const listQuery = useQuery({
    queryKey: ['admin', 'verifications', 'all'],
    queryFn: () => adminApi.listVerifications({}),
  });
  const item = (listQuery.data ?? []).find((v) => v.id === id);

  const [rejectionReason, setRejectionReason] = useState(
    'Uploaded document photo was blurry or masked last-4 digits mismatched.',
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const decideMutation = useMutation({
    mutationFn: (decision: 'APPROVED' | 'REJECTED') =>
      adminApi.decideVerification(id, {
        decision,
        rejectionReason: decision === 'REJECTED' ? rejectionReason.trim() : undefined,
      }),
    onSuccess: (res) => {
      setFeedback(`Verification updated to ${res.status}.`);
      void qc.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => {
      setFeedback(err instanceof Error ? err.message : 'Unable to save decision.');
    },
  });

  return (
    <div>
      <PageHeader
        title={item ? `Host Verification · ${item.userDisplayName ?? item.userId}` : 'Verification Review'}
        subtitle="Inspect document attachment & selfie side-by-side before granting Verified Host credentials."
        actions={
          <Link
            to="/verifications/users"
            className="px-4 py-2 rounded-full text-sm border"
            style={{ borderColor: 'var(--outline-variant)' }}
          >
            ← Back to Queue
          </Link>
        }
      />

      {feedback ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)', borderColor: 'var(--secondary)' }}>
          {feedback}
        </div>
      ) : null}

      {listQuery.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading verification packet...</div>
      ) : !item ? (
        <EmptyCard icon="verified_user" title="Verification record not found" message="Check the main verification queue." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StatusBadge label={item.verificationType.replace('_', ' ')} tone="primary" />
                <StatusBadge label={item.status} tone={toneForStatus(item.status)} />
              </div>
              <span className="font-mono-code text-xs">
                {item.documentType} ••••{item.documentLast4}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-3 rounded-xl border space-y-2" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <p className="text-xs font-semibold">Masked ID Document Photo</p>
                {item.documentUrl ? (
                  <img src={item.documentUrl} alt="Submitted KYC document" className="w-full h-56 object-cover rounded-lg" />
                ) : (
                  <p className="text-xs py-12 text-center" style={{ color: 'var(--on-surface-variant)' }}>
                    No document photo attached
                  </p>
                )}
              </div>
              <div className="p-3 rounded-xl border space-y-2" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <p className="text-xs font-semibold">Host Live Selfie Photo</p>
                {item.selfieUrl ? (
                  <img src={item.selfieUrl} alt="Submitted KYC selfie" className="w-full h-56 object-cover rounded-lg" />
                ) : (
                  <p className="text-xs py-12 text-center" style={{ color: 'var(--on-surface-variant)' }}>
                    No selfie photo attached
                  </p>
                )}
              </div>
            </div>

            {item.notes ? (
              <div className="p-3 rounded-xl text-sm" style={{ backgroundColor: 'var(--surface-low)' }}>
                <p className="text-xs font-semibold mb-1" style={{ color: 'var(--on-surface-variant)' }}>
                  Applicant Context
                </p>
                <p>{item.notes}</p>
              </div>
            ) : null}
          </div>

          <div className="card-surface p-6 space-y-4 h-fit">
            <h3 className="font-display text-base font-semibold">Approval Decision</h3>
            <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
              Approving unlocks <code>verified_host_badge</code> / <code>is_verified_identity</code> on the user&apos;s Pune profile.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Reason shown if rejecting / requesting new docs..."
              className="w-full px-3 py-2 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            />
            <button
              type="button"
              disabled={decideMutation.isPending}
              onClick={() => decideMutation.mutate('APPROVED')}
              className="w-full py-2.5 rounded-full text-sm font-semibold"
              style={{ backgroundColor: 'var(--success)', color: '#fff' }}
            >
              Approve Host / Identity
            </button>
            <button
              type="button"
              disabled={decideMutation.isPending || rejectionReason.trim().length < 4}
              onClick={() => decideMutation.mutate('REJECTED')}
              className="w-full py-2.5 rounded-full text-sm font-semibold"
              style={{ backgroundColor: 'var(--error-container)', color: 'var(--on-error-container)' }}
            >
              Reject &amp; Request Docs
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
