import React, { useEffect } from 'react';

export function AdminIcon({
  name,
  className = 'text-[18px]',
}: {
  name: string;
  className?: string;
}): React.JSX.Element {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

export type BadgeTone = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'neutral';

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}): React.JSX.Element {
  const styleMap: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
    primary: {
      bg: 'rgba(29, 78, 216, 0.12)',
      fg: 'var(--primary)',
      border: 'rgba(29, 78, 216, 0.25)',
    },
    secondary: {
      bg: 'var(--secondary-container)',
      fg: 'var(--on-secondary-container)',
      border: 'rgba(0, 103, 127, 0.22)',
    },
    success: {
      bg: 'var(--success-container)',
      fg: 'var(--success)',
      border: 'rgba(21, 128, 61, 0.25)',
    },
    warning: {
      bg: 'var(--warning-container)',
      fg: 'var(--warning)',
      border: 'rgba(154, 80, 0, 0.25)',
    },
    error: {
      bg: 'var(--error-container)',
      fg: 'var(--on-error-container)',
      border: 'rgba(186, 26, 26, 0.25)',
    },
    neutral: {
      bg: 'var(--surface-low)',
      fg: 'var(--on-surface-variant)',
      border: 'var(--outline-variant)',
    },
  };
  const colors = styleMap[tone];
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap"
      style={{
        backgroundColor: colors.bg,
        color: colors.fg,
        borderColor: colors.border,
      }}
    >
      {label}
    </span>
  );
}

export function toneForStatus(status: string): BadgeTone {
  const upper = status.toUpperCase();
  if (
    ['ACTIVE', 'PUBLISHED', 'CONFIRMED', 'APPROVED', 'SETTLED', 'ACTION_TAKEN', 'RESOLVED', 'VISIBLE'].includes(
      upper,
    )
  ) {
    return 'success';
  }
  if (['P0', 'BANNED', 'FAILED', 'REJECTED', 'CANCELLED', 'REMOVED', 'ARCHIVED'].includes(upper)) {
    return 'error';
  }
  if (
    ['PENDING', 'UNDER_REVIEW', 'SUBMITTED', 'SUSPENDED', 'PAUSED', 'FLAGGED', 'REFUNDED', 'PROCESSING', 'P1', 'OPEN'].includes(
      upper,
    )
  ) {
    return 'warning';
  }
  if (['ADMIN', 'MODERATOR', 'HOST_VERIFICATION', 'IN_PROGRESS'].includes(upper)) {
    return 'primary';
  }
  return 'neutral';
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: string;
  tone?: BadgeTone;
}): React.JSX.Element {
  const iconBg =
    tone === 'error'
      ? 'var(--error-container)'
      : tone === 'success'
        ? 'var(--success-container)'
        : tone === 'warning'
          ? 'var(--warning-container)'
          : 'var(--secondary-container)';
  const iconFg =
    tone === 'error'
      ? 'var(--error)'
      : tone === 'success'
        ? 'var(--success)'
        : tone === 'warning'
          ? 'var(--warning)'
          : 'var(--primary)';
  return (
    <div className="card-surface p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--on-surface-variant)' }}>
          {label}
        </p>
        <p className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--on-surface)' }}>
          {value}
        </p>
        {hint ? (
          <p className="text-xs mt-1.5" style={{ color: 'var(--on-surface-variant)' }}>
            {hint}
          </p>
        ) : null}
      </div>
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: iconBg, color: iconFg }}
      >
        <AdminIcon name={icon} className="text-[20px]" />
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--on-surface)' }}>
          {title}
        </h1>
        {subtitle ? (
          <p className="text-sm mt-1" style={{ color: 'var(--on-surface-variant)' }}>
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function MiniBarChart({
  data,
  valueSuffix = '',
  barColor = 'var(--primary-container)',
}: {
  data: Array<{ label: string; value: number }>;
  valueSuffix?: string;
  barColor?: string;
}): React.JSX.Element {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5 h-36 pt-4">
      {data.map((item) => {
        const pct = Math.max(6, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="flex-1 flex flex-col items-center gap-1.5 min-w-0 group">
            <span
              className="text-[10px] font-mono-code opacity-75 group-hover:opacity-100 truncate"
              style={{ color: 'var(--on-surface-variant)' }}
            >
              {item.value}
              {valueSuffix}
            </span>
            <div className="w-full flex-1 flex items-end">
              <div
                className="w-full rounded-t-md transition-all"
                style={{ height: `${pct}%`, backgroundColor: barColor }}
                title={`${item.label}: ${item.value}${valueSuffix}`}
              />
            </div>
            <span
              className="text-[10px] font-mono-code truncate max-w-full"
              style={{ color: 'var(--on-surface-variant)' }}
            >
              {item.label.slice(5)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function HorizontalBarRow({
  label,
  value,
  max,
  meta,
}: {
  label: string;
  value: number;
  max: number;
  meta?: string;
}): React.JSX.Element {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium" style={{ color: 'var(--on-surface)' }}>
          {label}
        </span>
        <span className="font-mono-code" style={{ color: 'var(--on-surface-variant)' }}>
          {meta ?? value}
        </span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-low)' }}>
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: 'var(--primary-container)' }}
        />
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}): React.JSX.Element | null {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="card-surface w-full max-w-lg p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--outline-variant)' }}>
          <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--on-surface)' }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:opacity-80"
            style={{ backgroundColor: 'var(--surface-low)', color: 'var(--on-surface)' }}
            aria-label="Close modal"
          >
            <AdminIcon name="close" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export function EmptyCard({
  icon,
  title,
  message,
}: {
  icon: string;
  title: string;
  message: string;
}): React.JSX.Element {
  return (
    <div className="card-surface p-10 text-center flex flex-col items-center gap-2">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center"
        style={{ backgroundColor: 'var(--surface-low)', color: 'var(--on-surface-variant)' }}
      >
        <AdminIcon name={icon} className="text-[24px]" />
      </div>
      <p className="font-display text-base font-semibold mt-1" style={{ color: 'var(--on-surface)' }}>
        {title}
      </p>
      <p className="text-sm max-w-md" style={{ color: 'var(--on-surface-variant)' }}>
        {message}
      </p>
    </div>
  );
}
