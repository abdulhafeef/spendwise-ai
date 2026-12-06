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
  type BudgetWithCategory,
  type CategoryRecord,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
  type UserPersona,
  type UserProfile,
} from '@/types/finance';

function parsePersona(value: unknown): UserPersona {
  return value === 'employee' ? 'employee' : 'student';
}

function parseTransactionType(value: unknown): TransactionType {
  return value === 'income' ? 'income' : 'expense';
}

function parsePaymentMethod(value: unknown): PaymentMethod {
  return typeof value === 'string' &&
    PAYMENT_METHODS.includes(value as PaymentMethod)
    ? (value as PaymentMethod)
    : 'upi';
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800"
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
        'id, category_id, kind, amount, payment_method, note, occurred_on, created_at',
      )
      .eq('user_id', user.id)
      .gte('occurred_on', monthStart)
      .lt('occurred_on', nextMonthStart)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (categoriesError || budgetsError || transactionsError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800"
        >
          Unable to load dashboard data:{' '}
          {categoriesError?.message ??
            budgetsError?.message ??
            transactionsError?.message}
        </div>
      </div>
    );
  }

  const profile: UserProfile = {
    id: profileRow.id,
    persona: parsePersona(profileRow.persona),
    currency: profileRow.currency || 'INR',
    monthly_income: Number(profileRow.monthly_income ?? 0),
  };

  const categories: CategoryRecord[] = (categoryRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    kind: parseTransactionType(row.kind),
    color: row.color || '#475569',
  }));

  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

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
      const category = categoriesById.get(row.category_id);
      return {
        id: row.id,
        category_id: row.category_id,
        category_name: category?.name ?? 'Uncategorized',
        category_color: category?.color ?? '#475569',
        kind: parseTransactionType(row.kind),
        amount: Number(row.amount ?? 0),
        payment_method: parsePaymentMethod(row.payment_method),
        note: row.note ?? null,
        occurred_on: row.occurred_on,
        created_at: row.created_at ?? row.occurred_on,
      };
    },
  );

  return (
    <DashboardClient
      profile={profile}
      categories={categories}
      budgets={budgets}
      transactions={transactions}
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
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
          Loading dashboard...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
