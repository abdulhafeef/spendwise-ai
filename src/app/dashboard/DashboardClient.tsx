'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Banknote,
  Check,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  addGoalContribution,
  bulkUpdateCategoryBudgets,
  createSavingsGoal,
  createWallet,
  deleteGoalContribution,
  deleteSavingsGoal,
  deleteTransaction,
  deleteWallet,
  updateBudgetLimit,
  updateGoalContribution,
  updateSavingsGoal,
  updateWalletBalance,
} from '@/app/dashboard/actions';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { AppShell, type NavSection } from '@/components/AppShell';
import { InlineAddCategoryForm } from '@/components/InlineAddCategoryForm';
import { formatCurrency, formatDateLabel } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import {
  PAYMENT_METHOD_LABELS,
  WALLET_TYPES,
  WALLET_TYPE_LABELS,
  type BudgetWithCategory,
  type CategoryRecord,
  type GoalContributionRecord,
  type PaymentMethod,
  type SavingsGoalRecord,
  type TransactionRecord,
  type TransactionType,
  type UserProfile,
  type WalletRecord,
  type WalletType,
} from '@/types/finance';

type BudgetsSubTab = 'limits' | 'goals';

interface DashboardClientProps {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  goals: SavingsGoalRecord[];
  contributions: GoalContributionRecord[];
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

function WalletTypeIcon({ type }: { type: WalletType }) {
  switch (type) {
    case 'cash':
      return <Banknote aria-hidden="true" className="h-4 w-4 text-emerald-700" />;
    case 'bank':
      return <Landmark aria-hidden="true" className="h-4 w-4 text-indigo-700" />;
    case 'upi':
      return <Smartphone aria-hidden="true" className="h-4 w-4 text-sky-700" />;
    case 'other':
      return <Wallet aria-hidden="true" className="h-4 w-4 text-slate-700" />;
  }
}

function OverviewSection({
  profile,
  categories,
  budgets,
  transactions,
  wallets,
  goals,
  onNavigate,
  onOpenGoals,
  onQuickAdd,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  goals: SavingsGoalRecord[];
  onNavigate: (section: NavSection) => void;
  onOpenGoals: () => void;
  onQuickAdd: () => void;
}) {
  const router = useRouter();
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletType, setNewWalletType] = useState<WalletType>('bank');
  const [newWalletBalance, setNewWalletBalance] = useState('0');
  const [addWalletError, setAddWalletError] = useState<string | null>(null);
  const [isAddingWallet, setIsAddingWallet] = useState(false);

  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [walletBalanceInput, setWalletBalanceInput] = useState('');
  const [walletEditError, setWalletEditError] = useState<string | null>(null);
  const [isSavingWallet, setIsSavingWallet] = useState(false);
  const [deletingWalletId, setDeletingWalletId] = useState<string | null>(null);
  const [walletActionError, setWalletActionError] = useState<string | null>(
    null,
  );

  const [showAddCategory, setShowAddCategory] = useState(false);

  const personaMeta = PERSONA_PRESETS[profile.persona];
  const totalWalletBalance = wallets.reduce(
    (sum, wallet) => sum + wallet.balance,
    0,
  );
  const totalBudget = budgets.reduce((sum, item) => sum + item.limit_amount, 0);
  const totalSavedInGoals = goals.reduce(
    (sum, goal) => sum + goal.saved_amount,
    0,
  );

