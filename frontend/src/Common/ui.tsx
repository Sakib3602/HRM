import type { ReactNode } from 'react';

const getInitials = (name?: string) =>
  name?.split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || '?';

export const Avatar = ({ name, size = 'md', icon }: { name?: string; size?: 'sm' | 'md'; icon?: ReactNode }) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center border border-line bg-raised font-medium text-ink-2 ${
      size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-xs'
    }`}
  >
    {icon ?? getInitials(name)}
  </span>
);

export const JobTag = ({ children }: { children: ReactNode }) => <span className="job-tag">{children}</span>;

export const Logo = ({ nameClass = '' }: { nameClass?: string }) => (
  <span className="flex items-center gap-2.5">
    <img src="/logo.png" alt="" className="h-8 w-auto" />
    <span className={`text-base font-semibold whitespace-nowrap text-ink ${nameClass}`}>Genesys HRM</span>
  </span>
);

export const EmptyState = ({ title, hint, icon, children }: { title: string; hint?: string; icon?: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-1 px-6 py-12 text-center">
    {icon && <span className="mb-2 text-ink-3">{icon}</span>}
    <p className="font-medium text-ink">{title}</p>
    {hint && <p className="max-w-sm text-ink-2">{hint}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
);

export const Loading = ({ label = 'Loading' }: { label?: string }) => (
  <div className="flex flex-col items-center gap-3 py-12 text-ink-3">
    <span className="spinner" />
    <p>{label}</p>
  </div>
);
