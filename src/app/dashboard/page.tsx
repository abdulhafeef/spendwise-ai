import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { DashboardClient } from '@/app/dashboard/DashboardClient';
import {
  getCurrentMonthStart,
  getNextMonthStart,
  getTodayDateString,
} from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import {
  PAYMENT_METHODS,
  WALLET_TYPES,
  type BudgetWithCategory,
  type CategoryKind,
  type CategoryRecord,
  type GoalContributionRecord,
  type IouDirection,
  type IouRecord,
  type IouStatus,
  type PaymentMethod,
  type SavingsGoalRecord,
  type TransactionRecord,
  type TransactionType,
  type UserPersona,
  type UserProfile,
  type WalletRecord,
  type WalletType,
} from '@/types/finance';

function parsePersona(value: unknown): UserPersona {
  return value === 'employee' ? 'employee' : 'student';
}

function parseCategoryKind(value: unknown): CategoryKind {
  return value === 'income' ? 'income' : 'expense';
}

function parseTransactionType(value: unknown): TransactionType {
  if (value === 'income' || value === 'transfer') {
    return value;
  }
  return 'expense';
}

function parseIouDirection(value: unknown): IouDirection {
  return value === 'i_owe' ? 'i_owe' : 'owed_to_me';
}

function parseIouStatus(value: unknown): IouStatus {
  return value === 'settled' ? 'settled' : 'pending';
}

function parsePaymentMethod(value: unknown): PaymentMethod {
  return typeof value === 'string' &&
    PAYMENT_METHODS.includes(value as PaymentMethod)
    ? (value as PaymentMethod)
    : 'upi';
}

function parseWalletType(value: unknown): WalletType {
  return typeof value === 'string' &&
    WALLET_TYPES.includes(value as WalletType)
    ? (value as WalletType)
    : 'other';
}

