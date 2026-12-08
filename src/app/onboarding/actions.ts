'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentMonthStart } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import { createClient } from '@/lib/supabase/server';
import type { UserPersona } from '@/types/finance';

export interface OnboardingActionState {
  error: string | null;
}

export async function completeOnboarding(
  _prevState: OnboardingActionState,
  formData: FormData,
): Promise<OnboardingActionState> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/login');
  }

  const rawPersona = String(formData.get('persona') ?? '');
  if (rawPersona !== 'student' && rawPersona !== 'employee') {
    return { error: 'Please select a valid persona.' };
  }
  const persona: UserPersona = rawPersona;

  const rawIncome = String(formData.get('monthly_income') ?? '').trim();
  const monthlyIncome = Number(rawIncome);
  if (!rawIncome || !Number.isFinite(monthlyIncome) || monthlyIncome < 0) {
    return {
      error: 'Please enter a valid monthly income in INR (0 or greater).',
    };
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      persona,
      currency: 'INR',
      monthly_income: monthlyIncome,
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    return { error: `Failed to save profile: ${profileError.message}` };
  }

  const preset = PERSONA_PRESETS[persona];
  const categoryRows = preset.categories.map((category) => ({
    user_id: user.id,
    name: category.name,
    kind: category.kind,
    color: category.color,
  }));

  const { data: seededCategories, error: categoriesError } = await supabase
    .from('categories')
    .upsert(categoryRows, { onConflict: 'user_id,name,kind' })
    .select('id, name, kind');

  if (categoriesError) {
    return { error: `Failed to seed categories: ${categoriesError.message}` };
  }

  const expenseCategoryIds = new Map<string, string>();
  for (const row of seededCategories ?? []) {
    if (row.kind === 'expense') {
      expenseCategoryIds.set(row.name, row.id);
    }
  }

  if (expenseCategoryIds.size === 0) {
    const { data: fallbackCategories, error: fallbackError } = await supabase
      .from('categories')
      .select('id, name, kind')
      .eq('user_id', user.id)
      .eq('kind', 'expense');

    if (fallbackError) {
      return {
        error: `Failed to load seeded categories: ${fallbackError.message}`,
      };
    }

    for (const row of fallbackCategories ?? []) {
      expenseCategoryIds.set(row.name, row.id);
    }
  }

  const monthStart = getCurrentMonthStart();
  const budgetRows = preset.budgets
    .map((budget) => {
      const categoryId = expenseCategoryIds.get(budget.categoryName);
      if (!categoryId) {
        return null;
      }
      return {
        user_id: user.id,
        category_id: categoryId,
        month_start: monthStart,
        limit_amount: budget.limitAmount,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (budgetRows.length !== preset.budgets.length) {
    return {
      error: 'Could not match all starter budget limits to expense categories.',
    };
  }

  const { error: budgetsError } = await supabase
    .from('budgets')
    .upsert(budgetRows, { onConflict: 'user_id,category_id,month_start' });

  if (budgetsError) {
    return { error: `Failed to seed budgets: ${budgetsError.message}` };
  }

  const walletRows = preset.wallets.map((wallet) => ({
    user_id: user.id,
    name: wallet.name,
    type: wallet.type,
    balance: 0,
  }));

  const { error: walletError } = await supabase
    .from('wallets')
    .upsert(walletRows, { onConflict: 'user_id,name', ignoreDuplicates: true });

  if (walletError) {
    return { error: `Failed to seed default wallets: ${walletError.message}` };
  }

  revalidatePath('/dashboard');
  revalidatePath('/onboarding');
  redirect('/dashboard');
}

