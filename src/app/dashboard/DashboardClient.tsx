'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteTransaction,
  updateBudgetLimit,
  updateMonthlyIncome,
} from '@/app/dashboard/actions';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { AppShell, type NavSection } from '@/components/AppShell';
import { formatCurrency, formatDateLabel } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import {
  PAYMENT_METHOD_LABELS,
  type BudgetWithCategory,
  type CategoryRecord,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
  type UserProfile,
} from '@/types/finance';

interface DashboardClientProps {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  monthStart: string;
  todayDate: string;
  userEmail: string;
}

interface BudgetProgressItem {
  category_id: string;
  category_name: string;
  category_color: string;
  limit_amount: number;
  spent_amount: number;
  percentage: number;
}

function getBudgetStatusStyles(percentage: number) {
  if (percentage >= 100) {
    return {
      barClass: 'bg-red-600',
      badgeClass: 'border-red-200 bg-red-50 text-red-700',
      textClass: 'text-red-700',
    };
  }
  if (percentage >= 80) {
    return {
      barClass: 'bg-amber-500',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
      textClass: 'text-amber-700',
    };
  }
  return {
    barClass: 'bg-indigo-600',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    textClass: 'text-indigo-700',
  };
}

function calculateBudgetPercentage(spent: number, limit: number): number {
  if (limit <= 0) {
    return spent > 0 ? 100 : 0;
  }
  const ratio = (spent / limit) * 100;
  if (spent < limit && ratio >= 99.5) {
    return 99;
  }
  if (spent < limit * 0.8 && ratio >= 79.5) {
    return 79;
  }
  return Math.round(ratio);
}

function computeBudgetProgress(
  categories: CategoryRecord[],
  budgets: BudgetWithCategory[],
  transactions: TransactionRecord[],
): BudgetProgressItem[] {
  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind === 'expense') {
      spentByCategory.set(
        tx.category_id,
        (spentByCategory.get(tx.category_id) ?? 0) + tx.amount,
      );
    }
  }

  const budgetByCategory = new Map(
    budgets.map((budget) => [budget.category_id, budget]),
  );

  const items: BudgetProgressItem[] = [];
  const seenCategoryIds = new Set<string>();

  for (const category of categories) {
    if (category.kind !== 'expense') {
      continue;
    }
    seenCategoryIds.add(category.id);
    const budget = budgetByCategory.get(category.id);
    const limitAmount = budget?.limit_amount ?? 0;
    const spentAmount = spentByCategory.get(category.id) ?? 0;
    const percentage = calculateBudgetPercentage(spentAmount, limitAmount);

    items.push({
      category_id: category.id,
      category_name: category.name,
      category_color: category.color,
      limit_amount: limitAmount,
      spent_amount: spentAmount,
      percentage,
    });
  }

  for (const budget of budgets) {
    if (seenCategoryIds.has(budget.category_id)) {
      continue;
    }
    const spentAmount = spentByCategory.get(budget.category_id) ?? 0;
    const percentage = calculateBudgetPercentage(
      spentAmount,
      budget.limit_amount,
    );

    items.push({
      category_id: budget.category_id,
      category_name: budget.category_name,
      category_color: budget.category_color,
      limit_amount: budget.limit_amount,
      spent_amount: spentAmount,
      percentage,
    });
  }

  return items.sort((a, b) => a.category_name.localeCompare(b.category_name));
}

