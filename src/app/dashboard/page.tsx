import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { DashboardClient } from '@/app/dashboard/DashboardClient';
import { getCurrentMonthStart } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type {
  BudgetWithCategory,
  CategoryRecord,
  TransactionType,
  UserPersona,
  UserProfile,
} from '@/types/finance';

function parsePersona(value: unknown): UserPersona {
  return value === 'employee' ? 'employee' : 'student';
}

function parseTransactionType(value: unknown): TransactionType {
  return value === 'income' ? 'income' : 'expense';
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

  const [
    { data: categoryRows, error: categoriesError },
    { data: budgetRows, error: budgetsError },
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
  ]);

  if (categoriesError || budgetsError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800"
        >
          Unable to load dashboard data:{' '}
          {categoriesError?.message ?? budgetsError?.message}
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

  return (
    <DashboardClient
      profile={profile}
      categories={categories}
      budgets={budgets}
      monthStart={monthStart}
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

