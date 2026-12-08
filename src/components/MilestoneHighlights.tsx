'use client';

import { useEffect } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import {
  calculateMonthlyWins,
  getGoalMilestones,
  type BudgetThresholdItem,
  type MilestoneStep,
} from '@/lib/milestones';
import type { SavingsGoalRecord, TransactionRecord } from '@/types/finance';

export interface MilestoneCelebrationData {
  goalName: string;
  badge: MilestoneStep;
  currency: string;
}

interface GoalMilestoneBadgesProps {
  goal: Pick<SavingsGoalRecord, 'target_amount' | 'saved_amount'>;
  currency: string;
}

export function GoalMilestoneBadges({
  goal,
  currency,
}: GoalMilestoneBadgesProps) {
  const { milestones, unlockedCount, nextMilestone, remainingToNext } =
    getGoalMilestones(goal);

  return (
    <div className="mt-3 min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5 dark:border-white/[0.06] dark:bg-[#18181B]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Award
            aria-hidden="true"
            className="h-3.5 w-3.5 text-indigo-700 dark:text-zinc-300"
          />
          <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
            Milestone Badges ({unlockedCount}/{milestones.length})
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
          {nextMilestone
            ? `${formatCurrency(remainingToNext, currency)} left to ${nextMilestone.label} (${nextMilestone.percent}%)`
            : 'All milestones unlocked!'}
        </span>
      </div>

      <div className="mt-2.5 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-5">
        {milestones.map((step) => {
          const isCompleteBadge = step.percent === 100;
          const badgeStyle = step.unlocked
            ? isCompleteBadge
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
              : 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100'
            : 'border-slate-200 bg-white text-slate-600 dark:border-white/[0.06] dark:bg-[#111114] dark:text-zinc-500';

          return (
            <div
              key={step.percent}
              className={`flex min-w-0 flex-col justify-between rounded-lg border px-2.5 py-2 ${badgeStyle}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-bold tabular-nums">
                  {step.percent}%
                </span>
                {step.unlocked ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isCompleteBadge
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-indigo-700 dark:text-zinc-200'
                    }`}
                  />
                ) : (
                  <Lock
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 text-slate-400 dark:text-zinc-500"
                  />
                )}
              </div>
              <p className="mt-1 truncate text-[11px] font-semibold">
                {step.label}
              </p>
              <p
                className={`mt-0.5 truncate font-mono text-[11px] font-bold tabular-nums ${
                  step.unlocked
                    ? isCompleteBadge
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-indigo-800 dark:text-zinc-200'
                    : 'text-slate-500 dark:text-zinc-500'
                }`}
              >
                {formatCurrency(step.targetAmount, currency)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface MilestoneCelebrationToastProps {
  celebration: MilestoneCelebrationData | null;
  onDismiss: () => void;
}

export function MilestoneCelebrationToast({
  celebration,
  onDismiss,
}: MilestoneCelebrationToastProps) {
  useEffect(() => {
    if (!celebration) {
      return;
    }
    const timer = setTimeout(() => {
      onDismiss();
    }, 5000);
    return () => clearTimeout(timer);
  }, [celebration, onDismiss]);

  if (!celebration) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 top-16 z-50 mx-auto max-w-sm md:inset-x-auto md:top-5 md:right-5 md:mx-0 md:w-full"
    >
      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-slate-900 shadow-lg ring-1 ring-emerald-500/15 dark:border-emerald-500/20 dark:bg-[#111114] dark:text-zinc-50 dark:ring-white/10">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
          <Trophy aria-hidden="true" className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-bold text-slate-950 dark:text-white">
              Badge Unlocked!
            </p>
            <Sparkles
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
            />
          </div>
          <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            <span className="font-semibold text-emerald-800 dark:text-emerald-400">
              {celebration.badge.label} ({celebration.badge.percent}%)
            </span>{' '}
            reached on {celebration.goalName} —{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
              {formatCurrency(
                celebration.badge.targetAmount,
                celebration.currency,
              )}
            </span>{' '}
            milestone!
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close celebration notification"
          className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

interface ChillMonthlyWinsCardProps {
  transactions: TransactionRecord[];
  budgetProgress: BudgetThresholdItem[];
  todayDate: string;
}

export function ChillMonthlyWinsCard({
  transactions,
  budgetProgress,
  todayDate,
}: ChillMonthlyWinsCardProps) {
  const wins = calculateMonthlyWins(transactions, budgetProgress, todayDate);

  return (
    <section
      aria-label="Chill Monthly Wins"
      className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
            <Sparkles aria-hidden="true" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Chill Monthly Wins
            </h2>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Zero-pressure progress this month — no streaks to break or reset.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
          Stress-Free Stats
        </span>
      </div>

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
              No-Spend Days This Month
            </p>
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            {wins.noSpendDays}{' '}
            <span className="text-sm font-semibold text-slate-600 dark:text-zinc-400">
              {wins.noSpendDays === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
            Out of {wins.elapsedDays}{' '}
            {wins.elapsedDays === 1 ? 'day' : 'days'} elapsed so far — always
            stays in your count.
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
              Under-Budget Categories
            </p>
            <ShieldCheck
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-indigo-700 dark:text-zinc-300"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            {wins.activeBudgetCount > 0
              ? `${wins.underBudgetCount} of ${wins.activeBudgetCount}`
              : '0 limits'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
            {wins.activeBudgetCount > 0
              ? 'Active budget categories currently below 80% usage.'
              : 'Optional caps below 80% show up here once configured.'}
          </p>
        </div>
      </div>
    </section>
  );
}
