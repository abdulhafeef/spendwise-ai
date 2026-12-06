'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentMonthStart } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import {
  PAYMENT_METHODS,
  type PaymentMethod,
  type TransactionType,
} from '@/types/finance';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface AddTransactionInput {
  kind: TransactionType;
  amount: number;
  categoryId: string;
  paymentMethod: PaymentMethod;
  occurredOn: string;
  note?: string;
}

export interface UpdateBudgetLimitInput {
  categoryId: string;
  limitAmount: number;
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return { supabase, user };
}

export async function addTransaction(
  input: AddTransactionInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to add transactions.' };
  }

  const { supabase, user } = auth;
  const { kind, amount, categoryId, paymentMethod, occurredOn, note } = input;

  if (kind !== 'income' && kind !== 'expense') {
    return { ok: false, error: 'Invalid transaction type.' };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Amount must be greater than ₹0.' };
  }

  const trimmedCategoryId = categoryId.trim();
  if (!trimmedCategoryId) {
    return { ok: false, error: 'Please select a category.' };
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { ok: false, error: 'Please select a valid payment method.' };
  }

  const trimmedDate = occurredOn.trim();
  if (!isValidIsoDate(trimmedDate)) {
    return { ok: false, error: 'Please enter a valid transaction date.' };
  }

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, kind')
    .eq('id', trimmedCategoryId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (categoryError) {
    return {
      ok: false,
      error: `Unable to verify category: ${categoryError.message}`,
    };
  }

  if (!category || category.kind !== kind) {
    return {
      ok: false,
      error: 'Selected category does not match this transaction type.',
    };
  }

  const trimmedNote = note?.trim() ?? '';
  const roundedAmount = Math.round(amount * 100) / 100;

  const { error: insertError } = await supabase.from('transactions').insert({
    user_id: user.id,
    category_id: category.id,
    kind,
    amount: roundedAmount,
    payment_method: paymentMethod,
    note: trimmedNote.length > 0 ? trimmedNote : null,
    occurred_on: trimmedDate,
  });

  if (insertError) {
    return {
      ok: false,
      error: `Could not add transaction: ${insertError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function deleteTransaction(
  transactionId: string,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to delete transactions.' };
  }

  const trimmedId = transactionId.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Invalid transaction identifier.' };
  }

  const { supabase, user } = auth;
  const { error: deleteError } = await supabase
    .from('transactions')
    .delete()
    .eq('id', trimmedId)
    .eq('user_id', user.id);

  if (deleteError) {
    return {
      ok: false,
      error: `Could not delete transaction: ${deleteError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function updateMonthlyIncome(
  monthlyIncome: number,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to update income.' };
  }

  if (!Number.isFinite(monthlyIncome) || monthlyIncome < 0) {
    return { ok: false, error: 'Monthly income must be ₹0 or greater.' };
  }

  const { supabase, user } = auth;
  const roundedIncome = Math.round(monthlyIncome * 100) / 100;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ monthly_income: roundedIncome })
    .eq('id', user.id);

  if (updateError) {
    return {
      ok: false,
      error: `Could not update monthly income: ${updateError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function updateBudgetLimit(
  input: UpdateBudgetLimitInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to update budgets.' };
  }

  const trimmedCategoryId = input.categoryId.trim();
  if (!trimmedCategoryId) {
    return { ok: false, error: 'Invalid budget category.' };
  }

  if (!Number.isFinite(input.limitAmount) || input.limitAmount < 0) {
    return { ok: false, error: 'Budget limit must be ₹0 or greater.' };
  }

  const { supabase, user } = auth;
  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, kind')
    .eq('id', trimmedCategoryId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (categoryError) {
    return {
      ok: false,
      error: `Unable to verify budget category: ${categoryError.message}`,
    };
  }

  if (!category || category.kind !== 'expense') {
    return {
      ok: false,
      error: 'Budget limits can only be set for expense categories.',
    };
  }

  const roundedLimit = Math.round(input.limitAmount * 100) / 100;
  const monthStart = getCurrentMonthStart();

  const { error: upsertError } = await supabase.from('budgets').upsert(
    {
      user_id: user.id,
      category_id: category.id,
      month_start: monthStart,
      limit_amount: roundedLimit,
    },
    { onConflict: 'user_id,category_id,month_start' },
  );

  if (upsertError) {
    return {
      ok: false,
      error: `Could not update budget limit: ${upsertError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

