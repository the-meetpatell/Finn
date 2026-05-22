'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cn } from '../lib/cn';
import type { Session } from '../lib/session';
import { Button } from './ui/button';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/chat', label: 'CFO Chat' },
  { href: '/audit', label: 'Audit log' },
] as const;

export interface NavProps {
  readonly session: Session;
  readonly current: string;
}

export const Nav = ({ session, current }: NavProps) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleSignOut = () => {
    fetch('/api/session', { method: 'DELETE' }).then(() => {
      window.location.href = '/login';
    });
  };

  return (
    <header
      className="sticky top-0 z-40 mb-4 sm:mb-6 border-b backdrop-blur"
      style={{
        background: 'color-mix(in oklab, var(--background) 85%, transparent)',
        borderColor: 'var(--border)',
        paddingTop: 'var(--safe-top)',
      }}
    >
      <nav className="mx-auto flex w-full max-w-[var(--container-app)] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 md:gap-6">
          <Link href="/dashboard" className="text-lg font-semibold tracking-tight">
            Finn
          </Link>
          <ul className="hidden md:flex md:items-center md:gap-1">
            {NAV_ITEMS.map((it) => (
              <li key={it.href}>
                <Link
                  href={it.href}
                  className={cn(
                    'inline-flex items-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors min-h-[40px]',
                    it.href === current
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                      : 'bg-[#1a2030] border-[var(--border)] text-[var(--foreground)] hover:bg-[#232a3a]',
                  )}
                >
                  {it.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden md:flex items-center gap-4 text-sm">
          <div className="text-right">
            <div className="text-[var(--muted)] text-xs">tenant</div>
            <div className="font-medium truncate max-w-[14ch] lg:max-w-[20ch]">
              {session.tenantName}
            </div>
          </div>
          <div className="border-l pl-4 text-right" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[var(--muted)] text-xs">user</div>
            <div className="font-medium truncate max-w-[14ch] lg:max-w-[20ch]">
              {session.userName}
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>

        <button
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-drawer"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center rounded-lg border bg-[#1a2030] border-[var(--border)] p-2 min-h-[44px] min-w-[44px]"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <title>{open ? 'Close menu' : 'Open menu'}</title>
            {open ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </nav>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="md:hidden fixed inset-0 z-40 bg-black/50"
          />
          <div
            id="mobile-drawer"
            role="dialog"
            aria-modal="true"
            className="md:hidden fixed inset-x-0 top-0 z-50 border-b shadow-xl"
            style={{
              background: 'var(--background)',
              borderColor: 'var(--border)',
              paddingTop: 'var(--safe-top)',
            }}
          >
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-lg font-semibold">Menu</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center rounded-lg border bg-[#1a2030] border-[var(--border)] p-2 min-h-[44px] min-w-[44px]"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <title>Close menu</title>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <ul className="flex flex-col gap-1 px-4 pb-4">
              {NAV_ITEMS.map((it) => (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex items-center rounded-lg border px-4 py-3 text-base font-medium transition-colors min-h-[48px]',
                      it.href === current
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'bg-[#1a2030] border-[var(--border)] text-[var(--foreground)]',
                    )}
                  >
                    {it.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="px-4 pb-4 grid grid-cols-2 gap-3 text-sm">
              <div
                className="rounded-lg border p-3"
                style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
              >
                <div className="text-[var(--muted)] text-xs">tenant</div>
                <div className="font-medium truncate">{session.tenantName}</div>
              </div>
              <div
                className="rounded-lg border p-3"
                style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
              >
                <div className="text-[var(--muted)] text-xs">user</div>
                <div className="font-medium truncate">{session.userName}</div>
              </div>
            </div>
            <div className="px-4 pb-[max(var(--safe-bottom),1rem)]">
              <Button variant="secondary" fullWidth onClick={handleSignOut}>
                Sign out
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </header>
  );
};
