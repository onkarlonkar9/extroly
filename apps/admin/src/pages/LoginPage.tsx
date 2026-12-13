import React, { useState } from 'react';
import { adminApi } from '../lib/adminApi';
import { setStoredSession } from '../lib/api';
import { AdminIcon } from '../components/AdminUi';
import type { AuthSessionResponse } from '@extroly/contracts';

export function LoginPage({
  onLoggedIn,
}: {
  onLoggedIn: (session: AuthSessionResponse) => void;
}): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your operator email and password.');
      return;
    }
    setLoading(true);
    try {
      const session = await adminApi.login(email.trim().toLowerCase(), password);
      if (session.user.role !== 'ADMIN' && session.user.role !== 'MODERATOR') {
        await adminApi.logout(session.refreshToken).catch(() => undefined);
        setError(
          `Account role "${session.user.role}" does not have Admin or Moderator console access.`,
        );
        return;
      }
      setStoredSession(session, keepSignedIn);
      onLoggedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="card-surface w-full max-w-md p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <AdminIcon name="shield_person" className="text-[24px]" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold" style={{ color: 'var(--on-surface)' }}>
              EXTROLY Operator Sign In
            </h1>
            <p className="text-xs" style={{ color: 'var(--on-surface-variant)' }}>
              Internal Pune Operations &amp; Trust Console
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <div
              className="p-3 rounded-xl text-sm border"
              style={{
                backgroundColor: 'var(--error-container)',
                color: 'var(--on-error-container)',
                borderColor: 'var(--error)',
              }}
            >
              {error}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--on-surface)' }}>
              Operator Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ops@extroly.in"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--surface-low)',
                borderColor: 'var(--outline-variant)',
                color: 'var(--on-surface)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--on-surface)' }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--surface-low)',
                borderColor: 'var(--outline-variant)',
                color: 'var(--on-surface)',
              }}
            />
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={keepSignedIn}
              onChange={(e) => setKeepSignedIn(e.target.checked)}
              className="rounded"
            />
            <span style={{ color: 'var(--on-surface-variant)' }}>Keep me signed in on this browser</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-full font-semibold text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
            style={{ backgroundColor: 'var(--primary-container)', color: '#ffffff' }}
          >
            <AdminIcon name="lock_open" />
            {loading ? 'Verifying Credentials...' : 'Sign In to Admin Console'}
          </button>
        </form>
      </div>
    </div>
  );
}
