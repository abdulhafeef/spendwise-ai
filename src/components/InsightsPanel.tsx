'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calculator,
  PiggyBank,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChillMonthlyWinsCard } from '@/components/MilestoneHighlights';
import { formatCurrency } from '@/lib/format';
import {
  buildFallbackInsights,
  type InsightCard,
  type InsightsSnapshot,
} from '@/lib/insights-engine';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type SavingsGoalRecord,
  type TransactionRecord,
  type UserPersona,
  type UserProfile,
  type WalletRecord,
} from '@/types/finance';

export interface BudgetProgressSummary {
  category_id: string;
  category_name: string;
  category_color: string;
  limit_amount: number;
  spent_amount: number;
  percentage: number;
}

interface InsightsPanelProps {
  profile: UserProfile;
  wallets: WalletRecord[];
  transactions: TransactionRecord[];
  budgetProgress: BudgetProgressSummary[];
  goals: SavingsGoalRecord[];
  todayDate: string;
  onOpenGoals: () => void;
  onQuickAdd: () => void;
}

const QUICK_QUESTIONS = [
  'Can I afford ₹500 today?',
  'How do I reach my goal faster?',
  'Where am I spending the most?',
];

function parseDateParts(isoDate: string): {
  year: number;
  monthIndex: number;
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return { year: 2026, monthIndex: 0, day: 1 };
  }
  return {
    year: Number(match[1]),
    monthIndex: Math.max(0, Math.min(11, Number(match[2]) - 1)),
    day: Math.max(1, Number(match[3])),
  };
}

function formatShortDay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const utcDate = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(utcDate);
}

function formatAxisRupees(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return '₹0';
  }
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (Math.abs(value) >= 1000) {
    return `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return `₹${Math.round(value)}`;
}

interface TooltipEntry {
  name?: string | number;
  value?: number | string | ReadonlyArray<number | string>;
  color?: string;
  payload?: {
    fill?: string;
    percentage?: number;
  };
}

interface GoalSliderConfig {
  min: number;
  max: number;
  midpoint: number;
  step: number;
  defaultRate: number;
}

function getGoalSliderConfig(
  remaining: number,
  persona: UserPersona,
): GoalSliderConfig {
  const safeRemaining = Math.max(0, remaining);
  if (safeRemaining <= 100000) {
    const min = 200;
    const max = 25000;
    const step = 100;
    const floorDefault = persona === 'employee' ? 3000 : 1000;
    const suggested =
      safeRemaining > 0
        ? Math.round(safeRemaining / 12 / step) * step
        : floorDefault;
    const defaultRate = Math.min(max, Math.max(floorDefault, suggested));
    return {
      min,
      max,
      midpoint: Math.round((min + max) / 2 / step) * step,
      step,
      defaultRate,
    };
  }

  const max = Math.min(
    500000,
    Math.max(50000, Math.ceil(safeRemaining / 24 / 1000) * 1000),
  );
  const step = max >= 150000 ? 1000 : 500;
  const min = step >= 1000 || safeRemaining > 500000 ? 2000 : 1000;
  const floorDefault = persona === 'employee' ? 5000 : 2500;
  const defaultRate = Math.min(
    max,
    Math.max(floorDefault, Math.round(safeRemaining / 60 / step) * step),
  );
  const midpoint = Math.round((min + max) / 2 / step) * step;

  return { min, max, midpoint, step, defaultRate };
}

function CurrencyChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntry>;
  label?: string | number;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-lg dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-50">
      {label !== undefined && label !== '' && (
        <p className="mb-1 font-semibold text-slate-950 dark:text-zinc-100">
          {String(label)}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const numValue = Number(entry.value ?? 0);
          const pct = entry.payload?.percentage;
          const swatch = entry.color ?? entry.payload?.fill ?? '#475569';
          return (
            <div
              key={`${String(entry.name ?? idx)}-${idx}`}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-slate-700 dark:text-zinc-300">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: swatch }}
                />
                <span className="max-w-[160px] truncate">
                  {String(entry.name ?? '')}
                </span>
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                {formatCurrency(numValue, currency)}
                {typeof pct === 'number' ? ` (${pct}%)` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getToneStyles(tone: InsightCard['tone']) {
  switch (tone) {
    case 'positive':
      return {
        dot: 'bg-emerald-500',
        pill: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
        defaultBadge: 'On Track',
      };
    case 'warning':
      return {
        dot: 'bg-amber-500',
        pill: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400',
        defaultBadge: 'Watch Spend',
      };
    case 'tip':
      return {
        dot: 'bg-indigo-500',
        pill: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200',
        defaultBadge: 'Tip',
      };
  }
}

interface CoachFetchOutcome {
  cards: InsightCard[];
  source: 'gemini' | 'fallback';
  reason: string | null;
}

async function fetchAndCacheCoachInsights(
  snapshot: InsightsSnapshot,
  cacheKey: string,
): Promise<CoachFetchOutcome> {
  try {
    const response = await fetch('/api/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot }),
    });

    if (!response.ok) {
      return {
        cards: buildFallbackInsights(snapshot),
        source: 'fallback',
        reason: `Insights API returned HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as {
      cards?: InsightCard[];
      source?: 'gemini' | 'fallback';
      reason?: string;
    };

    if (Array.isArray(data.cards) && data.cards.length > 0) {
      const nextSource = data.source === 'gemini' ? 'gemini' : 'fallback';
      if (nextSource === 'gemini') {
        try {
          window.sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ cards: data.cards, cachedAt: Date.now() }),
          );
        } catch {
          // Ignore storage quota errors.
        }
      }
      return {
        cards: data.cards,
        source: nextSource,
        reason:
          nextSource === 'fallback'
            ? (data.reason ?? 'Using local smart insights.')
            : null,
      };
    }

    return {
      cards: buildFallbackInsights(snapshot),
      source: 'fallback',
      reason: 'Insights API returned no cards.',
    };
  } catch {
    return {
      cards: buildFallbackInsights(snapshot),
      source: 'fallback',
      reason: 'Could not reach /api/insights.',
    };
  }
}