async function DashboardLoader() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/login');
  }

  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select('id, persona, currency, monthly_income')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-[#09090B]">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800 dark:border-rose-500/20 dark:bg-[#111114] dark:text-rose-400"
        >
          Unable to load your profile: {profileError.message}
        </div>
      </div>
    );
  }

  if (!profileRow) {
    redirect('/onboarding');
  }

  const monthStart = getCurrentMonthStart();
  const nextMonthStart = getNextMonthStart();
  const todayDate = getTodayDateString();

  const [
    { data: categoryRows, error: categoriesError },
    { data: budgetRows, error: budgetsError },
    { data: transactionRows, error: transactionsError },
    { data: walletRows, error: walletsError },
    { data: goalRows, error: goalsError },
    { data: contributionRows, error: contributionsError },
    { data: iouRows, error: iousError },
  ] = await Promise.all([
    supabase
      .from('categories')
      .select('id, name, kind, color')
      .eq('user_id', user.id)
      .order('kind', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('budgets')
      .select('id, category_id, month_start, limit_amount')
      .eq('user_id', user.id)
      .eq('month_start', monthStart),
    supabase
      .from('transactions')
      .select(
        'id, category_id, wallet_id, to_wallet_id, kind, amount, payment_method, note, occurred_on, created_at',
      )
      .eq('user_id', user.id)
      .gte('occurred_on', monthStart)
      .lt('occurred_on', nextMonthStart)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('wallets')
      .select('id, name, type, balance, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('savings_goals')
      .select('id, name, target_amount, saved_amount, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('goal_contributions')
      .select(
        'id, goal_id, wallet_id, amount, note, occurred_on, created_at',
      )
      .eq('user_id', user.id)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('ious')
      .select(
        'id, friend_name, amount, direction, note, status, settled_wallet_id, settled_at, created_at',
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const queryError =
    categoriesError ??
    budgetsError ??
    transactionsError ??
    walletsError ??
    goalsError ??
    contributionsError ??
    iousError;

  if (queryError) {
    const isMigrationMissing =
      queryError.code === '42P01' ||
      queryError.code === '42703' ||
      queryError.message.toLowerCase().includes('does not exist') ||
      queryError.message.toLowerCase().includes('schema cache');

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-[#09090B]">
        <div
          role="alert"
          className="max-w-lg space-y-2 rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800 dark:border-rose-500/20 dark:bg-[#111114] dark:text-rose-400"
        >
          <p className="font-semibold">Unable to load dashboard data</p>
          <p>{queryError.message}</p>
          {isMigrationMissing && (
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Make sure you have executed{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900 dark:bg-[#18181B] dark:text-zinc-100">
                supabase/migrations/002_wallets_and_goals.sql
              </code>{' '}
              and{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900 dark:bg-[#18181B] dark:text-zinc-100">
                supabase/migrations/milestone6_complete.sql
              </code>{' '}
              in your Supabase SQL Editor.
            </p>
          )}
        </div>
      </div>
    );
  }

  // Ensure a default "Cash in Hand" wallet exists for existing users
  let resolvedWalletRows = walletRows ?? [];
  if (resolvedWalletRows.length === 0) {
    const { error: seedWalletError } = await supabase.from('wallets').upsert(
      {
        user_id: user.id,
        name: 'Cash in Hand',
        type: 'cash',
        balance: 0,
      },
      { onConflict: 'user_id,name', ignoreDuplicates: true },
    );

    if (!seedWalletError) {
      const { data: reloadedWallets } = await supabase
        .from('wallets')
        .select('id, name, type, balance, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });
      resolvedWalletRows = reloadedWallets ?? [];
    }
  }

  // Ensure "Other" exists for both Income and Expense categories
  let resolvedCategoryRows = categoryRows ?? [];
  const missingOtherKinds: CategoryKind[] = [];
  if (
    !resolvedCategoryRows.some(
      (row) => row.kind === 'income' && row.name === 'Other',
    )
  ) {
    missingOtherKinds.push('income');
  }
  if (
    !resolvedCategoryRows.some(
      (row) => row.kind === 'expense' && row.name === 'Other',
    )
  ) {
    missingOtherKinds.push('expense');
  }

  if (missingOtherKinds.length > 0) {
    const { error: seedOtherError } = await supabase
      .from('categories')
      .upsert(
        missingOtherKinds.map((kind) => ({
          user_id: user.id,
          name: 'Other',
          kind,
          color: '#64748b',
        })),
        { onConflict: 'user_id,name,kind', ignoreDuplicates: true },
      );

    if (!seedOtherError) {
      const { data: reloadedCategories } = await supabase
        .from('categories')
        .select('id, name, kind, color')
        .eq('user_id', user.id)
        .order('kind', { ascending: true })
        .order('name', { ascending: true });
      resolvedCategoryRows = reloadedCategories ?? resolvedCategoryRows;
    }
  }

  const profile: UserProfile = {
    id: profileRow.id,
    persona: parsePersona(profileRow.persona),
    currency: profileRow.currency || 'INR',
    monthly_income: Number(profileRow.monthly_income ?? 0),
  };

  const categories: CategoryRecord[] = resolvedCategoryRows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: parseCategoryKind(row.kind),
    color: row.color || '#475569',
  }));

  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

  const wallets: WalletRecord[] = resolvedWalletRows.map((row) => ({
    id: row.id,
    name: row.name,
    type: parseWalletType(row.type),
    balance: Number(row.balance ?? 0),
    created_at: row.created_at,
  }));

  const walletsById = new Map(wallets.map((wallet) => [wallet.id, wallet]));

  const budgets: BudgetWithCategory[] = (budgetRows ?? [])
    .map((row) => {
      const category = categoriesById.get(row.category_id);
      return {
        id: row.id,
        category_id: row.category_id,
        category_name: category?.name ?? 'Uncategorized',
        category_color: category?.color ?? '#475569',
        month_start: row.month_start,
        limit_amount: Number(row.limit_amount ?? 0),
      };
    })
    .sort((a, b) => a.category_name.localeCompare(b.category_name));

  const transactions: TransactionRecord[] = (transactionRows ?? []).map(
    (row) => {
      const kind = parseTransactionType(row.kind);
      const category = row.category_id
        ? categoriesById.get(row.category_id)
        : null;
      const wallet = row.wallet_id ? walletsById.get(row.wallet_id) : null;
      const toWallet = row.to_wallet_id
        ? walletsById.get(row.to_wallet_id)
        : null;
      return {
        id: row.id,
        category_id: row.category_id ?? null,
        category_name:
          kind === 'transfer'
            ? 'Wallet Transfer'
            : (category?.name ?? 'Uncategorized'),
        category_color:
          kind === 'transfer' ? '#0284c7' : (category?.color ?? '#475569'),
        wallet_id: row.wallet_id ?? null,
        wallet_name: wallet?.name ?? null,
        to_wallet_id: row.to_wallet_id ?? null,
        to_wallet_name: toWallet?.name ?? null,
        kind,
        amount: Number(row.amount ?? 0),
        payment_method: parsePaymentMethod(row.payment_method),
        note: row.note ?? null,
        occurred_on: row.occurred_on,
        created_at: row.created_at ?? row.occurred_on,
      };
    },
  );

  const goals: SavingsGoalRecord[] = (goalRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    target_amount: Number(row.target_amount ?? 0),
    saved_amount: Number(row.saved_amount ?? 0),
    created_at: row.created_at,
  }));

  const contributions: GoalContributionRecord[] = (contributionRows ?? []).map(
    (row) => {
      const wallet = row.wallet_id ? walletsById.get(row.wallet_id) : null;
      return {
        id: row.id,
        goal_id: row.goal_id,
        wallet_id: row.wallet_id ?? null,
        wallet_name: wallet?.name ?? null,
        amount: Number(row.amount ?? 0),
        note: row.note ?? null,
        occurred_on: row.occurred_on,
        created_at: row.created_at,
      };
    },
  );

  const ious: IouRecord[] = (iouRows ?? []).map((row) => {
    const settledWallet = row.settled_wallet_id
      ? walletsById.get(row.settled_wallet_id)
      : null;
    return {
      id: row.id,
      friend_name: row.friend_name,
      amount: Number(row.amount ?? 0),
      direction: parseIouDirection(row.direction),
      note: row.note ?? null,
      status: parseIouStatus(row.status),
      settled_wallet_id: row.settled_wallet_id ?? null,
      settled_wallet_name: settledWallet?.name ?? null,
      settled_at: row.settled_at ?? null,
      created_at: row.created_at,
    };
  });

  return (
    <DashboardClient
      profile={profile}
      categories={categories}
      budgets={budgets}
      transactions={transactions}
      wallets={wallets}
      goals={goals}
      contributions={contributions}
      ious={ious}
      monthStart={monthStart}
      todayDate={todayDate}
      userEmail={user.email ?? ''}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600 dark:bg-[#09090B] dark:text-zinc-400">
          Loading dashboard...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
