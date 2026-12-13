import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AnnouncementAudience, SupportTicketStatus } from '@extroly/contracts';
import { adminApi } from '../lib/adminApi';
import {
  EmptyCard,
  PageHeader,
  StatusBadge,
  formatIstDateTime,
  toneForStatus,
} from '../components/AdminUi';

export function NotificationsPage(): React.JSX.Element {
  const qc = useQueryClient();
  const announcementsQuery = useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: adminApi.listAnnouncements,
  });
  const ticketsQuery = useQuery({
    queryKey: ['admin', 'support-tickets'],
    queryFn: () => adminApi.listSupportTickets(),
  });

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('ALL');
  const [deepLinkPath, setDeepLinkPath] = useState('/(tabs)/explore');
  const [notice, setNotice] = useState<string | null>(null);

  const sendMutation = useMutation({
    mutationFn: () =>
      adminApi.broadcastAnnouncement({
        title: title.trim(),
        body: body.trim(),
        targetAudience: audience,
        deepLinkPath: deepLinkPath.trim() || undefined,
      }),
    onSuccess: (res) => {
      setTitle('');
      setBody('');
      setNotice(`Broadcast delivered to ${res.recipientsCount} members.`);
      void qc.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : 'Broadcast failed.'),
  });

  const ticketMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SupportTicketStatus }) =>
      adminApi.updateSupportTicket(id, {
        status,
        resolutionNote: status === 'RESOLVED' ? 'Resolved by Pune Operations desk.' : undefined,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'support-tickets'] }),
  });

  return (
    <div>
      <PageHeader
        title="Notification Broadcasts & Support Queue"
        subtitle="Send targeted platform announcements to Pune cohorts and resolve member support tickets."
      />

      {notice ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--success-container)', color: 'var(--success)', borderColor: 'var(--success)' }}>
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="card-surface p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Broadcast Announcement</h2>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement headline (e.g., Weekend Koregaon Park Walk)"
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Push / inbox message body..."
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
              className="px-3 py-2 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            >
              <option value="ALL">All Active Members</option>
              <option value="HOSTS">Active Hosts</option>
              <option value="PUNE_EAST">Pune East</option>
              <option value="PUNE_WEST">Pune West</option>
              <option value="NEW_USERS">New Members (14d)</option>
            </select>
            <input
              type="text"
              value={deepLinkPath}
              onChange={(e) => setDeepLinkPath(e.target.value)}
              placeholder="Deep link path"
              className="px-3 py-2 rounded-xl border text-xs font-mono-code"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            />
          </div>
          <button
            type="button"
            disabled={sendMutation.isPending || title.trim().length < 2 || body.trim().length < 5}
            onClick={() => sendMutation.mutate()}
            className="w-full py-2.5 rounded-full text-sm font-semibold disabled:opacity-50"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            {sendMutation.isPending ? 'Broadcasting...' : 'Broadcast Announcement'}
          </button>
        </div>

        <div className="card-surface p-6 space-y-3">
          <h2 className="font-display text-base font-semibold">
            Past Announcements ({announcementsQuery.data?.length ?? 0})
          </h2>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {(announcementsQuery.data ?? []).map((a) => (
              <div key={a.id} className="p-3 rounded-xl text-xs space-y-1" style={{ backgroundColor: 'var(--surface-low)' }}>
                <div className="flex items-center justify-between">
                  <StatusBadge label={a.targetAudience} tone="secondary" />
                  <span className="font-mono-code">{a.recipientsCount} recipients</span>
                </div>
                <p className="font-semibold text-sm">{a.title}</p>
                <p style={{ color: 'var(--on-surface-variant)' }}>{a.body}</p>
                <p className="font-mono-code text-[11px]" style={{ color: 'var(--on-surface-variant)' }}>
                  {formatIstDateTime(a.sentAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-surface p-6 space-y-4">
        <h2 className="font-display text-base font-semibold">
          Member Support Tickets ({ticketsQuery.data?.length ?? 0})
        </h2>
        {(ticketsQuery.data ?? []).length === 0 ? (
          <EmptyCard icon="support_agent" title="Inbox clear" message="No support tickets awaiting response." />
        ) : (
          <div className="space-y-3">
            {(ticketsQuery.data ?? []).map((t) => (
              <div key={t.id} className="p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge label={t.category} tone="neutral" />
                    <StatusBadge label={t.status} tone={toneForStatus(t.status)} />
                    <span className="text-xs font-mono-code">{formatIstDateTime(t.createdAt)}</span>
                  </div>
                  <p className="font-semibold text-sm">{t.subject}</p>
                  <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
                    {t.userDisplayName} ({t.userEmail}) — {t.message}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  {t.status !== 'RESOLVED' ? (
                    <button
                      type="button"
                      onClick={() => ticketMutation.mutate({ id: t.id, status: 'RESOLVED' })}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: 'var(--success)', color: '#fff' }}
                    >
                      Mark Resolved
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AuditLogsPage(): React.JSX.Element {
  const [q, setQ] = useState('');
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', q],
    queryFn: () => adminApi.listAuditLogs(q || undefined),
  });

  return (
    <div>
      <PageHeader
        title="Immutable Admin Audit Logs"
        subtitle="Append-only security trail capturing all operator moderation, payout, and configuration actions."
      />

      <div className="card-surface p-4 mb-5">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search action, resource type, or operator name..."
          className="w-full px-3.5 py-2 rounded-full border text-sm"
          style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
        />
      </div>

      {query.isLoading ? (
        <div className="card-surface p-8 text-sm">Loading audit logs...</div>
      ) : (query.data ?? []).length === 0 ? (
        <EmptyCard icon="receipt_long" title="No audit events" message="Actions appear chronologically once performed." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b" style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}>
              <tr>
                <th className="px-4 py-3">Timestamp (IST)</th>
                <th className="px-4 py-3">Operator</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--outline-variant)' }}>
              {(query.data ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono-code text-xs whitespace-nowrap">
                    {formatIstDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-xs">{log.adminName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={log.action} tone="primary" />
                  </td>
                  <td className="px-4 py-3 font-mono-code text-xs">
                    {log.resourceType}
                    {log.resourceId ? ` · ${log.resourceId.slice(0, 8)}` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono-code text-[11px] max-w-md truncate">
                    {JSON.stringify(log.metadata)}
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

export function SystemSettingsPage(): React.JSX.Element {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.listSettings });

  const [newKey, setNewKey] = useState('maintenance_mode');
  const [newValueJson, setNewValueJson] = useState('false');
  const [feedback, setFeedback] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: ({ key, valueJson }: { key: string; valueJson: unknown }) =>
      adminApi.updateSetting({ key, valueJson }),
    onSuccess: (res) => {
      setFeedback(`Updated setting "${res.key}" and logged in audit trail.`);
      void qc.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : 'Setting update failed.'),
  });

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed: unknown = JSON.parse(newValueJson);
      updateMutation.mutate({ key: newKey.trim(), valueJson: parsed });
    } catch {
      updateMutation.mutate({ key: newKey.trim(), valueJson: newValueJson.trim() });
    }
  };

  return (
    <div>
      <PageHeader
        title="Platform System Settings"
        subtitle="Feature gates, maintenance switches, fee rules, and city-wide configuration stored in platform_system_settings."
      />

      {feedback ? (
        <div className="mb-4 p-3 rounded-xl text-sm border" style={{ backgroundColor: 'var(--secondary-container)', color: 'var(--on-secondary-container)', borderColor: 'var(--secondary)' }}>
          {feedback}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-6 space-y-3">
          <h2 className="font-display text-base font-semibold">
            Active Flags &amp; Parameters ({query.data?.length ?? 0})
          </h2>
          {(query.data ?? []).map((s) => (
            <div
              key={s.key}
              className="p-4 rounded-xl border flex items-center justify-between gap-4"
              style={{ borderColor: 'var(--outline-variant)', backgroundColor: 'var(--surface-low)' }}
            >
              <div>
                <p className="font-mono-code text-sm font-bold">{s.key}</p>
                {s.description ? (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--on-surface-variant)' }}>
                    {s.description}
                  </p>
                ) : null}
                <p className="text-[11px] font-mono-code mt-1" style={{ color: 'var(--on-surface-variant)' }}>
                  Updated {formatIstDateTime(s.updatedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <code
                  className="px-3 py-1 rounded-full text-xs font-mono-code"
                  style={{ backgroundColor: 'var(--surface-lowest)', border: '1px solid var(--outline-variant)' }}
                >
                  {JSON.stringify(s.valueJson)}
                </code>
                {typeof s.valueJson === 'boolean' ? (
                  <button
                    type="button"
                    onClick={() => updateMutation.mutate({ key: s.key, valueJson: !s.valueJson })}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold"
                    style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
                  >
                    Toggle
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNewKey(s.key);
                      setNewValueJson(JSON.stringify(s.valueJson));
                    }}
                    className="px-3 py-1.5 rounded-full text-xs border"
                    style={{ borderColor: 'var(--outline-variant)' }}
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSaveCustom} className="card-surface p-6 space-y-4 h-fit">
          <h3 className="font-display text-base font-semibold">Upsert Setting Key</h3>
          <div>
            <label className="block text-xs font-semibold mb-1">Setting Key</label>
            <input
              type="text"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="maintenance_mode"
              className="w-full px-3 py-2 rounded-xl border text-sm font-mono-code"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">JSON Value</label>
            <input
              type="text"
              value={newValueJson}
              onChange={(e) => setNewValueJson(e.target.value)}
              placeholder="false or 500"
              className="w-full px-3 py-2 rounded-xl border text-sm font-mono-code"
              style={{ backgroundColor: 'var(--surface-low)', borderColor: 'var(--outline-variant)' }}
            />
          </div>
          <button
            type="submit"
            disabled={updateMutation.isPending || !newKey.trim()}
            className="w-full py-2.5 rounded-full text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary-container)', color: '#fff' }}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save System Setting'}
          </button>
        </form>
      </div>
    </div>
  );
}