export function InsightsPanel({
  profile,
  wallets,
  transactions,
  budgetProgress,
  goals,
  todayDate,
  onOpenGoals,
  onQuickAdd,
}: InsightsPanelProps) {
  const { year, monthIndex, day } = parseDateParts(todayDate);
  const currentDayOfMonth = Math.max(1, day);
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const daysRemainingInMonth = Math.max(1, daysInMonth - currentDayOfMonth + 1);

  const totalAvailableBalance = useMemo(
    () => wallets.reduce((sum, wallet) => sum + wallet.balance, 0),
    [wallets],
  );

  const analytics = useMemo(() => {
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    const categoryTotals = new Map<
      string,
      { name: string; color: string; spent: number }
    >();
    const methodTotals = new Map<
      PaymentMethod,
      { count: number; total: number }
    >();
    const dailyTotals = new Map<
      string,
      { date: string; label: string; income: number; expense: number }
    >();

    for (const tx of transactions) {
      // Strictly exclude wallet-to-wallet transfers from spend, income, charts, and AI snapshot.
      if (tx.kind === 'transfer') {
        continue;
      }

      const methodEntry = methodTotals.get(tx.payment_method) ?? {
        count: 0,
        total: 0,
      };
      methodEntry.count += 1;
      methodEntry.total += tx.amount;
      methodTotals.set(tx.payment_method, methodEntry);

      const dayEntry = dailyTotals.get(tx.occurred_on) ?? {
        date: tx.occurred_on,
        label: formatShortDay(tx.occurred_on),
        income: 0,
        expense: 0,
      };

      if (tx.kind === 'income') {
        monthlyIncome += tx.amount;
        dayEntry.income += tx.amount;
      } else if (tx.kind === 'expense') {
        monthlyExpenses += tx.amount;
        dayEntry.expense += tx.amount;
        const catKey = tx.category_id ?? tx.category_name;
        const catEntry = categoryTotals.get(catKey) ?? {
          name: tx.category_name,
          color: tx.category_color,
          spent: 0,
        };
        catEntry.spent += tx.amount;
        categoryTotals.set(catKey, catEntry);
      }

      dailyTotals.set(tx.occurred_on, dayEntry);
    }

    const sortedCategories = Array.from(categoryTotals.values())
      .sort((a, b) => b.spent - a.spent)
      .map((cat) => ({
        name: cat.name,
        value: Math.round(cat.spent * 100) / 100,
        fill: cat.color,
        percentage:
          monthlyExpenses > 0
            ? Math.round((cat.spent / monthlyExpenses) * 100)
            : 0,
      }));

    const dailyRhythm = Array.from(dailyTotals.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    const methodMix = Array.from(methodTotals.entries()).sort(
      (a, b) => b[1].total - a[1].total,
    );

    const budgetAlerts = budgetProgress.filter(
      (item) => item.limit_amount > 0 && item.percentage >= 80,
    );

    return {
      monthlyIncome,
      monthlyExpenses,
      sortedCategories,
      dailyRhythm,
      methodMix,
      budgetAlerts,
    };
  }, [transactions, budgetProgress]);

  const avgDailySpend = analytics.monthlyExpenses / currentDayOfMonth;
  const safeDailySpend =
    Math.max(0, totalAvailableBalance) / daysRemainingInMonth;
  const runwayDays =
    avgDailySpend > 0
      ? totalAvailableBalance <= 0
        ? 0
        : Math.floor(totalAvailableBalance / avgDailySpend)
      : daysRemainingInMonth;
  const runwayCoveragePercent =
    avgDailySpend > 0
      ? Math.min(100, Math.round((runwayDays / daysInMonth) * 100))
      : 100;
  const runwayBarClass =
    avgDailySpend <= 0 || runwayDays >= daysRemainingInMonth
      ? 'bg-emerald-600'
      : runwayDays >= Math.ceil(daysRemainingInMonth * 0.5)
        ? 'bg-amber-500'
        : 'bg-red-600';

  const snapshot: InsightsSnapshot = useMemo(
    () => ({
      persona: profile.persona,
      currency: profile.currency,
      totalBalance: totalAvailableBalance,
      wallets: wallets.map((w) => ({
        name: w.name,
        type: w.type,
        balance: w.balance,
      })),
      monthlyIncome: analytics.monthlyIncome,
      monthlyExpenses: analytics.monthlyExpenses,
      currentDayOfMonth,
      daysInMonth,
      daysRemainingInMonth,
      avgDailySpend,
      safeDailySpend,
      categoryBreakdown: analytics.sortedCategories.map((c) => ({
        name: c.name,
        spent: c.value,
        percentage: c.percentage,
      })),
      spendingLimits: budgetProgress.map((b) => ({
        categoryName: b.category_name,
        spent: b.spent_amount,
        limit: b.limit_amount,
        percentage: b.percentage,
      })),
      goals: goals.map((g) => ({
        name: g.name,
        saved: g.saved_amount,
        target: g.target_amount,
        percentage:
          g.target_amount > 0
            ? Math.round((g.saved_amount / g.target_amount) * 100)
            : 0,
      })),
    }),
    [
      profile.persona,
      profile.currency,
      totalAvailableBalance,
      wallets,
      analytics.monthlyIncome,
      analytics.monthlyExpenses,
      analytics.sortedCategories,
      currentDayOfMonth,
      daysInMonth,
      daysRemainingInMonth,
      avgDailySpend,
      safeDailySpend,
      budgetProgress,
      goals,
    ],
  );

  // SpendWise AI Coach state & session cache fingerprint
  const latestTransaction = transactions[0];
  const coachCacheKey = useMemo(() => {
    const goalSavedCents = Math.round(
      goals.reduce((sum, g) => sum + g.saved_amount, 0) * 100,
    );
    const goalTargetCents = Math.round(
      goals.reduce((sum, g) => sum + g.target_amount, 0) * 100,
    );
    const budgetTotalCents = Math.round(
      budgetProgress.reduce((sum, b) => sum + b.limit_amount, 0) * 100,
    );
    const fingerprint = [
      profile.id,
      profile.persona,
      todayDate,
      Math.round(totalAvailableBalance * 100),
      transactions.length,
      Math.round(analytics.monthlyIncome * 100),
      Math.round(analytics.monthlyExpenses * 100),
      goals.length,
      goalSavedCents,
      goalTargetCents,
      budgetTotalCents,
      latestTransaction?.id ?? 'none',
      latestTransaction?.occurred_on ?? 'none',
    ].join(':');
    return `spendwise:insights:v1:${fingerprint}`;
  }, [
    profile.id,
    profile.persona,
    todayDate,
    totalAvailableBalance,
    transactions.length,
    analytics.monthlyIncome,
    analytics.monthlyExpenses,
    goals,
    budgetProgress,
    latestTransaction?.id,
    latestTransaction?.occurred_on,
  ]);

  const [coachCards, setCoachCards] = useState<InsightCard[]>(() =>
    buildFallbackInsights(snapshot),
  );
  const [coachSource, setCoachSource] = useState<
    'syncing' | 'gemini' | 'fallback'
  >('syncing');
  const [coachReason, setCoachReason] = useState<string | null>(null);
  const [isRefreshingCoach, setIsRefreshingCoach] = useState(false);

  const [questionInput, setQuestionInput] = useState('');
  const [answerText, setAnswerText] = useState<string | null>(null);
  const [answerSource, setAnswerSource] = useState<'gemini' | 'fallback' | null>(
    null,
  );
  const [answerReason, setAnswerReason] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCoachCards() {
      // Yield a microtask so cache restoration happens asynchronously cleanly.
      await Promise.resolve();
      if (cancelled) {
        return;
      }

      try {
        const cachedRaw = window.sessionStorage.getItem(coachCacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            cards?: InsightCard[];
          };
          if (Array.isArray(cached.cards) && cached.cards.length > 0) {
            setCoachCards(cached.cards);
            setCoachSource('gemini');
            setCoachReason(null);
            return;
          }
        }
      } catch {
        // Ignore sessionStorage access or JSON parse issues.
      }

      setCoachSource('syncing');
      setCoachReason(null);
      const outcome = await fetchAndCacheCoachInsights(snapshot, coachCacheKey);
      if (!cancelled) {
        setCoachCards(outcome.cards);
        setCoachSource(outcome.source);
        setCoachReason(outcome.reason);
      }
    }

    void loadCoachCards();
    return () => {
      cancelled = true;
    };
  }, [snapshot, coachCacheKey]);

  async function handleRefreshInsights() {
    setIsRefreshingCoach(true);
    setCoachSource('syncing');
    setCoachReason(null);
    const outcome = await fetchAndCacheCoachInsights(snapshot, coachCacheKey);
    setCoachCards(outcome.cards);
    setCoachSource(outcome.source);
    setCoachReason(outcome.reason);
    setIsRefreshingCoach(false);
  }

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setAskError('Enter a question for SpendWise AI.');
      return;
    }

    setAskError(null);
    setIsAsking(true);
    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot, question: trimmed }),
      });

      if (!response.ok) {
        setAskError('Could not fetch an answer right now. Please try again.');
        setIsAsking(false);
        return;
      }

      const data = (await response.json()) as {
        answer?: string;
        source?: 'gemini' | 'fallback';
        reason?: string;
      };

      if (typeof data.answer === 'string' && data.answer.trim().length > 0) {
        setAnswerText(data.answer.trim());
        const nextSource = data.source === 'gemini' ? 'gemini' : 'fallback';
        setAnswerSource(nextSource);
        setAnswerReason(
          nextSource === 'fallback'
            ? data.reason ?? 'Answered via local smart engine.'
            : null,
        );
      } else {
        setAskError('Received an empty response. Please try again.');
      }
    } catch {
      setAskError('Unable to reach insights service. Please try again.');
    } finally {
      setIsAsking(false);
    }
  }

  function handleAskFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(questionInput);
  }

  // Quick "Can I Spend This?" check state (persona-aware default)
  const defaultQuickSpend = profile.persona === 'employee' ? '1500' : '250';
  const [quickSpendByPersona, setQuickSpendByPersona] = useState<
    Partial<Record<UserPersona, string>>
  >({});
  const quickSpendInput =
    quickSpendByPersona[profile.persona] ?? defaultQuickSpend;
  const [checkedSpendAmount, setCheckedSpendAmount] = useState<number | null>(
    null,
  );
  const [quickSpendError, setQuickSpendError] = useState<string | null>(null);

  const spendCheckImpact = useMemo(() => {
    if (checkedSpendAmount === null || checkedSpendAmount <= 0) {
      return null;
    }

    const remainingBalance = totalAvailableBalance - checkedSpendAmount;
    const remainingPositive = Math.max(0, remainingBalance);
    const futureDays = daysRemainingInMonth > 1 ? daysRemainingInMonth - 1 : 1;
    const newDailyBudget = remainingPositive / futureDays;
    const newRunwayDays =
      avgDailySpend > 0
        ? remainingBalance <= 0
          ? 0
          : Math.floor(remainingBalance / avgDailySpend)
        : null;

    const status =
      remainingBalance < 0
        ? {
            label: 'Over Balance',
            dot: 'bg-red-500',
            pill: 'border-red-200 bg-red-50 text-red-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400',
          }
        : (safeDailySpend > 0 && checkedSpendAmount > safeDailySpend) ||
            (newRunwayDays !== null && newRunwayDays < futureDays)
          ? {
              label: 'Tight Pace',
              dot: 'bg-amber-500',
              pill: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400',
            }
          : {
              label: 'Fits Budget',
              dot: 'bg-emerald-500',
              pill: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
            };

    return {
      amount: checkedSpendAmount,
      remainingBalance,
      futureDays,
      newDailyBudget,
      newRunwayDays,
      status,
    };
  }, [
    checkedSpendAmount,
    totalAvailableBalance,
    daysRemainingInMonth,
    avgDailySpend,
    safeDailySpend,
  ]);

  function handleQuickSpendCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(quickSpendInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setQuickSpendError('Enter an amount greater than 0.');
      return;
    }
    setQuickSpendError(null);
    setCheckedSpendAmount(parsed);
  }

  function handleAskAboutQuickSpend() {
    const parsed = Number(quickSpendInput);
    const targetAmount =
      Number.isFinite(parsed) && parsed > 0 ? parsed : checkedSpendAmount;
    if (!targetAmount || targetAmount <= 0) {
      setQuickSpendError('Enter an amount greater than 0.');
      return;
    }
    setQuickSpendError(null);
    setCheckedSpendAmount(targetAmount);
    const prompt = `Can I afford to spend ${formatCurrency(targetAmount, profile.currency)} today? Explain how it affects my remaining balance, monthly limits, and goals.`;
    setQuestionInput(prompt);
    void submitQuestion(prompt);
  }

  // Goal Finish-Line Predictor state
  const [selectedGoalId, setSelectedGoalId] = useState<string>(
    () => goals[0]?.id ?? '',
  );
  const [customSaveByGoal, setCustomSaveByGoal] = useState<
    Record<string, { rate: number; text: string }>
  >({});

  const selectedGoal =
    goals.find((g) => g.id === selectedGoalId) ?? goals[0] ?? null;

  const selectedGoalRemaining = selectedGoal
    ? Math.max(0, selectedGoal.target_amount - selectedGoal.saved_amount)
    : 0;

  const sliderConfig = useMemo(
    () => getGoalSliderConfig(selectedGoalRemaining, profile.persona),
    [selectedGoalRemaining, profile.persona],
  );

  const activeCustomSave = selectedGoal
    ? customSaveByGoal[selectedGoal.id]
    : undefined;
  const monthlySaveRate = activeCustomSave?.rate ?? sliderConfig.defaultRate;
  const monthlySaveText =
    activeCustomSave?.text ?? String(sliderConfig.defaultRate);

  const goalPrediction = useMemo(() => {
    if (!selectedGoal) {
      return null;
    }
    const remaining = Math.max(
      0,
      selectedGoal.target_amount - selectedGoal.saved_amount,
    );
    const isReached = selectedGoal.saved_amount >= selectedGoal.target_amount;
    const progressPct =
      selectedGoal.target_amount > 0
        ? Math.min(
            100,
            Math.round(
              (selectedGoal.saved_amount / selectedGoal.target_amount) * 100,
            ),
          )
        : 0;
    const monthsNeeded =
      remaining > 0 ? Math.ceil(remaining / Math.max(1, monthlySaveRate)) : 0;
    const projectedDate = new Date(
      Date.UTC(year, monthIndex + monthsNeeded, 1),
    );
    const targetMonthYear = new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(projectedDate);

    return {
      remaining,
      isReached,
      progressPct,
      monthsNeeded,
      targetMonthYear,
    };
  }, [selectedGoal, monthlySaveRate, year, monthIndex]);

  return (
    <div className="min-w-0 max-w-full space-y-6 overflow-x-hidden">
      {/* SpendWise AI Coach + Ask SpendWise AI */}
      <section className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-100">
              <Sparkles aria-hidden="true" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  SpendWise AI Coach
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    coachSource === 'gemini'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                      : coachSource === 'syncing'
                        ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                  }`}
                >
                  {coachSource === 'gemini'
                    ? 'Live Gemini AI'
                    : coachSource === 'syncing'
                      ? 'Syncing Live AI...'
                      : 'Offline Smart Engine'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                Plain-English coaching and Q&amp;A based on your real wallet
                balances, limits, and goals.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isRefreshingCoach}
            onClick={() => void handleRefreshInsights()}
            className="inline-flex shrink-0 self-start items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60 sm:self-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isRefreshingCoach ? 'animate-spin' : ''}`}
            />
            <span>
              {isRefreshingCoach ? 'Refreshing...' : 'Refresh Insights'}
            </span>
          </button>
        </div>

        {coachSource === 'fallback' && coachReason && (
          <p
            role="status"
            className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs break-words text-slate-600 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-zinc-300"
          >
            Fallback active: {coachReason}
          </p>
        )}

        <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
          {coachCards.map((card, index) => {
            const styles = getToneStyles(card.tone);
            const badgeText = card.badge?.trim() || styles.defaultBadge;
            const spanClass =
              coachCards.length === 1 || (coachCards.length === 3 && index === 0)
                ? 'md:col-span-2'
                : '';

            return (
              <div
                key={`${card.title}-${index}`}
                className={`min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/[0.06] dark:bg-[#18181B] ${spanClass}`}
              >
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                    {card.title}
                  </h3>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles.pill}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${styles.dot}`}
                    />
                    {badgeText}
                  </span>
                </div>

                {card.metric?.trim() && (
                  <p className="mt-2 break-words font-mono text-lg font-bold tracking-tight tabular-nums text-slate-950 dark:text-white">
                    {card.metric.trim()}
                  </p>
                )}

                <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  {card.message}
                </p>
              </div>
            );
          })}
        </div>

        {/* Quick "Can I Spend This?" Check */}
        <div className="mt-5 min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Calculator
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-zinc-400"
                />
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-zinc-300">
                  Can I Spend This?
                </p>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Preview how an unplanned expense today shifts your cash runway.
              </p>
            </div>

            <form
              onSubmit={handleQuickSpendCheck}
              className="flex w-full min-w-0 items-center gap-2 sm:w-auto"
            >
              <div className="relative min-w-0 flex-1 sm:w-32">
                <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  {profile.currency === 'INR' ? '₹' : profile.currency}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  value={quickSpendInput}
                  onChange={(event) => {
                    const nextVal = event.target.value;
                    setQuickSpendByPersona((prev) => ({
                      ...prev,
                      [profile.persona]: nextVal,
                    }));
                    if (quickSpendError) {
                      setQuickSpendError(null);
                    }
                  }}
                  placeholder={defaultQuickSpend}
                  aria-label="Planned spend amount to check"
                  className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-2.5 pl-7 font-mono text-sm font-semibold tabular-nums text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500"
                />
              </div>
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                Check
              </button>
            </form>
          </div>

          {quickSpendError && (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-red-700 dark:text-rose-400"
            >
              {quickSpendError}
            </p>
          )}

          {spendCheckImpact && (
            <div className="mt-3 min-w-0 border-t border-slate-200 pt-3 dark:border-white/[0.08]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    After{' '}
                    <span className="font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                      {formatCurrency(spendCheckImpact.amount, profile.currency)}
                    </span>{' '}
                    today:
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${spendCheckImpact.status.pill}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${spendCheckImpact.status.dot}`}
                    />
                    {spendCheckImpact.status.label}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isAsking}
                  onClick={handleAskAboutQuickSpend}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-indigo-700 transition-colors hover:text-indigo-900 disabled:opacity-50 dark:text-zinc-300 dark:hover:text-white"
                >
                  <span>Ask AI Coach</span>
                  <ArrowRight aria-hidden="true" className="h-3 w-3" />
                </button>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/[0.08] dark:bg-[#111114]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    Remaining Balance
                  </p>
                  <p
                    className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                      spendCheckImpact.remainingBalance < 0
                        ? 'text-red-700 dark:text-rose-400'
                        : 'text-slate-950 dark:text-white'
                    }`}
                  >
                    {formatCurrency(
                      spendCheckImpact.remainingBalance,
                      profile.currency,
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    From{' '}
                    <span className="font-mono tabular-nums">
                      {formatCurrency(totalAvailableBalance, profile.currency)}
                    </span>
                  </p>
                </div>

                <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/[0.08] dark:bg-[#111114]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    Daily Budget Left
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {formatCurrency(
                      spendCheckImpact.newDailyBudget,
                      profile.currency,
                    )}{' '}
                    / day
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {daysRemainingInMonth > 1
                      ? `For next ${spendCheckImpact.futureDays} ${spendCheckImpact.futureDays === 1 ? 'day' : 'days'} (was ${formatCurrency(safeDailySpend, profile.currency)})`
                      : 'Last day of month'}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/[0.08] dark:bg-[#111114]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    Days Left at Pace
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white">
                    {spendCheckImpact.newRunwayDays === null
                      ? '—'
                      : `${spendCheckImpact.newRunwayDays} ${spendCheckImpact.newRunwayDays === 1 ? 'day' : 'days'}`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {spendCheckImpact.newRunwayDays === null
                      ? 'No spend pace recorded yet'
                      : `Was ${runwayDays}d at ${formatCurrency(avgDailySpend, profile.currency)}/day`}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 min-w-0 border-t border-slate-200 pt-4 dark:border-white/[0.08]">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-zinc-300">
            Ask SpendWise AI
          </p>

          <div className="mt-2.5 flex min-w-0 flex-wrap gap-2">
            {(profile.persona === 'employee'
              ? [
                  'Can I afford ₹1,500 today?',
                  'How are my bills & EMIs pacing?',
                  'How do I grow my emergency fund?',
                ]
              : QUICK_QUESTIONS
            ).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isAsking}
                onClick={() => {
                  setQuestionInput(chip);
                  void submitQuestion(chip);
                }}
                className="max-w-full rounded-full border border-slate-300 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium break-words text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleAskFormSubmit}
            className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              maxLength={240}
              disabled={isAsking}
              value={questionInput}
              onChange={(event) => setQuestionInput(event.target.value)}
              placeholder="Ask anything about your balances, spending, or goals..."
              aria-label="Ask SpendWise AI a financial question"
              className="block w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500"
            />
            <button
              type="submit"
              disabled={isAsking}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white sm:text-sm"
            >
              <Send aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{isAsking ? 'Thinking...' : 'Ask'}</span>
            </button>
          </form>

          {askError && (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-red-700 dark:text-rose-400"
            >
              {askError}
            </p>
          )}

          {answerText && (
            <div className="mt-3 min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Coach Answer
                </span>
                {answerSource && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      answerSource === 'gemini'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                    }`}
                  >
                    {answerSource === 'gemini'
                      ? 'Live Gemini AI'
                      : 'Offline Smart Engine'}
                  </span>
                )}
              </div>
              <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-800 dark:text-zinc-200">
                {answerText}
              </p>
              {answerSource === 'fallback' && answerReason && (
                <p className="mt-2 break-words text-[11px] text-amber-800 dark:text-amber-400">
                  Fallback note: {answerReason}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Hero Card: How Long Your Money Will Last */}
      <section className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              How Long Your Money Will Last
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
              Estimates how many days your current balance will cover and your
              daily budget for the remaining {daysRemainingInMonth}{' '}
              {daysRemainingInMonth === 1 ? 'day' : 'days'} (day{' '}
              {currentDayOfMonth} of {daysInMonth}).
            </p>
          </div>
          <span className="inline-flex w-fit max-w-full shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-slate-800 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200">
            Balance: {formatCurrency(totalAvailableBalance, profile.currency)}
          </span>
        </div>

        {avgDailySpend <= 0 ? (
          <div className="mt-4 min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/20 dark:bg-[#111114]">
            <p className="text-sm font-medium text-emerald-950 dark:text-zinc-50">
              No expenses recorded yet this month — your full{' '}
              <span className="font-mono font-bold">
                {formatCurrency(totalAvailableBalance, profile.currency)}
              </span>{' '}
              is intact.
            </p>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-emerald-200/80 pt-3 dark:border-emerald-500/20">
              <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-400">
                Daily Budget to Last Month ({daysRemainingInMonth} days left)
              </span>
              <span className="font-mono text-xl font-bold text-emerald-800 dark:text-emerald-400">
                {formatCurrency(safeDailySpend, profile.currency)} / day
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4 min-w-0 space-y-4">
            <div className="grid min-w-0 gap-3 sm:grid-cols-3 sm:gap-4">
              <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-white/[0.06] dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                  Days Left at This Pace
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-950 dark:text-white">
                  {runwayDays} {runwayDays === 1 ? 'day' : 'days'}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                  At current daily pace
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-white/[0.06] dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                  Daily Average Spent
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-950 dark:text-white">
                  {formatCurrency(avgDailySpend, profile.currency)}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                  Across {currentDayOfMonth}{' '}
                  {currentDayOfMonth === 1 ? 'day' : 'days'} so far
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5 dark:border-white/10 dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-zinc-300">
                  Daily Budget to Last Month
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-indigo-900 dark:text-white">
                  {formatCurrency(safeDailySpend, profile.currency)}
                </p>
                <p className="mt-0.5 text-xs text-indigo-800/80 dark:text-zinc-400">
                  For remaining {daysRemainingInMonth} days
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-zinc-300">
                  Days covered vs. {daysInMonth}-day month
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                  {runwayDays} / {daysRemainingInMonth} days needed
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Days covered at current spending pace"
                aria-valuenow={runwayCoveragePercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${runwayBarClass}`}
                  style={{ width: `${runwayCoveragePercent}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Chill Monthly Wins (No-Spend Days & Under-Budget Categories) */}
      <ChillMonthlyWinsCard
        transactions={transactions}
        budgetProgress={budgetProgress}
        todayDate={todayDate}
      />

      {/* Interactive Goal Finish-Line Predictor */}
      <section className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              Goal Finish-Line Predictor
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
              Move the slider to see which month you will reach 100% of your
              chosen savings goal.
            </p>
          </div>
          {goals.length > 0 && selectedGoal && (
            <select
              aria-label="Select savings goal to predict"
              value={selectedGoal.id}
              onChange={(event) => setSelectedGoalId(event.target.value)}
              className="w-full max-w-full min-w-0 truncate rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none sm:w-auto sm:max-w-[240px] dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500"
            >
              {goals.map((goal) => (
                <option
                  key={goal.id}
                  value={goal.id}
                  className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                >
                  {goal.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {!selectedGoal || !goalPrediction ? (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-[#18181B]">
            <div className="flex min-w-0 items-center gap-3">
              <PiggyBank
                aria-hidden="true"
                className="h-6 w-6 shrink-0 text-slate-400"
              />
              <p className="text-sm text-slate-600 dark:text-zinc-300">
                No savings goals yet. Create a goal to predict your target
                finish month.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGoals}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <span>Create Goal</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : goalPrediction.isReached ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-500/20 dark:bg-[#111114]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="max-w-full truncate text-sm font-semibold text-slate-950 dark:text-white">
                  {selectedGoal.name}
                </span>
                <span className="shrink-0 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
                  Goal Reached!
                </span>
              </div>
              <p className="mt-1 font-mono text-sm text-emerald-900 dark:text-emerald-400">
                {formatCurrency(selectedGoal.saved_amount, profile.currency)} /{' '}
                {formatCurrency(selectedGoal.target_amount, profile.currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGoals}
              className="inline-flex shrink-0 self-start items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:self-auto dark:border-emerald-500/20 dark:bg-[#18181B] dark:text-emerald-400"
            >
              <span>Manage Goals</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-4 min-w-0 space-y-4">
            <div className="grid min-w-0 gap-3 sm:grid-cols-3">
              <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.06] dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                  Saved So Far
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white">
                  {formatCurrency(selectedGoal.saved_amount, profile.currency)}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {goalPrediction.progressPct}% of{' '}
                  {formatCurrency(selectedGoal.target_amount, profile.currency)}
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.06] dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-zinc-400">
                  Remaining
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white">
                  {formatCurrency(goalPrediction.remaining, profile.currency)}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Needed to reach 100%
                </p>
              </div>

              <div className="min-w-0 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-white/10 dark:bg-[#18181B]">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-zinc-300">
                  Estimated Finish
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-indigo-950 dark:text-white">
                  {goalPrediction.targetMonthYear}
                </p>
                <p className="text-xs text-indigo-800/80 dark:text-zinc-400">
                  ~{goalPrediction.monthsNeeded}{' '}
                  {goalPrediction.monthsNeeded === 1 ? 'month' : 'months'} at{' '}
                  {formatCurrency(monthlySaveRate, profile.currency)}/mo
                </p>
              </div>
            </div>

            <div className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="goal-monthly-slider"
                  className="text-xs font-semibold text-slate-800 dark:text-zinc-200"
                >
                  Monthly Savings Contribution
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative w-32 sm:w-36">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center font-mono text-xs font-semibold text-slate-500 dark:text-zinc-400"
                    >
                      {profile.currency === 'INR' ? '₹' : profile.currency}
                    </span>
                    <input
                      id="goal-monthly-input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={sliderConfig.step}
                      aria-label="Exact monthly savings contribution"
                      value={monthlySaveText}
                      onChange={(event) => {
                        const raw = event.target.value;
                        const parsed = Number(raw);
                        setCustomSaveByGoal((prev) => ({
                          ...prev,
                          [selectedGoal.id]: {
                            rate:
                              Number.isFinite(parsed) && parsed > 0
                                ? Math.round(parsed)
                                : monthlySaveRate,
                            text: raw,
                          },
                        }));
                      }}
                      onBlur={() => {
                        const parsed = Number(monthlySaveText);
                        if (!Number.isFinite(parsed) || parsed <= 0) {
                          setCustomSaveByGoal((prev) => ({
                            ...prev,
                            [selectedGoal.id]: {
                              rate: monthlySaveRate,
                              text: String(monthlySaveRate),
                            },
                          }));
                        }
                      }}
                      className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-2.5 pl-6 font-mono text-sm font-bold tabular-nums text-slate-950 focus:border-slate-900 focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-50 dark:focus:border-zinc-500"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    / month
                  </span>
                </div>
              </div>
              <input
                id="goal-monthly-slider"
                type="range"
                min={sliderConfig.min}
                max={sliderConfig.max}
                step={sliderConfig.step}
                value={Math.min(
                  sliderConfig.max,
                  Math.max(sliderConfig.min, monthlySaveRate),
                )}
                onChange={(event) => {
                  const nextRate = Number(event.target.value);
                  setCustomSaveByGoal((prev) => ({
                    ...prev,
                    [selectedGoal.id]: {
                      rate: nextRate,
                      text: String(nextRate),
                    },
                  }));
                }}
                className="mt-3 w-full accent-slate-900 dark:accent-zinc-100"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                <span>
                  {formatCurrency(sliderConfig.min, profile.currency)}
                </span>
                <span>
                  {formatCurrency(sliderConfig.midpoint, profile.currency)}
                </span>
                <span>
                  {formatCurrency(sliderConfig.max, profile.currency)}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Charts Row: Where Your Money Went + Inflow vs. Outflow Rhythm */}
      <section className="grid min-w-0 max-w-full gap-6 lg:grid-cols-2">
        <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Where Your Money Went
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                Shows what share of this month&apos;s spending went into each
                category.
              </p>
            </div>
            {analytics.monthlyExpenses > 0 && (
              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                {formatCurrency(analytics.monthlyExpenses, profile.currency)}
              </span>
            )}
          </div>

          {analytics.sortedCategories.length === 0 ? (
            <div className="mt-4 flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-zinc-800 dark:bg-[#18181B]">
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                No expenses recorded yet this month.
              </p>
              <button
                type="button"
                onClick={onQuickAdd}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add Expense</span>
              </button>
            </div>
          ) : (
            <>
              <div className="mt-4 h-64 w-full min-w-0 max-w-full overflow-hidden">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={{ width: 320, height: 256 }}
                >
                  <PieChart>
                    <Pie
                      data={analytics.sortedCategories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="none"
                    />
                    <Tooltip
                      wrapperStyle={{
                        zIndex: 20,
                        outline: 'none',
                        maxWidth: 'calc(100vw - 2rem)',
                      }}
                      content={
                        <CurrencyChartTooltip currency={profile.currency} />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-white/[0.08]">
                {analytics.sortedCategories.map((cat) => (
                  <li
                    key={cat.name}
                    className="flex min-w-0 items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800 dark:text-zinc-200">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.fill }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                      {formatCurrency(cat.value, profile.currency)} (
                      {cat.percentage}%)
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              Money In vs. Money Out
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
              Compares the money you received against what you spent on each day
              this month.
            </p>
          </div>

          {analytics.dailyRhythm.length === 0 ? (
            <div className="mt-4 flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-zinc-800 dark:bg-[#18181B]">
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                Add income or expense entries to compare money in vs. money out.
              </p>
              <button
                type="button"
                onClick={onQuickAdd}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add Transaction</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 h-64 w-full min-w-0 max-w-full overflow-hidden text-slate-600 dark:text-zinc-300">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 320, height: 256 }}
              >
                <BarChart
                  data={analytics.dailyRhythm}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    opacity={0.3}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'currentColor' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={46}
                    tickFormatter={formatAxisRupees}
                    tick={{ fontSize: 11, fill: 'currentColor' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.14)' }}
                    wrapperStyle={{
                      zIndex: 20,
                      outline: 'none',
                      maxWidth: 'calc(100vw - 2rem)',
                    }}
                    content={
                      <CurrencyChartTooltip currency={profile.currency} />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', color: 'currentColor' }} />
                  <Bar
                    dataKey="income"
                    name="Money Received"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={40}
                  />
                  <Bar
                    dataKey="expense"
                    name="Expenses"
                    fill="#f43f5e"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Existing Metrics: Payment Method Mix & Spending Limit Alerts */}
      <section className="grid min-w-0 max-w-full gap-6 lg:grid-cols-2">
        <div className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Payment Method Mix
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
            Breaks down how much you moved through UPI, cash, cards, and bank
            transfers.
          </p>
          {analytics.methodMix.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-zinc-400">
              No transactions logged yet this month.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-white/[0.06]">
              {analytics.methodMix.map(([method, stats]) => (
                <li
                  key={method}
                  className="flex min-w-0 items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900 dark:text-zinc-100">
                      {PAYMENT_METHOD_LABELS[method]}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      {stats.count} {stats.count === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                    {formatCurrency(stats.total, profile.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            Spending Limit Alerts
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
            Highlights categories where you have already used 80% or more of
            your monthly limit.
          </p>
          {analytics.budgetAlerts.length === 0 ? (
            <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
              All expense categories with spending limits are below 80% usage.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {analytics.budgetAlerts.map((alert) => {
                const isOver = alert.percentage >= 100;
                return (
                  <li
                    key={alert.category_id}
                    className={`flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      isOver
                        ? 'border-red-200 bg-red-50 text-red-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {alert.category_name}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {alert.percentage}% (
                      {formatCurrency(alert.spent_amount, profile.currency)} /{' '}
                      {formatCurrency(alert.limit_amount, profile.currency)})
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