function OverviewSection({
  profile,
  categories,
  budgets,
  transactions,
  onNavigate,
  onQuickAdd,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  onNavigate: (section: NavSection) => void;
  onQuickAdd: () => void;
}) {
  const router = useRouter();
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [incomeInput, setIncomeInput] = useState(
    String(profile.monthly_income),
  );
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const [isSavingIncome, setIsSavingIncome] = useState(false);

  const personaMeta = PERSONA_PRESETS[profile.persona];
  const totalBudget = budgets.reduce((sum, item) => sum + item.limit_amount, 0);

  let recordedIncome = 0;
  let recordedExpenses = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    if (tx.kind === 'income') {
      recordedIncome += tx.amount;
    } else {
      recordedExpenses += tx.amount;
      expenseCount += 1;
    }
  }

  const remainingBudget = totalBudget - recordedExpenses;
  const liveNetCashflow =
    profile.monthly_income + recordedIncome - recordedExpenses;
  const recentTransactions = transactions.slice(0, 5);
  const incomeCategories = categories.filter((c) => c.kind === 'income');
  const expenseCategories = categories.filter((c) => c.kind === 'expense');

  function startEditingIncome() {
    setIncomeInput(String(profile.monthly_income));
    setIncomeError(null);
    setIsEditingIncome(true);
  }

  async function handleSaveIncome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIncomeError(null);

    const parsed = Number(incomeInput);
    if (!incomeInput.trim() || !Number.isFinite(parsed) || parsed < 0) {
      setIncomeError('Enter a valid amount (₹0 or greater).');
      return;
    }

    setIsSavingIncome(true);
    try {
      const result = await updateMonthlyIncome(parsed);
      if (!result.ok) {
        setIncomeError(result.error ?? 'Could not update income.');
        setIsSavingIncome(false);
        return;
      }
      setIsEditingIncome(false);
      setIsSavingIncome(false);
      router.refresh();
    } catch {
      setIncomeError('Unable to save income. Please try again.');
      setIsSavingIncome(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-950">
                {personaMeta.label} Account Overview
              </h2>
              <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {profile.currency} (₹)
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {personaMeta.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickAdd}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:text-sm"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </section>

      <section
        aria-label="Key metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Monthly Income
            </p>
            {!isEditingIncome && (
              <button
                type="button"
                onClick={startEditingIncome}
                aria-label="Edit monthly income"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
              >
                <Pencil aria-hidden="true" className="h-3 w-3" />
                <span>Edit</span>
              </button>
            )}
          </div>

          {isEditingIncome ? (
            <form onSubmit={handleSaveIncome} className="mt-2 space-y-2">
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm font-semibold text-slate-500"
                >
                  ₹
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="100"
                  required
                  aria-label="Monthly income amount"
                  disabled={isSavingIncome}
                  value={incomeInput}
                  onChange={(event) => setIncomeInput(event.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-7 font-mono text-base font-bold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                />
              </div>
              {incomeError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {incomeError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSavingIncome}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400"
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{isSavingIncome ? 'Saving...' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingIncome}
                  onClick={() => {
                    setIsEditingIncome(false);
                    setIncomeError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
                {formatCurrency(profile.monthly_income, profile.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {recordedIncome > 0
                  ? `+${formatCurrency(recordedIncome, profile.currency)} logged this month`
                  : `Saved for ${personaMeta.label.toLowerCase()} profile`}
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Planned Expense Budget
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(totalBudget, profile.currency)}
          </p>
          <p
            className={`mt-1 text-xs font-medium ${
              remainingBudget < 0 ? 'text-red-700' : 'text-slate-600'
            }`}
          >
            {remainingBudget >= 0
              ? `${formatCurrency(remainingBudget, profile.currency)} remaining across ${budgets.length} categories`
              : `${formatCurrency(Math.abs(remainingBudget), profile.currency)} over total budget`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Recorded Expenses
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(recordedExpenses, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {expenseCount} {expenseCount === 1 ? 'expense' : 'expenses'} (
            {transactions.length} total{' '}
            {transactions.length === 1 ? 'entry' : 'entries'})
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Live Net Cashflow
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              liveNetCashflow >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(liveNetCashflow, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {recordedIncome > 0
              ? `${formatCurrency(profile.monthly_income + recordedIncome, profile.currency)} inflow − ${formatCurrency(recordedExpenses, profile.currency)} spent`
              : `${formatCurrency(profile.monthly_income, profile.currency)} income − ${formatCurrency(recordedExpenses, profile.currency)} spent`}
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-950">
              Saved Categories
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
            >
              View budget limits
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Income ({incomeCategories.length})
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {incomeCategories.map((category) => (
                  <li
                    key={category.id}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Expenses ({expenseCategories.length})
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {expenseCategories.map((category) => (
                  <li
                    key={category.id}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-950">
              Recent Activity
            </h3>
            {transactions.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
              >
                View all ({transactions.length})
              </button>
            )}
          </div>

          {recentTransactions.length === 0 ? (
            <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <p className="text-sm text-slate-600">
                No transactions have been recorded this month. Add your first
                income or expense entry to track live spending and budget burn.
              </p>
              <button
                type="button"
                onClick={onQuickAdd}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add Transaction</span>
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {recentTransactions.map((tx) => {
                const isIncome = tx.kind === 'income';
                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: tx.category_color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">
                          {tx.category_name}
                        </p>
                        <p className="truncate text-xs text-slate-600">
                          {tx.note ? `${tx.note} · ` : ''}
                          {PAYMENT_METHOD_LABELS[tx.payment_method]} ·{' '}
                          {formatDateLabel(tx.occurred_on)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-bold ${
                        isIncome ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, profile.currency)}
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

function TransactionsSection({
  profile,
  categories,
  transactions,
  onQuickAdd,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  transactions: TransactionRecord[];
  onQuickAdd: () => void;
}) {
  const router = useRouter();
  const [kindFilter, setKindFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const visibleCategoryOptions =
    kindFilter === 'all'
      ? categories
      : categories.filter((c) => c.kind === kindFilter);

  function handleKindFilterChange(nextKind: 'all' | TransactionType) {
    setKindFilter(nextKind);
    if (
      nextKind !== 'all' &&
      categoryFilter !== 'all' &&
      !categories.some(
        (c) => c.id === categoryFilter && c.kind === nextKind,
      )
    ) {
      setCategoryFilter('all');
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredTransactions = transactions.filter((tx) => {
    if (kindFilter !== 'all' && tx.kind !== kindFilter) {
      return false;
    }
    if (categoryFilter !== 'all' && tx.category_id !== categoryFilter) {
      return false;
    }
    if (normalizedQuery) {
      const noteText = (tx.note ?? '').toLowerCase();
      const categoryText = tx.category_name.toLowerCase();
      const methodText =
        PAYMENT_METHOD_LABELS[tx.payment_method].toLowerCase();
      if (
        !noteText.includes(normalizedQuery) &&
        !categoryText.includes(normalizedQuery) &&
        !methodText.includes(normalizedQuery)
      ) {
        return false;
      }
    }
    return true;
  });

  const filteredNet = filteredTransactions.reduce(
    (sum, tx) => (tx.kind === 'income' ? sum + tx.amount : sum - tx.amount),
    0,
  );

  async function handleDelete(transactionId: string) {
    setDeleteError(null);
    setDeletingId(transactionId);
    try {
      const result = await deleteTransaction(transactionId);
      if (!result.ok) {
        setDeleteError(result.error ?? 'Could not delete transaction.');
        setDeletingId(null);
        return;
      }
      setDeletingId(null);
      router.refresh();
    } catch {
      setDeleteError('Unable to delete transaction. Please try again.');
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            role="group"
            aria-label="Filter by transaction type"
            className="inline-flex w-full rounded-lg border border-slate-200 bg-slate-100 p-1 md:w-auto"
          >
            {(['all', 'expense', 'income'] as const).map((option) => {
              const isSelected = kindFilter === option;
              const label =
                option === 'all'
                  ? 'All'
                  : option === 'expense'
                    ? 'Expense'
                    : 'Income';
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleKindFilterChange(option)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors md:flex-none sm:text-sm ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center md:flex-1 md:justify-end">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none sm:w-48"
            >
              <option value="all">All categories</option>
              {visibleCategoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                aria-label="Search transactions"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search note or category..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Showing{' '}
            <strong className="font-semibold text-slate-900">
              {filteredTransactions.length}
            </strong>{' '}
            of {transactions.length} current-month{' '}
            {transactions.length === 1 ? 'transaction' : 'transactions'}
          </span>
          {filteredTransactions.length > 0 && (
            <span>
              Filtered net:{' '}
              <strong
                className={`font-mono font-semibold ${
                  filteredNet >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {filteredNet > 0 ? '+' : ''}
                {formatCurrency(filteredNet, profile.currency)}
              </strong>
            </span>
          )}
        </div>
      </section>

      {deleteError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {deleteError}
        </div>
      )}

      {transactions.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-950">
            No transactions recorded this month
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Start logging your UPI, card, cash, or bank transfer entries to see
            live cashflow and category budget progress.
          </p>
          <button
            type="button"
            onClick={onQuickAdd}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </section>
      ) : filteredTransactions.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-950">
            No matching transactions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search or changing the active type/category
            filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setKindFilter('all');
              setCategoryFilter('all');
              setSearchQuery('');
            }}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
          >
            Reset filters
          </button>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-200">
            {filteredTransactions.map((tx) => {
              const isIncome = tx.kind === 'income';
              const isDeleting = deletingId === tx.id;
              return (
                <li
                  key={tx.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:items-center">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full sm:mt-0"
                      style={{ backgroundColor: tx.category_color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-950">
                          {tx.category_name}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {PAYMENT_METHOD_LABELS[tx.payment_method]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {formatDateLabel(tx.occurred_on)}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
                    <span
                      className={`font-mono text-sm font-bold sm:text-base ${
                        isIncome ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, profile.currency)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId !== null}
                      onClick={() => handleDelete(tx.id)}
                      aria-label={`Delete ${tx.category_name} transaction`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function BudgetsSection({
  profile,
  categories,
  budgets,
  transactions,
  monthStart,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  monthStart: string;
}) {
  const router = useRouter();
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [limitInput, setLimitInput] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const personaLabel = PERSONA_PRESETS[profile.persona].label;
  const budgetItems = computeBudgetProgress(
    categories,
    budgets,
    transactions,
  );
  const totalBudget = budgetItems.reduce(
    (sum, item) => sum + item.limit_amount,
    0,
  );
  const totalSpent = budgetItems.reduce(
    (sum, item) => sum + item.spent_amount,
    0,
  );
  const totalPercentage = calculateBudgetPercentage(totalSpent, totalBudget);
  const totalStyles = getBudgetStatusStyles(totalPercentage);

  function startEditing(item: BudgetProgressItem) {
    setEditingCategoryId(item.category_id);
    setLimitInput(String(item.limit_amount));
    setEditError(null);
  }

  async function handleSaveLimit(
    event: FormEvent<HTMLFormElement>,
    categoryId: string,
  ) {
    event.preventDefault();
    setEditError(null);

    const parsed = Number(limitInput);
    if (!limitInput.trim() || !Number.isFinite(parsed) || parsed < 0) {
      setEditError('Please enter a valid limit (₹0 or greater).');
      return;
    }

    setIsSaving(true);
    try {
      const result = await updateBudgetLimit({
        categoryId,
        limitAmount: parsed,
      });

      if (!result.ok) {
        setEditError(result.error ?? 'Could not save budget limit.');
        setIsSaving(false);
        return;
      }

      setEditingCategoryId(null);
      setIsSaving(false);
      router.refresh();
    } catch {
      setEditError('Unable to save budget limit. Please try again.');
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              {personaLabel} Monthly Expense Budgets
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Savings and investments are excluded from expense limits so{' '}
              <span className="font-mono text-xs font-semibold text-slate-800">
                income - expenses
              </span>{' '}
              stays accurate.
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Total ({monthStart})
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-950 sm:text-xl">
              <span className={totalStyles.textClass}>
                {formatCurrency(totalSpent, profile.currency)}
              </span>{' '}
              <span className="text-sm font-medium text-slate-500">
                / {formatCurrency(totalBudget, profile.currency)}
              </span>
            </p>
          </div>
        </div>
      </section>

      {budgetItems.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h3 className="text-sm font-semibold text-slate-950">
            No expense categories found for {monthStart}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Expense categories from your profile will appear here once
            configured.
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200">
            {budgetItems.map((item) => {
              const isEditing = editingCategoryId === item.category_id;
              const styles = getBudgetStatusStyles(item.percentage);
              const barWidth = Math.min(100, Math.max(0, item.percentage));

              return (
                <div key={item.category_id} className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.category_color }}
                      />
                      <span className="truncate text-sm font-semibold text-slate-950">
                        {item.category_name}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${styles.badgeClass}`}
                      >
                        {item.percentage}%
                      </span>
                    </div>

                    {!isEditing && (
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="font-mono text-sm text-slate-700">
                          <span className="font-semibold text-slate-950">
                            {formatCurrency(
                              item.spent_amount,
                              profile.currency,
                            )}
                          </span>{' '}
                          / {formatCurrency(item.limit_amount, profile.currency)}
                        </div>
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          aria-label={`Edit ${item.category_name} budget`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
                        >
                          <Pencil aria-hidden="true" className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(event) =>
                        handleSaveLimit(event, item.category_id)
                      }
                      className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center"
                    >
                      <div className="relative flex-1 sm:max-w-xs">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm font-semibold text-slate-500"
                        >
                          ₹
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="100"
                          required
                          aria-label={`${item.category_name} monthly budget limit`}
                          disabled={isSaving}
                          value={limitInput}
                          onChange={(event) =>
                            setLimitInput(event.target.value)
                          }
                          className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-7 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400"
                        >
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{isSaving ? 'Saving...' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => {
                            setEditingCategoryId(null);
                            setEditError(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                        >
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                      {editError && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-red-700"
                        >
                          {editError}
                        </p>
                      )}
                    </form>
                  )}

                  <div
                    role="progressbar"
                    aria-label={`${item.category_name} budget usage`}
                    aria-valuenow={item.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${styles.barClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function InsightsSection({
  profile,
  categories,
  budgets,
  transactions,
  onQuickAdd,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  onQuickAdd: () => void;
}) {
  if (transactions.length === 0) {
    return (
      <div className="space-y-6">
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-950">
            Insights require transaction history
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            No analytics or spend breakdowns are synthesized without real
            entries. Add your first transaction to see category share, payment
            method mix, and budget threshold alerts.
          </p>
          <button
            type="button"
            onClick={onQuickAdd}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </section>
      </div>
    );
  }

  let totalExpenses = 0;
  const expenseByCategory = new Map<
    string,
    { name: string; color: string; total: number }
  >();
  const totalsByMethod = new Map<
    PaymentMethod,
    { count: number; total: number }
  >();

  for (const tx of transactions) {
    const methodEntry = totalsByMethod.get(tx.payment_method) ?? {
      count: 0,
      total: 0,
    };
    methodEntry.count += 1;
    methodEntry.total += tx.amount;
    totalsByMethod.set(tx.payment_method, methodEntry);

    if (tx.kind === 'expense') {
      totalExpenses += tx.amount;
      const existing = expenseByCategory.get(tx.category_id) ?? {
        name: tx.category_name,
        color: tx.category_color,
        total: 0,
      };
      existing.total += tx.amount;
      expenseByCategory.set(tx.category_id, existing);
    }
  }

  const topCategories = Array.from(expenseByCategory.values()).sort(
    (a, b) => b.total - a.total,
  );
  const methodMix = Array.from(totalsByMethod.entries()).sort(
    (a, b) => b[1].total - a[1].total,
  );
  const budgetAlerts = computeBudgetProgress(
    categories,
    budgets,
    transactions,
  ).filter((item) => item.limit_amount > 0 && item.percentage >= 80);

  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-950">
            Expense Breakdown by Category
          </h2>
          {topCategories.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">
              No expense entries logged yet this month.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {topCategories.map((cat) => {
                const share =
                  totalExpenses > 0
                    ? Math.round((cat.total / totalExpenses) * 100)
                    : 0;
                return (
                  <li key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium text-slate-900">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs font-semibold text-slate-800 sm:text-sm">
                        {formatCurrency(cat.total, profile.currency)} ({share}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${share}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-950">
              Payment Method Mix
            </h2>
            <ul className="mt-4 divide-y divide-slate-100">
              {methodMix.map(([method, stats]) => (
                <li
                  key={method}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {PAYMENT_METHOD_LABELS[method]}
                    </p>
                    <p className="text-xs text-slate-600">
                      {stats.count} {stats.count === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-950">
                    {formatCurrency(stats.total, profile.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-950">
              Budget Threshold Alerts
            </h2>
            {budgetAlerts.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-700">
                All budgeted expense categories are currently below 80% usage.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {budgetAlerts.map((alert) => {
                  const isOver = alert.percentage >= 100;
                  return (
                    <li
                      key={alert.category_id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        isOver
                          ? 'border-red-200 bg-red-50 text-red-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      <span className="truncate">{alert.category_name}</span>
                      <span className="shrink-0 font-mono">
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
        </div>
      </section>
    </div>
  );
}

export function DashboardClient({
  profile,
  categories,
  budgets,
  transactions,
  monthStart,
  todayDate,
  userEmail,
}: DashboardClientProps) {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const totalBudgetLimit = budgets.reduce(
    (sum, item) => sum + item.limit_amount,
    0,
  );

  return (
    <>
      <AppShell
        persona={profile.persona}
        monthlyIncome={profile.monthly_income}
        currency={profile.currency}
        totalBudgetLimit={totalBudgetLimit}
        userEmail={userEmail}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        onQuickAdd={() => setIsAddModalOpen(true)}
      >
        {activeSection === 'overview' && (
          <OverviewSection
            profile={profile}
            categories={categories}
            budgets={budgets}
            transactions={transactions}
            onNavigate={setActiveSection}
            onQuickAdd={() => setIsAddModalOpen(true)}
          />
        )}
        {activeSection === 'transactions' && (
          <TransactionsSection
            profile={profile}
            categories={categories}
            transactions={transactions}
            onQuickAdd={() => setIsAddModalOpen(true)}
          />
        )}
        {activeSection === 'budgets' && (
          <BudgetsSection
            profile={profile}
            categories={categories}
            budgets={budgets}
            transactions={transactions}
            monthStart={monthStart}
          />
        )}
        {activeSection === 'insights' && (
          <InsightsSection
            profile={profile}
            categories={categories}
            budgets={budgets}
            transactions={transactions}
            onQuickAdd={() => setIsAddModalOpen(true)}
          />
        )}
      </AppShell>

      {isAddModalOpen && (
        <AddTransactionModal
          onClose={() => setIsAddModalOpen(false)}
          categories={categories}
          defaultDate={todayDate}
        />
      )}
    </>
  );
}
