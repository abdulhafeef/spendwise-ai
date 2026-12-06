'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { formatCurrency } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import { createClient } from '@/lib/supabase/client';
import type { UserPersona } from '@/types/finance';

export type NavSection = 'overview' | 'transactions' | 'budgets' | 'insights';

export interface NavItem {
  id: NavSection;
  label: string;
  href: `#${NavSection}`;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', href: '#overview' },
  { id: 'transactions', label: 'Transactions', href: '#transactions' },
  { id: 'budgets', label: 'Budgets', href: '#budgets' },
  { id: 'insights', label: 'Insights', href: '#insights' },
];

interface AppShellProps {
  persona: UserPersona;
  monthlyIncome: number;
  currency: string;
  totalBudgetLimit: number;
  userEmail: string;
  activeSection: NavSection;
  onSectionChange: (section: NavSection) => void;
  children: ReactNode;
}

function NavIcon({ section }: { section: NavSection }) {
  switch (section) {
    case 'overview':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-4 w-4 shrink-0"
        >
          <rect x="3" y="3" width="6" height="6" rx="1" />
          <rect x="11" y="3" width="6" height="6" rx="1" />
          <rect x="3" y="11" width="6" height="6" rx="1" />
          <rect x="11" y="11" width="6" height="6" rx="1" />
        </svg>
      );
    case 'transactions':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-4 w-4 shrink-0"
        >
          <path d="M4 6h12M4 10h12M4 14h8" strokeLinecap="round" />
        </svg>
      );
    case 'budgets':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-4 w-4 shrink-0"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="M10 10V3M10 10l5 3" strokeLinecap="round" />
        </svg>
      );
    case 'insights':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-4 w-4 shrink-0"
        >
          <path d="M4 15V9M10 15V5M16 15v-4" strokeLinecap="round" />
        </svg>
      );
  }
}

export function AppShell({
  persona,
  monthlyIncome,
  currency,
  totalBudgetLimit,
  userEmail,
  activeSection,
  onSectionChange,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const personaLabel = PERSONA_PRESETS[persona].label;
  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace('/login');
      router.refresh();
    } catch {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-slate-200 bg-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
            <div>
              <span className="text-base font-bold tracking-tight text-slate-950">
                SpendWise AI
              </span>
              <p className="text-xs font-medium text-slate-600">
                Personal Finance · {currency} (₹)
              </p>
            </div>
          </div>

          <nav aria-label="Primary" className="space-y-1 px-3 py-4">
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeSection;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    onSectionChange(item.id);
                  }}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <NavIcon section={item.id} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="m-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Saved Profile
            </span>
            <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
              {personaLabel}
            </span>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Monthly Income</dt>
              <dd className="font-mono font-semibold text-slate-950">
                {formatCurrency(monthlyIncome, currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Expense Budgets</dt>
              <dd className="font-mono font-semibold text-slate-950">
                {formatCurrency(totalBudgetLimit, currency)}
              </dd>
            </div>
          </dl>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="lg:hidden">
                <span className="text-base font-bold tracking-tight text-slate-950">
                  SpendWise AI
                </span>
                <span className="mx-2 text-slate-300">/</span>
              </div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
                {currentNav.label}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              {userEmail && (
                <span className="hidden text-xs font-medium text-slate-600 md:inline">
                  {userEmail}
                </span>
              )}
              <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                {personaLabel}
              </span>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleSignOut}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
              >
                {isSigningOut ? 'Signing out...' : 'Sign Out'}
              </button>
            </div>
          </div>

          <nav
            aria-label="Mobile sections"
            className="flex gap-1 overflow-x-auto border-t border-slate-200 px-4 py-2 lg:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeSection;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    onSectionChange(item.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <NavIcon section={item.id} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
