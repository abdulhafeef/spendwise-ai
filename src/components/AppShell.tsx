'use client';

import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  LayoutGrid,
  LogOut,
  PieChart,
  Plus,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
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
  totalWalletBalance: number;
  currency: string;
  totalBudgetLimit: number;
  userEmail: string;
  activeSection: NavSection;
  onSectionChange: (section: NavSection) => void;
  onQuickAdd: () => void;
  onOpenModeSwitcher: () => void;
  children: ReactNode;
}

function NavIcon({
  section,
  className = 'h-4 w-4 shrink-0',
}: {
  section: NavSection;
  className?: string;
}) {
  switch (section) {
    case 'overview':
      return <LayoutGrid aria-hidden="true" className={className} />;
    case 'transactions':
      return <ArrowLeftRight aria-hidden="true" className={className} />;
    case 'budgets':
      return <PieChart aria-hidden="true" className={className} />;
    case 'insights':
      return <BarChart3 aria-hidden="true" className={className} />;
  }
}

export function AppShell({
  persona,
  totalWalletBalance,
  currency,
  totalBudgetLimit,
  userEmail,
  activeSection,
  onSectionChange,
  onQuickAdd,
  onOpenModeSwitcher,
  children,
}: AppShellProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  const personaLabel = PERSONA_PRESETS[persona].label;
  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.assign('/login');
    } catch {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen w-full max-w-full min-w-0 overflow-x-hidden bg-slate-50 text-slate-900 md:grid md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] dark:bg-[#09090B] dark:text-zinc-50">
      <aside className="hidden border-r border-slate-200 bg-white md:flex md:flex-col md:justify-between dark:border-white/[0.08] dark:bg-[#111114]">
        <div>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-5 dark:border-white/[0.08]">
            <div className="min-w-0">
              <span className="block truncate text-base font-bold tracking-tight text-slate-950 dark:text-white">
                SpendWise AI
              </span>
              <p className="text-xs font-medium text-slate-600 dark:text-zinc-400">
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
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-4 w-1 shrink-0 rounded-full transition-colors ${
                      isActive ? 'bg-emerald-400' : 'bg-transparent'
                    }`}
                  />
                  <NavIcon section={item.id} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="m-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#18181B]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
              Account Summary
            </span>
            <button
              type="button"
              onClick={onOpenModeSwitcher}
              aria-label={`Switch account mode (current: ${personaLabel})`}
              className="rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              {personaLabel}
            </button>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600 dark:text-zinc-400">
                Available Balance
              </dt>
              <dd
                className={`font-mono font-semibold tabular-nums ${
                  totalWalletBalance < 0
                    ? 'text-red-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatCurrency(totalWalletBalance, currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-600 dark:text-zinc-400">
                Spending Limit
              </dt>
              <dd className="font-mono font-semibold text-slate-950 dark:text-zinc-50">
                {formatCurrency(totalBudgetLimit, currency)}
              </dd>
            </div>
          </dl>
        </div>
      </aside>

      <div className="flex min-w-0 max-w-full flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-white/[0.08] dark:bg-[#111114]/95">
          <div className="mx-auto flex w-full max-w-6xl min-w-0 items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 md:py-4 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="truncate text-base font-bold tracking-tight text-slate-950 md:hidden dark:text-white">
                SpendWise AI
              </span>
              <h1 className="hidden truncate text-lg font-semibold tracking-tight text-slate-950 md:block md:text-xl dark:text-white">
                {currentNav.label}
              </h1>
            </div>

            <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={onQuickAdd}
                className="hidden min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 md:inline-flex sm:text-sm dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span>Add Transaction</span>
              </button>

              {userEmail && (
                <span className="hidden max-w-[180px] truncate text-xs font-medium text-slate-600 lg:inline dark:text-zinc-400">
                  {userEmail}
                </span>
              )}

              <ThemeToggle />

              <button
                type="button"
                onClick={onOpenModeSwitcher}
                aria-label={`Switch account mode (current: ${personaLabel})`}
                title="Switch Student / Employee mode"
                className="inline-flex min-h-[44px] max-w-[7.5rem] shrink-0 items-center gap-1.5 truncate rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-200 sm:max-w-none sm:px-3 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
              >
                <span className="truncate">{personaLabel}</span>
                <ArrowLeftRight
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 text-slate-500 dark:text-zinc-400"
                />
              </button>

              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleSignOut}
                aria-label="Sign Out"
                title="Sign Out"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3 sm:text-sm dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <LogOut aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">
                  {isSigningOut ? 'Signing out...' : 'Sign Out'}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-hidden px-4 pt-5 pb-28 sm:px-6 md:pt-6 md:pb-8 lg:px-8">
          <div className="mb-4 flex items-center justify-between md:hidden">
            <h1 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
              {currentNav.label}
            </h1>
          </div>
          {children}
        </main>
      </div>

      <button
        type="button"
        onClick={onQuickAdd}
        aria-label="Add transaction"
        className="fixed right-4 bottom-20 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 md:hidden dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus:ring-zinc-400 dark:focus:ring-offset-[#09090B]"
      >
        <Plus aria-hidden="true" className="h-6 w-6" />
      </button>

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 max-w-full overflow-x-hidden border-t border-slate-200 bg-white/95 backdrop-blur-sm md:hidden dark:border-white/[0.08] dark:bg-[#111114]/95"
      >
        <div className="grid grid-cols-4">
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
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-zinc-500 dark:hover:text-zinc-300'
                }`}
              >
                <NavIcon
                  section={item.id}
                  className={`h-5 w-5 ${
                    isActive
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-zinc-500'
                  }`}
                />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