  let recordedIncome = 0;
  let incomeCount = 0;
  let recordedExpenses = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    if (tx.kind === 'income') {
      recordedIncome += tx.amount;
      incomeCount += 1;
    } else {
      recordedExpenses += tx.amount;
      expenseCount += 1;
    }
  }

  const recentTransactions = transactions.slice(0, 5);
  const incomeCategories = categories.filter((c) => c.kind === 'income');
  const expenseCategories = categories.filter((c) => c.kind === 'expense');

  async function handleCreateWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddWalletError(null);

    const parsedBalance = Number(newWalletBalance);
    if (
      !newWalletName.trim() ||
      !Number.isFinite(parsedBalance) ||
      parsedBalance < 0
    ) {
      setAddWalletError(
        'Enter a wallet name and valid starting balance (₹0 or greater).',
      );
      return;
    }

    setIsAddingWallet(true);
    try {
      const result = await createWallet({
        name: newWalletName.trim(),
        type: newWalletType,
        balance: parsedBalance,
      });

      if (!result.ok) {
        setAddWalletError(result.error ?? 'Could not add wallet.');
        setIsAddingWallet(false);
        return;
      }

      setNewWalletName('');
      setNewWalletBalance('0');
      setShowAddWallet(false);
      setIsAddingWallet(false);
      router.refresh();
    } catch {
      setAddWalletError('Unable to add wallet. Please try again.');
      setIsAddingWallet(false);
    }
  }

  function startEditingWallet(wallet: WalletRecord) {
    setEditingWalletId(wallet.id);
    setWalletBalanceInput(String(wallet.balance));
    setWalletEditError(null);
    setWalletActionError(null);
  }

  async function handleSaveWalletBalance(
    event: FormEvent<HTMLFormElement>,
    walletId: string,
  ) {
    event.preventDefault();
    setWalletEditError(null);

    const parsed = Number(walletBalanceInput);
    if (!walletBalanceInput.trim() || !Number.isFinite(parsed)) {
      setWalletEditError('Enter a valid balance amount.');
      return;
    }

    setIsSavingWallet(true);
    try {
      const result = await updateWalletBalance({ walletId, balance: parsed });
      if (!result.ok) {
        setWalletEditError(result.error ?? 'Could not update balance.');
        setIsSavingWallet(false);
        return;
      }

      setEditingWalletId(null);
      setIsSavingWallet(false);
      router.refresh();
    } catch {
      setWalletEditError('Unable to update balance. Please try again.');
      setIsSavingWallet(false);
    }
  }

  async function handleDeleteWallet(walletId: string) {
    setWalletActionError(null);
    setDeletingWalletId(walletId);
    try {
      const result = await deleteWallet(walletId);
      if (!result.ok) {
        setWalletActionError(result.error ?? 'Could not delete wallet.');
        setDeletingWalletId(null);
        return;
      }
      setDeletingWalletId(null);
      router.refresh();
    } catch {
      setWalletActionError('Unable to delete wallet. Please try again.');
      setDeletingWalletId(null);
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
              Track real wallet balances, monthly inflow/outflow, and savings
              goals.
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
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Total Available Balance
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              totalWalletBalance < 0 ? 'text-red-700' : 'text-slate-950'
            }`}
          >
            {formatCurrency(totalWalletBalance, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Across {wallets.length}{' '}
            {wallets.length === 1 ? 'wallet' : 'wallets'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Money Received (This Month)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
            {formatCurrency(recordedIncome, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {incomeCount} income {incomeCount === 1 ? 'entry' : 'entries'} this
            month
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Recorded Expenses (This Month)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(recordedExpenses, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {expenseCount} {expenseCount === 1 ? 'entry' : 'entries'} · Spending
            limit: {formatCurrency(totalBudget, profile.currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Saved in Goals
            </p>
            <button
              type="button"
              onClick={onOpenGoals}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
            >
              <span>Goals</span>
              <ArrowRight aria-hidden="true" className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-indigo-700">
            {formatCurrency(totalSavedInGoals, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Across {goals.length} active{' '}
            {goals.length === 1 ? 'goal' : 'goals'}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-950">
              Wallets &amp; Accounts
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Transactions and goal savings automatically update wallet
              balances.
            </p>
          </div>

          {!showAddWallet && (
            <button
              type="button"
              onClick={() => {
                setAddWalletError(null);
                setShowAddWallet(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Add Wallet</span>
            </button>
          )}
        </div>

        {showAddWallet && (
          <form
            onSubmit={handleCreateWallet}
            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="wallet-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Wallet Name
                </label>
                <input
                  id="wallet-name"
                  type="text"
                  maxLength={50}
                  required
                  disabled={isAddingWallet}
                  value={newWalletName}
                  onChange={(event) => setNewWalletName(event.target.value)}
                  placeholder="e.g. HDFC Bank, UPI Lite"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="wallet-type"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Account Type
                </label>
                <select
                  id="wallet-type"
                  disabled={isAddingWallet}
                  value={newWalletType}
                  onChange={(event) =>
                    setNewWalletType(event.target.value as WalletType)
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                >
                  {WALLET_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {WALLET_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="wallet-balance"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Current Balance (₹)
                </label>
                <div className="relative mt-1">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                  >
                    ₹
                  </span>
                  <input
                    id="wallet-balance"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    required
                    disabled={isAddingWallet}
                    value={newWalletBalance}
                    onChange={(event) =>
                      setNewWalletBalance(event.target.value)
                    }
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            {addWalletError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {addWalletError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isAddingWallet}
                onClick={() => {
                  setShowAddWallet(false);
                  setAddWalletError(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAddingWallet}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400"
              >
                {isAddingWallet ? 'Saving...' : 'Save Wallet'}
              </button>
            </div>
          </form>
        )}

        {walletActionError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {walletActionError}
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {wallets.map((wallet) => {
            const isEditing = editingWalletId === wallet.id;
            const isDeleting = deletingWalletId === wallet.id;

            return (
              <div
                key={wallet.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      <WalletTypeIcon type={wallet.type} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-950">
                        {wallet.name}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600">
                        {WALLET_TYPE_LABELS[wallet.type]}
                      </p>
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditingWallet(wallet)}
                        aria-label={`Edit ${wallet.name} balance`}
                        className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
                      >
                        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                      {wallets.length > 1 && (
                        <button
                          type="button"
                          disabled={deletingWalletId !== null}
                          onClick={() => handleDeleteWallet(wallet.id)}
                          aria-label={`Delete ${wallet.name}`}
                          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(event) =>
                      handleSaveWalletBalance(event, wallet.id)
                    }
                    className="mt-3 space-y-2"
                  >
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                      >
                        ₹
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        required
                        aria-label={`${wallet.name} balance`}
                        disabled={isSavingWallet}
                        value={walletBalanceInput}
                        onChange={(event) =>
                          setWalletBalanceInput(event.target.value)
                        }
                        className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-7 font-mono text-sm font-bold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                      />
                    </div>
                    {walletEditError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-red-700"
                      >
                        {walletEditError}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={isSavingWallet}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
                      >
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{isSavingWallet ? 'Saving...' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingWallet}
                        onClick={() => {
                          setEditingWalletId(null);
                          setWalletEditError(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <p
                    className={`mt-3 font-mono text-lg font-bold ${
                      wallet.balance < 0 ? 'text-red-700' : 'text-slate-950'
                    }`}
                  >
                    {isDeleting
                      ? 'Removing...'
                      : formatCurrency(wallet.balance, profile.currency)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-950">
              Saved Categories
            </h3>
            {!showAddCategory && (
              <button
                type="button"
                onClick={() => setShowAddCategory(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Add Category</span>
              </button>
            )}
          </div>

          {showAddCategory && (
            <div className="mt-3">
              <InlineAddCategoryForm
                allowKindToggle
                onCancel={() => setShowAddCategory(false)}
                onCreated={() => setShowAddCategory(false)}
              />
            </div>
          )}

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
                income or expense entry to track wallet balances and spending.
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
                const isOtherWithNote =
                  tx.category_name.trim().toLowerCase() === 'other' &&
                  Boolean(tx.note);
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
                          {isOtherWithNote
                            ? `Other — ${tx.note}`
                            : tx.category_name}
                        </p>
                        <p className="truncate text-xs text-slate-600">
                          {tx.wallet_name ? `${tx.wallet_name} · ` : ''}
                          {!isOtherWithNote && tx.note ? `${tx.note} · ` : ''}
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
      const walletText = (tx.wallet_name ?? '').toLowerCase();
      if (
        !noteText.includes(normalizedQuery) &&
        !categoryText.includes(normalizedQuery) &&
        !methodText.includes(normalizedQuery) &&
        !walletText.includes(normalizedQuery)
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
                placeholder="Search note, category, wallet..."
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
            Start logging your UPI, card, cash, or bank entries to update wallet
            balances and spending progress automatically.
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
              const isOtherWithNote =
                tx.category_name.trim().toLowerCase() === 'other' &&
                Boolean(tx.note);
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
                          {isOtherWithNote
                            ? `Other — ${tx.note}`
                            : tx.category_name}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {PAYMENT_METHOD_LABELS[tx.payment_method]}
                        </span>
                        {tx.wallet_name && (
                          <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                            {tx.wallet_name}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {formatDateLabel(tx.occurred_on)}
                        {!isOtherWithNote && tx.note ? ` · ${tx.note}` : ''}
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

function BudgetsAndGoalsSection({
  profile,
  categories,
  budgets,
  transactions,
  wallets,
  goals,
  contributions,
  monthStart,
  todayDate,
  activeSubTab,
  onSubTabChange,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  transactions: TransactionRecord[];
  wallets: WalletRecord[];
  goals: SavingsGoalRecord[];
  contributions: GoalContributionRecord[];
  monthStart: string;
  todayDate: string;
  activeSubTab: BudgetsSubTab;
  onSubTabChange: (tab: BudgetsSubTab) => void;
}) {
  const router = useRouter();
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [limitInput, setLimitInput] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showAddExpenseCategory, setShowAddExpenseCategory] = useState(false);

  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [bulkLimits, setBulkLimits] = useState<Record<string, string>>({});
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [isSavingBulk, setIsSavingBulk] = useState(false);

  const [showNewGoalForm, setShowNewGoalForm] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [goalFormError, setGoalFormError] = useState<string | null>(null);
  const [isCreatingGoal, setIsCreatingGoal] = useState(false);

  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalName, setEditGoalName] = useState('');
  const [editGoalTarget, setEditGoalTarget] = useState('');
  const [editGoalError, setEditGoalError] = useState<string | null>(null);
  const [isSavingGoalEdit, setIsSavingGoalEdit] = useState(false);

  const [contributingGoalId, setContributingGoalId] = useState<string | null>(
    null,
  );
  const [contribAmount, setContribAmount] = useState('');
  const [contribWalletId, setContribWalletId] = useState<string>(
    () => wallets[0]?.id ?? '',
  );
  const [contribDate, setContribDate] = useState(todayDate);
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);
  const [isSavingContrib, setIsSavingContrib] = useState(false);
  const [deletingGoalId, setDeletingGoalId] = useState<string | null>(null);
  const [goalActionError, setGoalActionError] = useState<string | null>(null);

  const [editingContribId, setEditingContribId] = useState<string | null>(null);
  const [editContribAmount, setEditContribAmount] = useState('');
  const [editContribDate, setEditContribDate] = useState('');
  const [editContribNote, setEditContribNote] = useState('');
  const [editContribError, setEditContribError] = useState<string | null>(null);
  const [isSavingContribEdit, setIsSavingContribEdit] = useState(false);
  const [deletingContribId, setDeletingContribId] = useState<string | null>(
    null,
  );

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
  const liveBulkTotal = budgetItems.reduce((sum, item) => {
    const raw = bulkLimits[item.category_id];
    const parsed = Number(raw ?? item.limit_amount);
    return sum + (Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
  }, 0);

  const totalSavedInGoals = goals.reduce(
    (sum, goal) => sum + goal.saved_amount,
    0,
  );
  const totalGoalTargets = goals.reduce(
    (sum, goal) => sum + goal.target_amount,
    0,
  );

  const contributionsByGoal = new Map<string, GoalContributionRecord[]>();
  for (const item of contributions) {
    const list = contributionsByGoal.get(item.goal_id) ?? [];
    list.push(item);
    contributionsByGoal.set(item.goal_id, list);
  }

  function startEditing(item: BudgetProgressItem) {
    setEditingCategoryId(item.category_id);
    setLimitInput(String(item.limit_amount));
    setEditError(null);
  }

  function startBulkEdit() {
    const initial: Record<string, string> = {};
    for (const item of budgetItems) {
      initial[item.category_id] = String(item.limit_amount);
    }
    setBulkLimits(initial);
    setBulkError(null);
    setEditingCategoryId(null);
    setIsBulkEditing(true);
  }

  function handleClearAllLimits() {
    const cleared: Record<string, string> = {};
    for (const item of budgetItems) {
      cleared[item.category_id] = '0';
    }
    setBulkLimits(cleared);
    setBulkError(null);
  }

  async function handleSaveBulkLimits() {
    setBulkError(null);
    const entries: Array<{ categoryId: string; limitAmount: number }> = [];

    for (const item of budgetItems) {
      const raw = (bulkLimits[item.category_id] ?? '').trim();
      const parsed = Number(raw);
      if (!raw || !Number.isFinite(parsed) || parsed < 0) {
        setBulkError(
          `Enter a valid limit (₹0 or greater) for ${item.category_name}.`,
        );
        return;
      }
      if (parsed !== item.limit_amount) {
        entries.push({ categoryId: item.category_id, limitAmount: parsed });
      }
    }

    if (entries.length === 0) {
      setIsBulkEditing(false);
      return;
    }

    setIsSavingBulk(true);
    try {
      const result = await bulkUpdateCategoryBudgets(entries);
      if (!result.ok) {
        setBulkError(result.error ?? 'Could not save spending limits.');
        setIsSavingBulk(false);
        return;
      }

      setIsBulkEditing(false);
      setIsSavingBulk(false);
      router.refresh();
    } catch {
      setBulkError('Unable to save spending limits. Please try again.');
      setIsSavingBulk(false);
    }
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
        setEditError(result.error ?? 'Could not save spending limit.');
        setIsSaving(false);
        return;
      }

      setEditingCategoryId(null);
      setIsSaving(false);
      router.refresh();
    } catch {
      setEditError('Unable to save spending limit. Please try again.');
      setIsSaving(false);
    }
  }

  async function handleCreateGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoalFormError(null);

    const parsedTarget = Number(newGoalTarget);
    if (
      !newGoalName.trim() ||
      !Number.isFinite(parsedTarget) ||
      parsedTarget <= 0
    ) {
      setGoalFormError(
        'Enter a goal name and a target amount greater than ₹0.',
      );
      return;
    }

    setIsCreatingGoal(true);
    try {
      const result = await createSavingsGoal({
        name: newGoalName.trim(),
        targetAmount: parsedTarget,
      });

      if (!result.ok) {
        setGoalFormError(result.error ?? 'Could not create goal.');
        setIsCreatingGoal(false);
        return;
      }

      setNewGoalName('');
      setNewGoalTarget('');
      setShowNewGoalForm(false);
      setIsCreatingGoal(false);
      router.refresh();
    } catch {
      setGoalFormError('Unable to create goal. Please try again.');
      setIsCreatingGoal(false);
    }
  }

  function openContributePanel(goalId: string) {
    setContributingGoalId(goalId);
    setContribAmount('');
    setContribWalletId(wallets[0]?.id ?? '');
    setContribDate(todayDate);
    setContribNote('');
    setContribError(null);
  }

  async function handleAddContribution(
    event: FormEvent<HTMLFormElement>,
    goalId: string,
  ) {
    event.preventDefault();
    setContribError(null);

    const parsedAmount = Number(contribAmount);
    if (
      !contribAmount.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setContribError('Enter a savings amount greater than ₹0.');
      return;
    }

    if (!contribWalletId) {
      setContribError('Select a source wallet.');
      return;
    }

    setIsSavingContrib(true);
    try {
      const result = await addGoalContribution({
        goalId,
        walletId: contribWalletId,
        amount: parsedAmount,
        occurredOn: contribDate,
        note: contribNote,
      });

      if (!result.ok) {
        setContribError(result.error ?? 'Could not record savings.');
        setIsSavingContrib(false);
        return;
      }

      setContributingGoalId(null);
      setIsSavingContrib(false);
      router.refresh();
    } catch {
      setContribError('Unable to save contribution. Please try again.');
      setIsSavingContrib(false);
    }
  }

  function startEditingGoal(goal: SavingsGoalRecord) {
    setEditingGoalId(goal.id);
    setEditGoalName(goal.name);
    setEditGoalTarget(String(goal.target_amount));
    setEditGoalError(null);
    setGoalActionError(null);
    if (contributingGoalId === goal.id) {
      setContributingGoalId(null);
    }
  }

  async function handleSaveGoalEdit(
    event: FormEvent<HTMLFormElement>,
    goalId: string,
  ) {
    event.preventDefault();
    setEditGoalError(null);

    const parsedTarget = Number(editGoalTarget);
    if (
      !editGoalName.trim() ||
      !Number.isFinite(parsedTarget) ||
      parsedTarget <= 0
    ) {
      setEditGoalError(
        'Enter a goal name and target amount greater than ₹0.',
      );
      return;
    }

    setIsSavingGoalEdit(true);
    try {
      const result = await updateSavingsGoal(
        goalId,
        editGoalName.trim(),
        parsedTarget,
      );
      if (!result.ok) {
        setEditGoalError(result.error ?? 'Could not update goal.');
        setIsSavingGoalEdit(false);
        return;
      }

      setEditingGoalId(null);
      setIsSavingGoalEdit(false);
      router.refresh();
    } catch {
      setEditGoalError('Unable to update goal. Please try again.');
      setIsSavingGoalEdit(false);
    }
  }

  function startEditingContrib(item: GoalContributionRecord) {
    setEditingContribId(item.id);
    setEditContribAmount(String(item.amount));
    setEditContribDate(item.occurred_on);
    setEditContribNote(item.note ?? '');
    setEditContribError(null);
    setGoalActionError(null);
  }

  async function handleSaveContribEdit(
    event: FormEvent<HTMLFormElement>,
    contributionId: string,
  ) {
    event.preventDefault();
    setEditContribError(null);

    const parsedAmount = Number(editContribAmount);
    if (
      !editContribAmount.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setEditContribError('Enter a valid amount greater than ₹0.');
      return;
    }

    if (!editContribDate) {
      setEditContribError('Select a valid date.');
      return;
    }

    setIsSavingContribEdit(true);
    try {
      const result = await updateGoalContribution(
        contributionId,
        parsedAmount,
        editContribNote,
        editContribDate,
      );

      if (!result.ok) {
        setEditContribError(
          result.error ?? 'Could not update contribution.',
        );
        setIsSavingContribEdit(false);
        return;
      }

      setEditingContribId(null);
      setIsSavingContribEdit(false);
      router.refresh();
    } catch {
      setEditContribError('Unable to update contribution. Please try again.');
      setIsSavingContribEdit(false);
    }
  }

  async function handleDeleteContrib(contributionId: string) {
    setGoalActionError(null);
    setDeletingContribId(contributionId);
    try {
      const result = await deleteGoalContribution(contributionId);
      if (!result.ok) {
        setGoalActionError(result.error ?? 'Could not delete contribution.');
        setDeletingContribId(null);
        return;
      }

      if (editingContribId === contributionId) {
        setEditingContribId(null);
      }
      setDeletingContribId(null);
      router.refresh();
    } catch {
      setGoalActionError('Unable to delete contribution. Please try again.');
      setDeletingContribId(null);
    }
  }

  async function handleDeleteGoal(goalId: string) {
    setGoalActionError(null);
    setDeletingGoalId(goalId);
    try {
      const result = await deleteSavingsGoal(goalId);
      if (!result.ok) {
        setGoalActionError(result.error ?? 'Could not delete goal.');
        setDeletingGoalId(null);
        return;
      }
      setDeletingGoalId(null);
      router.refresh();
    } catch {
      setGoalActionError('Unable to delete goal. Please try again.');
      setDeletingGoalId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Budgets and Savings Goals"
        className="inline-flex w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'limits'}
          onClick={() => onSubTabChange('limits')}
          className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
            activeSubTab === 'limits'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:text-slate-950'
          }`}
        >
          Monthly Spending Limit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'goals'}
          onClick={() => onSubTabChange('goals')}
          className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
            activeSubTab === 'goals'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:text-slate-950'
          }`}
        >
          Savings Goals ({goals.length})
        </button>
      </div>

      {activeSubTab === 'limits' ? (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  {personaLabel} Monthly Spending Limit
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Optional category caps for monthly expenses. Savings goals and
                  investments stay separate from spending limits.
                </p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <div className="text-left sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Total Limit ({monthStart})
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-950 sm:text-xl">
                    <span className={totalStyles.textClass}>
                      {formatCurrency(totalSpent, profile.currency)}
                    </span>{' '}
                    <span className="text-sm font-medium text-slate-500">
                      /{' '}
                      {formatCurrency(
                        isBulkEditing ? liveBulkTotal : totalBudget,
                        profile.currency,
                      )}
                    </span>
                  </p>
                </div>

                {!isBulkEditing && budgetItems.length > 0 && (
                  <button
                    type="button"
                    onClick={startBulkEdit}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
                  >
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Edit All Limits</span>
                  </button>
                )}
              </div>
            </div>

            {isBulkEditing && (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-700">
                    Live Total Limit:{' '}
                    <strong className="font-mono text-sm font-bold text-slate-950">
                      {formatCurrency(liveBulkTotal, profile.currency)}
                    </strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSavingBulk}
                      onClick={handleClearAllLimits}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                    >
                      Clear All (₹0)
                    </button>
                    <button
                      type="button"
                      disabled={isSavingBulk}
                      onClick={() => {
                        setIsBulkEditing(false);
                        setBulkError(null);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSavingBulk}
                      onClick={() => void handleSaveBulkLimits()}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400"
                    >
                      <Check aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>
                        {isSavingBulk ? 'Saving...' : 'Save All Limits'}
                      </span>
                    </button>
                  </div>
                </div>
                {bulkError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {bulkError}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 border-t border-slate-100 pt-3">
              {!showAddExpenseCategory ? (
                <button
                  type="button"
                  onClick={() => setShowAddExpenseCategory(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add Custom Expense Category</span>
                </button>
              ) : (
                <InlineAddCategoryForm
                  defaultKind="expense"
                  onCancel={() => setShowAddExpenseCategory(false)}
                  onCreated={() => setShowAddExpenseCategory(false)}
                />
              )}
            </div>
          </section>

          {budgetItems.length === 0 ? (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <h3 className="text-sm font-semibold text-slate-950">
                No expense categories found for {monthStart}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Add an expense category above to configure its monthly spending
                limit.
              </p>
            </section>
          ) : (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="divide-y divide-slate-200">
                {budgetItems.map((item) => {
                  const isEditing =
                    !isBulkEditing && editingCategoryId === item.category_id;
                  const bulkNumeric = Number(
                    bulkLimits[item.category_id] ?? item.limit_amount,
                  );
                  const effectiveLimit = isBulkEditing
                    ? Number.isFinite(bulkNumeric) && bulkNumeric >= 0
                      ? bulkNumeric
                      : 0
                    : item.limit_amount;
                  const effectivePercentage = isBulkEditing
                    ? calculateBudgetPercentage(
                        item.spent_amount,
                        effectiveLimit,
                      )
                    : item.percentage;
                  const styles = getBudgetStatusStyles(effectivePercentage);
                  const barWidth = Math.min(
                    100,
                    Math.max(0, effectivePercentage),
                  );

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
                            {effectivePercentage}%
                          </span>
                        </div>

                        {isBulkEditing ? (
                          <div className="flex items-center justify-between gap-3 sm:justify-end">
                            <span className="font-mono text-xs text-slate-600">
                              {formatCurrency(
                                item.spent_amount,
                                profile.currency,
                              )}{' '}
                              spent
                            </span>
                            <div className="relative w-36">
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                              >
                                ₹
                              </span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="any"
                                aria-label={`${item.category_name} bulk spending limit`}
                                disabled={isSavingBulk}
                                value={bulkLimits[item.category_id] ?? '0'}
                                onChange={(event) =>
                                  setBulkLimits((prev) => ({
                                    ...prev,
                                    [item.category_id]: event.target.value,
                                  }))
                                }
                                className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-2.5 pl-6 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                              />
                            </div>
                          </div>
                        ) : (
                          !isEditing && (
                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <div className="font-mono text-sm text-slate-700">
                                <span className="font-semibold text-slate-950">
                                  {formatCurrency(
                                    item.spent_amount,
                                    profile.currency,
                                  )}
                                </span>{' '}
                                /{' '}
                                {formatCurrency(
                                  item.limit_amount,
                                  profile.currency,
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => startEditing(item)}
                                aria-label={`Edit ${item.category_name} spending limit`}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
                              >
                                <Pencil
                                  aria-hidden="true"
                                  className="h-3 w-3"
                                />
                                <span>Edit</span>
                              </button>
                            </div>
                          )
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
                              step="any"
                              required
                              aria-label={`${item.category_name} monthly spending limit`}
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
                              <Check
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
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
                        aria-label={`${item.category_name} spending limit usage`}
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
      ) : (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  Savings Goals
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Move money from any wallet into dedicated savings targets.
                  Saved{' '}
                  <span className="font-mono font-semibold text-slate-950">
                    {formatCurrency(totalSavedInGoals, profile.currency)}
                  </span>
                  {totalGoalTargets > 0
                    ? ` of ${formatCurrency(totalGoalTargets, profile.currency)} combined targets.`
                    : '.'}
                </p>
              </div>
              {!showNewGoalForm && (
                <button
                  type="button"
                  onClick={() => {
                    setGoalFormError(null);
                    setShowNewGoalForm(true);
                  }}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:text-sm"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  <span>New Goal</span>
                </button>
              )}
            </div>

            {showNewGoalForm && (
              <form
                onSubmit={handleCreateGoal}
                className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="goal-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Goal Name
                    </label>
                    <input
                      id="goal-name"
                      type="text"
                      maxLength={60}
                      required
                      disabled={isCreatingGoal}
                      value={newGoalName}
                      onChange={(event) => setNewGoalName(event.target.value)}
                      placeholder="e.g. New Laptop, Emergency Fund"
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="goal-target"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Target Amount (₹)
                    </label>
                    <div className="relative mt-1">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                      >
                        ₹
                      </span>
                      <input
                        id="goal-target"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        step="any"
                        required
                        disabled={isCreatingGoal}
                        value={newGoalTarget}
                        onChange={(event) =>
                          setNewGoalTarget(event.target.value)
                        }
                        placeholder="50000"
                        className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-sm font-semibold text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {goalFormError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {goalFormError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isCreatingGoal}
                    onClick={() => {
                      setShowNewGoalForm(false);
                      setGoalFormError(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingGoal}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
                  >
                    {isCreatingGoal ? 'Creating...' : 'Create Goal'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {goalActionError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {goalActionError}
            </div>
          )}

          {goals.length === 0 ? (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <PiggyBank
                aria-hidden="true"
                className="mx-auto h-8 w-8 text-slate-400"
              />
              <h3 className="mt-3 text-base font-semibold text-slate-950">
                No savings goals yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Create a goal such as &ldquo;New Laptop&rdquo; or &ldquo;Trip
                Fund&rdquo; and allocate savings directly from your wallets.
              </p>
              {!showNewGoalForm && (
                <button
                  type="button"
                  onClick={() => setShowNewGoalForm(true)}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:text-sm"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  <span>Create First Goal</span>
                </button>
              )}
            </section>
          ) : (
            <div className="space-y-4">
              {goals.map((goal) => {
                const goalContributions =
                  contributionsByGoal.get(goal.id) ?? [];
                const pct =
                  goal.target_amount > 0
                    ? Math.round((goal.saved_amount / goal.target_amount) * 100)
                    : 0;
                const barWidth = Math.min(100, Math.max(0, pct));
                const isCompleted = goal.saved_amount >= goal.target_amount;
                const isEditingGoal = editingGoalId === goal.id;
                const isContributing = contributingGoalId === goal.id;
                const isDeleting = deletingGoalId === goal.id;

                return (
                  <section
                    key={goal.id}
                    className="rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-slate-950">
                            {goal.name}
                          </h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              isCompleted
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            {pct}%{isCompleted ? ' · Goal reached' : ''}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-sm text-slate-700">
                          <span className="font-bold text-slate-950">
                            {formatCurrency(
                              goal.saved_amount,
                              profile.currency,
                            )}
                          </span>{' '}
                          /{' '}
                          {formatCurrency(
                            goal.target_amount,
                            profile.currency,
                          )}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {!isContributing && (
                          <button
                            type="button"
                            onClick={() => openContributePanel(goal.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                          >
                            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Add Savings</span>
                          </button>
                        )}
                        {!isEditingGoal && (
                          <button
                            type="button"
                            onClick={() => startEditingGoal(goal)}
                            aria-label={`Edit ${goal.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
                          >
                            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deletingGoalId !== null}
                          onClick={() => handleDeleteGoal(goal.id)}
                          aria-label={`Delete ${goal.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">
                            {isDeleting ? 'Deleting...' : 'Delete'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {isEditingGoal && (
                      <form
                        onSubmit={(event) => handleSaveGoalEdit(event, goal.id)}
                        className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                          Edit Goal
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`edit-goal-name-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Goal Name
                            </label>
                            <input
                              id={`edit-goal-name-${goal.id}`}
                              type="text"
                              maxLength={60}
                              required
                              disabled={isSavingGoalEdit}
                              value={editGoalName}
                              onChange={(event) =>
                                setEditGoalName(event.target.value)
                              }
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-goal-target-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Target Amount (₹)
                            </label>
                            <div className="relative mt-1">
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                              >
                                ₹
                              </span>
                              <input
                                id={`edit-goal-target-${goal.id}`}
                                type="number"
                                inputMode="decimal"
                                min="1"
                                step="any"
                                required
                                disabled={isSavingGoalEdit}
                                value={editGoalTarget}
                                onChange={(event) =>
                                  setEditGoalTarget(event.target.value)
                                }
                                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                              />
                            </div>
                          </div>
                        </div>

                        {editGoalError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-red-700"
                          >
                            {editGoalError}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isSavingGoalEdit}
                            onClick={() => {
                              setEditingGoalId(null);
                              setEditGoalError(null);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSavingGoalEdit}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
                          >
                            <Check aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>
                              {isSavingGoalEdit ? 'Saving...' : 'Save Goal'}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}

                    <div
                      role="progressbar"
                      aria-label={`${goal.name} savings progress`}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCompleted ? 'bg-emerald-600' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    {isContributing && (
                      <form
                        onSubmit={(event) =>
                          handleAddContribution(event, goal.id)
                        }
                        className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                          Add Savings to {goal.name}
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`contrib-amount-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Amount (₹)
                            </label>
                            <div className="relative mt-1">
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500"
                              >
                                ₹
                              </span>
                              <input
                                id={`contrib-amount-${goal.id}`}
                                type="number"
                                inputMode="decimal"
                                min="0.01"
                                step="any"
                                required
                                disabled={isSavingContrib}
                                value={contribAmount}
                                onChange={(event) =>
                                  setContribAmount(event.target.value)
                                }
                                placeholder="400"
                                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={`contrib-wallet-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              From Wallet
                            </label>
                            <select
                              id={`contrib-wallet-${goal.id}`}
                              required
                              disabled={isSavingContrib || wallets.length === 0}
                              value={contribWalletId}
                              onChange={(event) =>
                                setContribWalletId(event.target.value)
                              }
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                            >
                              {wallets.map((wallet) => (
                                <option key={wallet.id} value={wallet.id}>
                                  {wallet.name} (
                                  {formatCurrency(
                                    wallet.balance,
                                    profile.currency,
                                  )}
                                  )
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`contrib-date-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Date
                            </label>
                            <input
                              id={`contrib-date-${goal.id}`}
                              type="date"
                              required
                              disabled={isSavingContrib}
                              value={contribDate}
                              onChange={(event) =>
                                setContribDate(event.target.value)
                              }
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`contrib-note-${goal.id}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Note (optional)
                            </label>
                            <input
                              id={`contrib-note-${goal.id}`}
                              type="text"
                              maxLength={200}
                              disabled={isSavingContrib}
                              value={contribNote}
                              onChange={(event) =>
                                setContribNote(event.target.value)
                              }
                              placeholder="e.g. Monthly savings transfer"
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                            />
                          </div>
                        </div>

                        {contribError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-red-700"
                          >
                            {contribError}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isSavingContrib}
                            onClick={() => {
                              setContributingGoalId(null);
                              setContribError(null);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSavingContrib || wallets.length === 0}
                            className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:bg-slate-400"
                          >
                            {isSavingContrib ? 'Saving...' : 'Save Contribution'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Contribution History ({goalContributions.length})
                      </p>
                      {goalContributions.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">
                          No contributions yet. Tap &ldquo;Add Savings&rdquo; to
                          transfer from a wallet.
                        </p>
                      ) : (
                        <ul className="mt-2 divide-y divide-slate-100">
                          {goalContributions.map((item) => {
                            const isEditingContrib =
                              editingContribId === item.id;
                            const isDeletingContrib =
                              deletingContribId === item.id;

                            return (
                              <li key={item.id} className="py-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-slate-900">
                                      {item.wallet_name ?? 'Removed wallet'}
                                      {item.note ? ` · ${item.note}` : ''}
                                    </p>
                                    <p className="text-slate-500">
                                      {formatDateLabel(item.occurred_on)}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <span className="font-mono font-semibold text-emerald-700">
                                      +
                                      {formatCurrency(
                                        item.amount,
                                        profile.currency,
                                      )}
                                    </span>
                                    {!isEditingContrib && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={deletingContribId !== null}
                                          onClick={() =>
                                            startEditingContrib(item)
                                          }
                                          aria-label="Edit contribution"
                                          className="rounded border border-slate-200 bg-white p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                                        >
                                          <Pencil
                                            aria-hidden="true"
                                            className="h-3 w-3"
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={deletingContribId !== null}
                                          onClick={() =>
                                            void handleDeleteContrib(item.id)
                                          }
                                          aria-label="Delete contribution"
                                          className="rounded border border-slate-200 bg-white p-1 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                        >
                                          <Trash2
                                            aria-hidden="true"
                                            className={`h-3 w-3 ${
                                              isDeletingContrib
                                                ? 'opacity-40'
                                                : ''
                                            }`}
                                          />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {isEditingContrib && (
                                  <form
                                    onSubmit={(event) =>
                                      handleSaveContribEdit(event, item.id)
                                    }
                                    className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                                  >
                                    <div className="grid gap-2 sm:grid-cols-3">
                                      <div className="relative">
                                        <span
                                          aria-hidden="true"
                                          className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center font-mono text-xs font-semibold text-slate-500"
                                        >
                                          ₹
                                        </span>
                                        <input
                                          type="number"
                                          inputMode="decimal"
                                          min="0.01"
                                          step="any"
                                          required
                                          aria-label="Contribution amount"
                                          disabled={isSavingContribEdit}
                                          value={editContribAmount}
                                          onChange={(event) =>
                                            setEditContribAmount(
                                              event.target.value,
                                            )
                                          }
                                          className="block w-full rounded-md border border-slate-300 bg-white py-1.5 pr-2.5 pl-6 font-mono text-xs font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                                        />
                                      </div>

                                      <input
                                        type="date"
                                        required
                                        aria-label="Contribution date"
                                        disabled={isSavingContribEdit}
                                        value={editContribDate}
                                        onChange={(event) =>
                                          setEditContribDate(event.target.value)
                                        }
                                        className="block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                                      />

                                      <input
                                        type="text"
                                        maxLength={200}
                                        aria-label="Contribution note"
                                        disabled={isSavingContribEdit}
                                        value={editContribNote}
                                        onChange={(event) =>
                                          setEditContribNote(event.target.value)
                                        }
                                        placeholder="Note (optional)"
                                        className="block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                                      />
                                    </div>

                                    {editContribError && (
                                      <p
                                        role="alert"
                                        className="text-xs font-medium text-red-700"
                                      >
                                        {editContribError}
                                      </p>
                                    )}

                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        disabled={isSavingContribEdit}
                                        onClick={() => {
                                          setEditingContribId(null);
                                          setEditContribError(null);
                                        }}
                                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={isSavingContribEdit}
                                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
                                      >
                                        <Check
                                          aria-hidden="true"
                                          className="h-3 w-3"
                                        />
                                        <span>
                                          {isSavingContribEdit
                                            ? 'Saving...'
                                            : 'Save'}
                                        </span>
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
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
            method mix, and spending limit alerts.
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
              Spending Limit Alerts
            </h2>
            {budgetAlerts.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-700">
                All expense categories with spending limits are below 80% usage.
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
  wallets,
  goals,
  contributions,
  monthStart,
  todayDate,
  userEmail,
}: DashboardClientProps) {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [budgetsSubTab, setBudgetsSubTab] = useState<BudgetsSubTab>('limits');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const totalWalletBalance = wallets.reduce(
    (sum, wallet) => sum + wallet.balance,
    0,
  );
  const totalBudgetLimit = budgets.reduce(
    (sum, item) => sum + item.limit_amount,
    0,
  );

  function openGoalsTab() {
    setBudgetsSubTab('goals');
    setActiveSection('budgets');
  }

  return (
    <>
      <AppShell
        persona={profile.persona}
        totalWalletBalance={totalWalletBalance}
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
            wallets={wallets}
            goals={goals}
            onNavigate={setActiveSection}
            onOpenGoals={openGoalsTab}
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
          <BudgetsAndGoalsSection
            profile={profile}
            categories={categories}
            budgets={budgets}
            transactions={transactions}
            wallets={wallets}
            goals={goals}
            contributions={contributions}
            monthStart={monthStart}
            todayDate={todayDate}
            activeSubTab={budgetsSubTab}
            onSubTabChange={setBudgetsSubTab}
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
          wallets={wallets}
          currency={profile.currency}
          defaultDate={todayDate}
        />
      )}
    </>
  );
}
