'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentMonthStart, getTodayDateString } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import { createClient } from '@/lib/supabase/server';
import {
  PAYMENT_METHODS,
  WALLET_TYPES,
  type CategoryKind,
  type CategoryRecord,
  type IouDirection,
  type PaymentMethod,
  type TransactionType,
  type UserPersona,
  type WalletType,
} from '@/types/finance';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface CreateCategoryResult extends ActionResult {
  category?: CategoryRecord;
}

export interface AddTransactionInput {
  kind: TransactionType;
  amount: number;
  categoryId?: string | null;
  walletId: string;
  toWalletId?: string | null;
  paymentMethod: PaymentMethod;
  occurredOn: string;
  note?: string;
}

export interface CreateIouInput {
  friendName: string;
  amount: number;
  direction: IouDirection;
  note?: string;
}

export interface SettleIouInput {
  iouId: string;
  walletId: string;
}

export interface UpdateBudgetLimitInput {
  categoryId: string;
  limitAmount: number;
}

export interface BulkBudgetEntry {
  categoryId: string;
  limitAmount: number;
}

export interface CreateWalletInput {
  name: string;
  type: WalletType;
  balance: number;
}

export interface UpdateWalletBalanceInput {
  walletId: string;
  balance: number;
}

export interface CreateCategoryInput {
  name: string;
  kind: CategoryKind;
  color?: string;
}

export interface CreateSavingsGoalInput {
  name: string;
  targetAmount: number;
  initialSaved?: number;
}

export interface AddGoalContributionInput {
  goalId: string;
  walletId: string;
  amount: number;
  occurredOn: string;
  note?: string;
}

function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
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

function isValidHexColor(value: string | undefined): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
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
  const {
    kind,
    amount,
    categoryId,
    walletId,
    toWalletId,
    paymentMethod,
    occurredOn,
    note,
  } = input;

  if (kind !== 'income' && kind !== 'expense' && kind !== 'transfer') {
    return { ok: false, error: 'Invalid transaction type.' };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Amount must be greater than ₹0.' };
  }

  const trimmedWalletId = walletId.trim();
  if (!trimmedWalletId) {
    return {
      ok: false,
      error:
        kind === 'transfer'
          ? 'Please select a From Wallet.'
          : 'Please select a wallet.',
    };
  }

  const trimmedDate = occurredOn.trim();
  if (!isValidIsoDate(trimmedDate)) {
    return { ok: false, error: 'Please enter a valid transaction date.' };
  }

  const trimmedNote = note?.trim() ?? '';
  const roundedAmount = roundAmount(amount);
  const resolvedPaymentMethod: PaymentMethod = PAYMENT_METHODS.includes(
    paymentMethod,
  )
    ? paymentMethod
    : kind === 'transfer'
      ? 'bank_transfer'
      : 'upi';

  if (kind === 'transfer') {
    const trimmedToWalletId = (toWalletId ?? '').trim();
    if (!trimmedToWalletId) {
      return { ok: false, error: 'Please select a To Wallet.' };
    }
    if (trimmedWalletId === trimmedToWalletId) {
      return {
        ok: false,
        error: 'From Wallet and To Wallet must be different.',
      };
    }

    const [
      { data: fromWallet, error: fromWalletError },
      { data: toWallet, error: toWalletError },
    ] = await Promise.all([
      supabase
        .from('wallets')
        .select('id, balance')
        .eq('id', trimmedWalletId)
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('wallets')
        .select('id, balance')
        .eq('id', trimmedToWalletId)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (fromWalletError || toWalletError) {
      return {
        ok: false,
        error: `Unable to verify wallets: ${(fromWalletError ?? toWalletError)?.message}`,
      };
    }

    if (!fromWallet || !toWallet) {
      return {
        ok: false,
        error: 'One or both selected wallets could not be found.',
      };
    }

    const { data: insertedTx, error: insertError } = await supabase
      .from('transactions')
      .insert({
        user_id: user.id,
        category_id: null,
        wallet_id: fromWallet.id,
        to_wallet_id: toWallet.id,
        kind: 'transfer',
        amount: roundedAmount,
        payment_method: resolvedPaymentMethod,
        note: trimmedNote.length > 0 ? trimmedNote : null,
        occurred_on: trimmedDate,
      })
      .select('id')
      .single();

    if (insertError || !insertedTx) {
      return {
        ok: false,
        error: `Could not add transfer: ${insertError?.message ?? 'Unknown error'}`,
      };
    }

    const oldFromBalance = Number(fromWallet.balance ?? 0);
    const oldToBalance = Number(toWallet.balance ?? 0);
    const nextFromBalance = roundAmount(oldFromBalance - roundedAmount);
    const nextToBalance = roundAmount(oldToBalance + roundedAmount);

    const { error: fromUpdateError } = await supabase
      .from('wallets')
      .update({ balance: nextFromBalance })
      .eq('id', fromWallet.id)
      .eq('user_id', user.id);

    if (fromUpdateError) {
      await supabase
        .from('transactions')
        .delete()
        .eq('id', insertedTx.id)
        .eq('user_id', user.id);

      return {
        ok: false,
        error: `Could not update From Wallet balance: ${fromUpdateError.message}`,
      };
    }

    const { error: toUpdateError } = await supabase
      .from('wallets')
      .update({ balance: nextToBalance })
      .eq('id', toWallet.id)
      .eq('user_id', user.id);

    if (toUpdateError) {
      await Promise.all([
        supabase
          .from('wallets')
          .update({ balance: oldFromBalance })
          .eq('id', fromWallet.id)
          .eq('user_id', user.id),
        supabase
          .from('transactions')
          .delete()
          .eq('id', insertedTx.id)
          .eq('user_id', user.id),
      ]);

      return {
        ok: false,
        error: `Could not update To Wallet balance: ${toUpdateError.message}`,
      };
    }

    revalidatePath('/dashboard');
    return { ok: true };
  }

  const trimmedCategoryId = (categoryId ?? '').trim();
  if (!trimmedCategoryId) {
    return { ok: false, error: 'Please select a category.' };
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { ok: false, error: 'Please select a valid payment method.' };
  }

  const [
    { data: category, error: categoryError },
    { data: wallet, error: walletError },
  ] = await Promise.all([
    supabase
      .from('categories')
      .select('id, kind')
      .eq('id', trimmedCategoryId)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', trimmedWalletId)
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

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

  if (walletError) {
    return {
      ok: false,
      error: `Unable to verify wallet: ${walletError.message}`,
    };
  }

  if (!wallet) {
    return { ok: false, error: 'Selected wallet could not be found.' };
  }

  const { data: insertedTx, error: insertError } = await supabase
    .from('transactions')
    .insert({
      user_id: user.id,
      category_id: category.id,
      wallet_id: wallet.id,
      to_wallet_id: null,
      kind,
      amount: roundedAmount,
      payment_method: resolvedPaymentMethod,
      note: trimmedNote.length > 0 ? trimmedNote : null,
      occurred_on: trimmedDate,
    })
    .select('id')
    .single();

  if (insertError || !insertedTx) {
    return {
      ok: false,
      error: `Could not add transaction: ${insertError?.message ?? 'Unknown error'}`,
    };
  }

  const delta = kind === 'income' ? roundedAmount : -roundedAmount;
  const nextBalance = roundAmount(Number(wallet.balance ?? 0) + delta);

  const { error: balanceUpdateError } = await supabase
    .from('wallets')
    .update({ balance: nextBalance })
    .eq('id', wallet.id)
    .eq('user_id', user.id);

  if (balanceUpdateError) {
    await supabase
      .from('transactions')
      .delete()
      .eq('id', insertedTx.id)
      .eq('user_id', user.id);

    return {
      ok: false,
      error: `Could not update wallet balance: ${balanceUpdateError.message}`,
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
  const { data: existingTx, error: fetchError } = await supabase
    .from('transactions')
    .select('id, kind, amount, wallet_id, to_wallet_id')
    .eq('id', trimmedId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchError) {
    return {
      ok: false,
      error: `Could not locate transaction: ${fetchError.message}`,
    };
  }

  if (!existingTx) {
    return { ok: false, error: 'Transaction not found.' };
  }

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

  const txAmount = Number(existingTx.amount ?? 0);

  if (existingTx.kind === 'transfer') {
    const [fromRes, toRes] = await Promise.all([
      existingTx.wallet_id
        ? supabase
            .from('wallets')
            .select('id, balance')
            .eq('id', existingTx.wallet_id)
            .eq('user_id', user.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      existingTx.to_wallet_id
        ? supabase
            .from('wallets')
            .select('id, balance')
            .eq('id', existingTx.to_wallet_id)
            .eq('user_id', user.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    const fromWallet = fromRes.data;
    const toWallet = toRes.data;
    const oldFromBalance = fromWallet ? Number(fromWallet.balance ?? 0) : 0;

    if (fromWallet) {
      const { error: fromError } = await supabase
        .from('wallets')
        .update({ balance: roundAmount(oldFromBalance + txAmount) })
        .eq('id', fromWallet.id)
        .eq('user_id', user.id);

      if (fromError) {
        return {
          ok: false,
          error: `Transfer deleted, but From Wallet refund failed: ${fromError.message}`,
        };
      }
    }

    if (toWallet) {
      const nextToBalance = roundAmount(
        Number(toWallet.balance ?? 0) - txAmount,
      );
      const { error: toError } = await supabase
        .from('wallets')
        .update({ balance: nextToBalance })
        .eq('id', toWallet.id)
        .eq('user_id', user.id);

      if (toError) {
        if (fromWallet) {
          await supabase
            .from('wallets')
            .update({ balance: oldFromBalance })
            .eq('id', fromWallet.id)
            .eq('user_id', user.id);
        }
        return {
          ok: false,
          error: `Transfer deleted, but To Wallet reversal failed: ${toError.message}`,
        };
      }
    }

    revalidatePath('/dashboard');
    return { ok: true };
  }

  if (existingTx.wallet_id) {
    const { data: wallet } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', existingTx.wallet_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (wallet) {
      const reverseDelta =
        existingTx.kind === 'income' ? -txAmount : txAmount;
      const nextBalance = roundAmount(
        Number(wallet.balance ?? 0) + reverseDelta,
      );

      const { error: walletError } = await supabase
        .from('wallets')
        .update({ balance: nextBalance })
        .eq('id', wallet.id)
        .eq('user_id', user.id);

      if (walletError) {
        return {
          ok: false,
          error: `Transaction deleted, but wallet balance reversal failed: ${walletError.message}`,
        };
      }
    }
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
  const roundedIncome = roundAmount(monthlyIncome);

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

  const roundedLimit = roundAmount(input.limitAmount);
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

export async function bulkUpdateCategoryBudgets(
  entries: BulkBudgetEntry[],
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to update budgets.' };
  }

  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, error: 'No budget limits provided to update.' };
  }

  const normalizedEntries = entries.map((entry) => ({
    categoryId: entry.categoryId.trim(),
    limitAmount: entry.limitAmount,
  }));

  for (const entry of normalizedEntries) {
    if (!entry.categoryId) {
      return { ok: false, error: 'Invalid budget category.' };
    }
    if (!Number.isFinite(entry.limitAmount) || entry.limitAmount < 0) {
      return { ok: false, error: 'All budget limits must be ₹0 or greater.' };
    }
  }

  const { supabase, user } = auth;
  const uniqueCategoryIds = Array.from(
    new Set(normalizedEntries.map((entry) => entry.categoryId)),
  );

  const { data: validCategories, error: categoriesError } = await supabase
    .from('categories')
    .select('id')
    .eq('user_id', user.id)
    .eq('kind', 'expense')
    .in('id', uniqueCategoryIds);

  if (categoriesError) {
    return {
      ok: false,
      error: `Unable to verify budget categories: ${categoriesError.message}`,
    };
  }

  const validCategorySet = new Set(
    (validCategories ?? []).map((row) => row.id),
  );
  if (validCategorySet.size !== uniqueCategoryIds.length) {
    return {
      ok: false,
      error: 'One or more selected categories are not valid expense categories.',
    };
  }

  const monthStart = getCurrentMonthStart();
  const dedupedByCategory = new Map<string, number>();
  for (const entry of normalizedEntries) {
    dedupedByCategory.set(entry.categoryId, roundAmount(entry.limitAmount));
  }

  const rows = Array.from(dedupedByCategory.entries()).map(
    ([categoryId, limitAmount]) => ({
      user_id: user.id,
      category_id: categoryId,
      month_start: monthStart,
      limit_amount: limitAmount,
    }),
  );

  const { error: upsertError } = await supabase
    .from('budgets')
    .upsert(rows, { onConflict: 'user_id,category_id,month_start' });

  if (upsertError) {
    return {
      ok: false,
      error: `Could not update spending limits: ${upsertError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function createWallet(
  input: CreateWalletInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to add a wallet.' };
  }

  const trimmedName = input.name.trim();
  if (!trimmedName || trimmedName.length > 50) {
    return {
      ok: false,
      error: 'Please enter a wallet name (1–50 characters).',
    };
  }

  if (!WALLET_TYPES.includes(input.type)) {
    return { ok: false, error: 'Please select a valid wallet type.' };
  }

  if (!Number.isFinite(input.balance) || input.balance < 0) {
    return {
      ok: false,
      error: 'Starting balance must be ₹0 or greater.',
    };
  }

  const { supabase, user } = auth;
  const { error: insertError } = await supabase.from('wallets').insert({
    user_id: user.id,
    name: trimmedName,
    type: input.type,
    balance: roundAmount(input.balance),
  });

  if (insertError) {
    if (insertError.code === '23505') {
      return {
        ok: false,
        error: `A wallet named "${trimmedName}" already exists.`,
      };
    }
    return {
      ok: false,
      error: `Could not create wallet: ${insertError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function updateWalletBalance(
  input: UpdateWalletBalanceInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to update wallets.' };
  }

  const trimmedId = input.walletId.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Invalid wallet.' };
  }

  if (!Number.isFinite(input.balance)) {
    return { ok: false, error: 'Please enter a valid balance amount.' };
  }

  const { supabase, user } = auth;
  const { error: updateError } = await supabase
    .from('wallets')
    .update({ balance: roundAmount(input.balance) })
    .eq('id', trimmedId)
    .eq('user_id', user.id);

  if (updateError) {
    return {
      ok: false,
      error: `Could not update wallet balance: ${updateError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function deleteWallet(walletId: string): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to delete wallets.' };
  }

  const trimmedId = walletId.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Invalid wallet.' };
  }

  const { supabase, user } = auth;
  const { count, error: countError } = await supabase
    .from('wallets')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  if (countError) {
    return {
      ok: false,
      error: `Unable to verify wallets: ${countError.message}`,
    };
  }

  if ((count ?? 0) <= 1) {
    return {
      ok: false,
      error: 'You must keep at least one wallet.',
    };
  }

  const { error: deleteError } = await supabase
    .from('wallets')
    .delete()
    .eq('id', trimmedId)
    .eq('user_id', user.id);

  if (deleteError) {
    return {
      ok: false,
      error: `Could not delete wallet: ${deleteError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function createCategory(
  input: CreateCategoryInput,
): Promise<CreateCategoryResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to add categories.' };
  }

  const trimmedName = input.name.trim();
  if (!trimmedName || trimmedName.length > 40) {
    return {
      ok: false,
      error: 'Please enter a category name (1–40 characters).',
    };
  }

  if (input.kind !== 'income' && input.kind !== 'expense') {
    return { ok: false, error: 'Invalid category type.' };
  }

  const color = isValidHexColor(input.color)
    ? input.color
    : input.kind === 'income'
      ? '#059669'
      : '#2563eb';

  const { supabase, user } = auth;
  const { data: inserted, error: insertError } = await supabase
    .from('categories')
    .insert({
      user_id: user.id,
      name: trimmedName,
      kind: input.kind,
      color,
    })
    .select('id, name, kind, color')
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === '23505') {
      return {
        ok: false,
        error: `Category "${trimmedName}" already exists for ${input.kind}.`,
      };
    }
    return {
      ok: false,
      error: `Could not create category: ${insertError?.message ?? 'Unknown error'}`,
    };
  }

  revalidatePath('/dashboard');
  return {
    ok: true,
    category: {
      id: inserted.id,
      name: inserted.name,
      kind: inserted.kind === 'income' ? 'income' : 'expense',
      color: inserted.color || color,
    },
  };
}

export async function createSavingsGoal(
  input: CreateSavingsGoalInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to create goals.' };
  }

  const trimmedName = input.name.trim();
  if (!trimmedName || trimmedName.length > 60) {
    return {
      ok: false,
      error: 'Please enter a goal name (1–60 characters).',
    };
  }

  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    return {
      ok: false,
      error: 'Target amount must be greater than ₹0.',
    };
  }

  const rawInitialSaved = input.initialSaved ?? 0;
  if (!Number.isFinite(rawInitialSaved) || rawInitialSaved < 0) {
    return {
      ok: false,
      error: 'Already saved amount must be ₹0 or greater.',
    };
  }

  const roundedInitialSaved = roundAmount(rawInitialSaved);
  const { supabase, user } = auth;

  const { data: createdGoal, error: insertError } = await supabase
    .from('savings_goals')
    .insert({
      user_id: user.id,
      name: trimmedName,
      target_amount: roundAmount(input.targetAmount),
      saved_amount: roundedInitialSaved,
    })
    .select('id')
    .single();

  if (insertError || !createdGoal) {
    return {
      ok: false,
      error: `Could not create savings goal: ${insertError?.message ?? 'Unknown error'}`,
    };
  }

  if (roundedInitialSaved > 0) {
    const { error: contribError } = await supabase
      .from('goal_contributions')
      .insert({
        user_id: user.id,
        goal_id: createdGoal.id,
        wallet_id: null,
        amount: roundedInitialSaved,
        note: 'Previous Savings (Opening Balance)',
        occurred_on: getTodayDateString(),
      });

    if (contribError) {
      await supabase
        .from('savings_goals')
        .delete()
        .eq('id', createdGoal.id)
        .eq('user_id', user.id);

      return {
        ok: false,
        error: `Could not record opening balance contribution: ${contribError.message}`,
      };
    }
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function addGoalContribution(
  input: AddGoalContributionInput,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to add savings.' };
  }

  const trimmedGoalId = input.goalId.trim();
  const trimmedWalletId = input.walletId.trim();
  if (!trimmedGoalId || !trimmedWalletId) {
    return { ok: false, error: 'Please select a valid goal and wallet.' };
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Savings amount must be greater than ₹0.' };
  }

  const trimmedDate = input.occurredOn.trim();
  if (!isValidIsoDate(trimmedDate)) {
    return { ok: false, error: 'Please enter a valid date.' };
  }

  const { supabase, user } = auth;
  const [
    { data: goal, error: goalError },
    { data: wallet, error: walletError },
  ] = await Promise.all([
    supabase
      .from('savings_goals')
      .select('id, saved_amount')
      .eq('id', trimmedGoalId)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', trimmedWalletId)
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  if (goalError) {
    return { ok: false, error: `Unable to verify goal: ${goalError.message}` };
  }
  if (!goal) {
    return { ok: false, error: 'Savings goal not found.' };
  }

  if (walletError) {
    return {
      ok: false,
      error: `Unable to verify wallet: ${walletError.message}`,
    };
  }
  if (!wallet) {
    return { ok: false, error: 'Selected wallet not found.' };
  }

  const roundedAmount = roundAmount(input.amount);
  const trimmedNote = input.note?.trim() ?? '';

  const { data: contribution, error: insertError } = await supabase
    .from('goal_contributions')
    .insert({
      user_id: user.id,
      goal_id: goal.id,
      wallet_id: wallet.id,
      amount: roundedAmount,
      note: trimmedNote.length > 0 ? trimmedNote : null,
      occurred_on: trimmedDate,
    })
    .select('id')
    .single();

  if (insertError || !contribution) {
    return {
      ok: false,
      error: `Could not record savings contribution: ${insertError?.message ?? 'Unknown error'}`,
    };
  }

  const previousSaved = Number(goal.saved_amount ?? 0);
  const nextSaved = roundAmount(previousSaved + roundedAmount);

  const { error: goalUpdateError } = await supabase
    .from('savings_goals')
    .update({ saved_amount: nextSaved })
    .eq('id', goal.id)
    .eq('user_id', user.id);

  if (goalUpdateError) {
    await supabase
      .from('goal_contributions')
      .delete()
      .eq('id', contribution.id)
      .eq('user_id', user.id);
    return {
      ok: false,
      error: `Could not update goal progress: ${goalUpdateError.message}`,
    };
  }

  const nextBalance = roundAmount(Number(wallet.balance ?? 0) - roundedAmount);
  const { error: walletUpdateError } = await supabase
    .from('wallets')
    .update({ balance: nextBalance })
    .eq('id', wallet.id)
    .eq('user_id', user.id);

  if (walletUpdateError) {
    await Promise.all([
      supabase
        .from('savings_goals')
        .update({ saved_amount: previousSaved })
        .eq('id', goal.id)
        .eq('user_id', user.id),
      supabase
        .from('goal_contributions')
        .delete()
        .eq('id', contribution.id)
        .eq('user_id', user.id),
    ]);

    return {
      ok: false,
      error: `Could not deduct from wallet balance: ${walletUpdateError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function deleteSavingsGoal(
  goalId: string,
  returnWalletId?: string,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to delete goals.' };
  }

  const trimmedId = goalId.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Invalid goal.' };
  }

  const { supabase, user } = auth;
  const { data: goal, error: goalFetchError } = await supabase
    .from('savings_goals')
    .select('id, saved_amount')
    .eq('id', trimmedId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (goalFetchError) {
    return {
      ok: false,
      error: `Unable to locate goal: ${goalFetchError.message}`,
    };
  }
  if (!goal) {
    return { ok: false, error: 'Savings goal not found.' };
  }

  const savedAmount = roundAmount(Number(goal.saved_amount ?? 0));
  const trimmedWalletId = returnWalletId?.trim() ?? '';

  if (savedAmount > 0) {
    if (!trimmedWalletId) {
      return {
        ok: false,
        error: 'Please select a wallet to return your saved money to.',
      };
    }

    const { data: wallet, error: walletFetchError } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', trimmedWalletId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (walletFetchError) {
      return {
        ok: false,
        error: `Unable to verify selected wallet: ${walletFetchError.message}`,
      };
    }
    if (!wallet) {
      return { ok: false, error: 'Selected return wallet could not be found.' };
    }

    const oldBalance = Number(wallet.balance ?? 0);
    const nextBalance = roundAmount(oldBalance + savedAmount);

    const { error: walletUpdateError } = await supabase
      .from('wallets')
      .update({ balance: nextBalance })
      .eq('id', wallet.id)
      .eq('user_id', user.id);

    if (walletUpdateError) {
      return {
        ok: false,
        error: `Could not return money to wallet: ${walletUpdateError.message}`,
      };
    }

    const { error: deleteError } = await supabase
      .from('savings_goals')
      .delete()
      .eq('id', trimmedId)
      .eq('user_id', user.id);

    if (deleteError) {
      await supabase
        .from('wallets')
        .update({ balance: oldBalance })
        .eq('id', wallet.id)
        .eq('user_id', user.id);

      return {
        ok: false,
        error: `Could not delete goal: ${deleteError.message}`,
      };
    }

    revalidatePath('/dashboard');
    return { ok: true };
  }

  const { error: deleteError } = await supabase
    .from('savings_goals')
    .delete()
    .eq('id', trimmedId)
    .eq('user_id', user.id);

  if (deleteError) {
    return {
      ok: false,
      error: `Could not delete goal: ${deleteError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function updateSavingsGoal(
  goalId: string,
  name: string,
  targetAmount: number,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to update goals.' };
  }

  const trimmedGoalId = goalId.trim();
  if (!trimmedGoalId) {
    return { ok: false, error: 'Invalid goal.' };
  }

  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 60) {
    return {
      ok: false,
      error: 'Please enter a goal name (1–60 characters).',
    };
  }

  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return { ok: false, error: 'Target amount must be greater than ₹0.' };
  }

  const { supabase, user } = auth;
  const { error: updateError } = await supabase
    .from('savings_goals')
    .update({
      name: trimmedName,
      target_amount: roundAmount(targetAmount),
    })
    .eq('id', trimmedGoalId)
    .eq('user_id', user.id);

  if (updateError) {
    return {
      ok: false,
      error: `Could not update goal: ${updateError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function updateGoalContribution(
  contributionId: string,
  newAmount: number,
  newNote: string | null | undefined,
  newDate: string,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return {
      ok: false,
      error: 'You must be signed in to update contributions.',
    };
  }

  const trimmedContribId = contributionId.trim();
  if (!trimmedContribId) {
    return { ok: false, error: 'Invalid contribution.' };
  }

  if (!Number.isFinite(newAmount) || newAmount <= 0) {
    return { ok: false, error: 'Savings amount must be greater than ₹0.' };
  }

  const trimmedDate = newDate.trim();
  if (!isValidIsoDate(trimmedDate)) {
    return { ok: false, error: 'Please enter a valid date.' };
  }

  const { supabase, user } = auth;
  const { data: existingContrib, error: contribFetchError } = await supabase
    .from('goal_contributions')
    .select('id, goal_id, wallet_id, amount, note, occurred_on')
    .eq('id', trimmedContribId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (contribFetchError) {
    return {
      ok: false,
      error: `Unable to load contribution: ${contribFetchError.message}`,
    };
  }
  if (!existingContrib) {
    return { ok: false, error: 'Contribution not found.' };
  }

  const { data: goal, error: goalFetchError } = await supabase
    .from('savings_goals')
    .select('id, saved_amount')
    .eq('id', existingContrib.goal_id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (goalFetchError || !goal) {
    return {
      ok: false,
      error: `Unable to locate linked goal: ${goalFetchError?.message ?? 'Not found'}`,
    };
  }

  let linkedWallet: { id: string; balance: number } | null = null;
  if (existingContrib.wallet_id) {
    const { data: walletRow, error: walletFetchError } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', existingContrib.wallet_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (walletFetchError) {
      return {
        ok: false,
        error: `Unable to verify linked wallet: ${walletFetchError.message}`,
      };
    }

    if (walletRow) {
      linkedWallet = {
        id: walletRow.id,
        balance: Number(walletRow.balance ?? 0),
      };
    }
  }

  const oldAmount = Number(existingContrib.amount ?? 0);
  const roundedNewAmount = roundAmount(newAmount);
  const amountDiff = roundAmount(roundedNewAmount - oldAmount);
  const trimmedNote = newNote?.trim() ?? '';
  const nextNote = trimmedNote.length > 0 ? trimmedNote : null;

  const { error: contribUpdateError } = await supabase
    .from('goal_contributions')
    .update({
      amount: roundedNewAmount,
      note: nextNote,
      occurred_on: trimmedDate,
    })
    .eq('id', existingContrib.id)
    .eq('user_id', user.id);

  if (contribUpdateError) {
    return {
      ok: false,
      error: `Could not update contribution: ${contribUpdateError.message}`,
    };
  }

  const oldGoalSaved = Number(goal.saved_amount ?? 0);
  const nextGoalSaved = Math.max(0, roundAmount(oldGoalSaved + amountDiff));

  if (amountDiff !== 0) {
    const { error: goalUpdateError } = await supabase
      .from('savings_goals')
      .update({ saved_amount: nextGoalSaved })
      .eq('id', goal.id)
      .eq('user_id', user.id);

    if (goalUpdateError) {
      await supabase
        .from('goal_contributions')
        .update({
          amount: oldAmount,
          note: existingContrib.note,
          occurred_on: existingContrib.occurred_on,
        })
        .eq('id', existingContrib.id)
        .eq('user_id', user.id);

      return {
        ok: false,
        error: `Could not update goal total: ${goalUpdateError.message}`,
      };
    }

    if (linkedWallet) {
      const nextWalletBalance = roundAmount(linkedWallet.balance - amountDiff);
      const { error: walletUpdateError } = await supabase
        .from('wallets')
        .update({ balance: nextWalletBalance })
        .eq('id', linkedWallet.id)
        .eq('user_id', user.id);

      if (walletUpdateError) {
        await Promise.all([
          supabase
            .from('savings_goals')
            .update({ saved_amount: oldGoalSaved })
            .eq('id', goal.id)
            .eq('user_id', user.id),
          supabase
            .from('goal_contributions')
            .update({
              amount: oldAmount,
              note: existingContrib.note,
              occurred_on: existingContrib.occurred_on,
            })
            .eq('id', existingContrib.id)
            .eq('user_id', user.id),
        ]);

        return {
          ok: false,
          error: `Could not adjust linked wallet balance: ${walletUpdateError.message}`,
        };
      }
    }
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function deleteGoalContribution(
  contributionId: string,
  returnWalletId?: string,
): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return {
      ok: false,
      error: 'You must be signed in to delete contributions.',
    };
  }

  const trimmedContribId = contributionId.trim();
  if (!trimmedContribId) {
    return { ok: false, error: 'Invalid contribution.' };
  }

  const { supabase, user } = auth;
  const { data: existingContrib, error: contribFetchError } = await supabase
    .from('goal_contributions')
    .select('id, goal_id, wallet_id, amount')
    .eq('id', trimmedContribId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (contribFetchError) {
    return {
      ok: false,
      error: `Unable to locate contribution: ${contribFetchError.message}`,
    };
  }
  if (!existingContrib) {
    return { ok: false, error: 'Contribution not found.' };
  }

  const { data: goal, error: goalFetchError } = await supabase
    .from('savings_goals')
    .select('id, saved_amount')
    .eq('id', existingContrib.goal_id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (goalFetchError || !goal) {
    return {
      ok: false,
      error: `Unable to locate linked goal: ${goalFetchError?.message ?? 'Not found'}`,
    };
  }

  const explicitReturnWalletId = returnWalletId?.trim() ?? '';
  const targetWalletId =
    explicitReturnWalletId || existingContrib.wallet_id || '';

  let targetWallet: { id: string; balance: number } | null = null;
  if (targetWalletId) {
    const { data: walletRow, error: walletFetchError } = await supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', targetWalletId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (walletFetchError) {
      return {
        ok: false,
        error: `Unable to verify return wallet: ${walletFetchError.message}`,
      };
    }

    if (!walletRow && explicitReturnWalletId) {
      return {
        ok: false,
        error: 'Selected return wallet could not be found.',
      };
    }

    if (walletRow) {
      targetWallet = {
        id: walletRow.id,
        balance: Number(walletRow.balance ?? 0),
      };
    }
  }

  const contribAmount = Number(existingContrib.amount ?? 0);
  const oldGoalSaved = Number(goal.saved_amount ?? 0);
  const nextGoalSaved = Math.max(0, roundAmount(oldGoalSaved - contribAmount));

  if (targetWallet) {
    const nextWalletBalance = roundAmount(targetWallet.balance + contribAmount);
    const { error: walletUpdateError } = await supabase
      .from('wallets')
      .update({ balance: nextWalletBalance })
      .eq('id', targetWallet.id)
      .eq('user_id', user.id);

    if (walletUpdateError) {
      return {
        ok: false,
        error: `Could not return money to wallet: ${walletUpdateError.message}`,
      };
    }
  }

  const { error: goalUpdateError } = await supabase
    .from('savings_goals')
    .update({ saved_amount: nextGoalSaved })
    .eq('id', goal.id)
    .eq('user_id', user.id);

  if (goalUpdateError) {
    if (targetWallet) {
      await supabase
        .from('wallets')
        .update({ balance: targetWallet.balance })
        .eq('id', targetWallet.id)
        .eq('user_id', user.id);
    }

    return {
      ok: false,
      error: `Could not update goal total: ${goalUpdateError.message}`,
    };
  }

  const { error: deleteError } = await supabase
    .from('goal_contributions')
    .delete()
    .eq('id', existingContrib.id)
    .eq('user_id', user.id);

  if (deleteError) {
    const rollbacks: Array<PromiseLike<unknown>> = [
      supabase
        .from('savings_goals')
        .update({ saved_amount: oldGoalSaved })
        .eq('id', goal.id)
        .eq('user_id', user.id),
    ];
    if (targetWallet) {
      rollbacks.push(
        supabase
          .from('wallets')
          .update({ balance: targetWallet.balance })
          .eq('id', targetWallet.id)
          .eq('user_id', user.id),
      );
    }
    await Promise.all(rollbacks);

    return {
      ok: false,
      error: `Could not delete contribution: ${deleteError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function createIou(input: CreateIouInput): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to add Friend IOUs.' };
  }

  const trimmedName = input.friendName.trim();
  if (!trimmedName || trimmedName.length > 60) {
    return {
      ok: false,
      error: 'Please enter a friend name (1–60 characters).',
    };
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Amount must be greater than ₹0.' };
  }

  if (input.direction !== 'owed_to_me' && input.direction !== 'i_owe') {
    return { ok: false, error: 'Please select who owes whom.' };
  }

  const trimmedNote = input.note?.trim() ?? '';
  const { supabase, user } = auth;

  const { error: insertError } = await supabase.from('ious').insert({
    user_id: user.id,
    friend_name: trimmedName,
    amount: roundAmount(input.amount),
    direction: input.direction,
    note: trimmedNote.length > 0 ? trimmedNote : null,
    status: 'pending',
  });

  if (insertError) {
    return {
      ok: false,
      error: `Could not add Friend IOU: ${insertError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function settleIou(input: SettleIouInput): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to settle Friend IOUs.' };
  }

  const trimmedIouId = input.iouId.trim();
  const trimmedWalletId = input.walletId.trim();
  if (!trimmedIouId || !trimmedWalletId) {
    return { ok: false, error: 'Please select an IOU and a wallet.' };
  }

  const { supabase, user } = auth;
  const [
    { data: iou, error: iouError },
    { data: wallet, error: walletError },
  ] = await Promise.all([
    supabase
      .from('ious')
      .select('id, amount, direction, status')
      .eq('id', trimmedIouId)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('wallets')
      .select('id, balance')
      .eq('id', trimmedWalletId)
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  if (iouError) {
    return { ok: false, error: `Unable to locate IOU: ${iouError.message}` };
  }
  if (!iou) {
    return { ok: false, error: 'Friend IOU not found.' };
  }
  if (iou.status !== 'pending') {
    return { ok: false, error: 'This IOU has already been settled.' };
  }

  if (walletError) {
    return {
      ok: false,
      error: `Unable to verify selected wallet: ${walletError.message}`,
    };
  }
  if (!wallet) {
    return { ok: false, error: 'Selected wallet could not be found.' };
  }

  const roundedAmount = roundAmount(Number(iou.amount ?? 0));
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    return { ok: false, error: 'IOU amount is invalid.' };
  }

  const settledAt = new Date().toISOString();
  const { data: updatedIou, error: iouUpdateError } = await supabase
    .from('ious')
    .update({
      status: 'settled',
      settled_wallet_id: wallet.id,
      settled_at: settledAt,
    })
    .eq('id', iou.id)
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (iouUpdateError) {
    return {
      ok: false,
      error: `Could not settle IOU: ${iouUpdateError.message}`,
    };
  }

  if (!updatedIou) {
    return { ok: false, error: 'This IOU has already been settled.' };
  }

  const oldBalance = Number(wallet.balance ?? 0);
  const delta = iou.direction === 'owed_to_me' ? roundedAmount : -roundedAmount;
  const nextBalance = roundAmount(oldBalance + delta);

  const { error: walletUpdateError } = await supabase
    .from('wallets')
    .update({ balance: nextBalance })
    .eq('id', wallet.id)
    .eq('user_id', user.id);

  if (walletUpdateError) {
    await supabase
      .from('ious')
      .update({
        status: 'pending',
        settled_wallet_id: null,
        settled_at: null,
      })
      .eq('id', iou.id)
      .eq('user_id', user.id);

    return {
      ok: false,
      error: `Could not update wallet balance: ${walletUpdateError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export async function deleteIou(iouId: string): Promise<ActionResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to delete Friend IOUs.' };
  }

  const trimmedId = iouId.trim();
  if (!trimmedId) {
    return { ok: false, error: 'Invalid IOU identifier.' };
  }

  const { supabase, user } = auth;
  const { error: deleteError } = await supabase
    .from('ious')
    .delete()
    .eq('id', trimmedId)
    .eq('user_id', user.id);

  if (deleteError) {
    return {
      ok: false,
      error: `Could not delete Friend IOU: ${deleteError.message}`,
    };
  }

  revalidatePath('/dashboard');
  return { ok: true };
}

export interface SwitchAccountModeInput {
  persona: UserPersona;
  addMissingPresets: boolean;
}

export interface SwitchAccountModeResult extends ActionResult {
  addedCategories?: number;
  addedWallets?: number;
}

export async function switchAccountMode(
  input: SwitchAccountModeInput,
): Promise<SwitchAccountModeResult> {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return { ok: false, error: 'You must be signed in to switch account mode.' };
  }

  if (input.persona !== 'student' && input.persona !== 'employee') {
    return { ok: false, error: 'Please select a valid account mode.' };
  }

  const { supabase, user } = auth;
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ persona: input.persona })
    .eq('id', user.id);

  if (profileError) {
    return {
      ok: false,
      error: `Could not update account mode: ${profileError.message}`,
    };
  }

  let addedCategories = 0;
  let addedWallets = 0;

  if (input.addMissingPresets) {
    const preset = PERSONA_PRESETS[input.persona];

    const [
      { data: existingCategories, error: catFetchError },
      { data: existingWallets, error: walletFetchError },
    ] = await Promise.all([
      supabase
        .from('categories')
        .select('name, kind')
        .eq('user_id', user.id),
      supabase
        .from('wallets')
        .select('name')
        .eq('user_id', user.id),
    ]);

    if (catFetchError) {
      return {
        ok: false,
        error: `Account mode updated, but could not verify categories: ${catFetchError.message}`,
      };
    }

    if (walletFetchError) {
      return {
        ok: false,
        error: `Account mode updated, but could not verify wallets: ${walletFetchError.message}`,
      };
    }

    const existingCategoryKeys = new Set(
      (existingCategories ?? []).map(
        (cat) => `${cat.kind}:${String(cat.name).trim().toLowerCase()}`,
      ),
    );
    const missingCategories = preset.categories
      .filter(
        (cat) =>
          !existingCategoryKeys.has(
            `${cat.kind}:${cat.name.trim().toLowerCase()}`,
          ),
      )
      .map((cat) => ({
        user_id: user.id,
        name: cat.name,
        kind: cat.kind,
        color: cat.color,
      }));

    if (missingCategories.length > 0) {
      const { error: insertCatError } = await supabase
        .from('categories')
        .upsert(missingCategories, {
          onConflict: 'user_id,name,kind',
          ignoreDuplicates: true,
        });

      if (insertCatError) {
        return {
          ok: false,
          error: `Could not add preset categories: ${insertCatError.message}`,
        };
      }
      addedCategories = missingCategories.length;
    }

    const existingWalletNames = new Set(
      (existingWallets ?? []).map((w) => String(w.name).trim().toLowerCase()),
    );
    const missingWallets = preset.wallets
      .filter(
        (wallet) => !existingWalletNames.has(wallet.name.trim().toLowerCase()),
      )
      .map((wallet) => ({
        user_id: user.id,
        name: wallet.name,
        type: wallet.type,
        balance: 0,
      }));

    if (missingWallets.length > 0) {
      const { error: insertWalletError } = await supabase
        .from('wallets')
        .upsert(missingWallets, {
          onConflict: 'user_id,name',
          ignoreDuplicates: true,
        });

      if (insertWalletError) {
        return {
          ok: false,
          error: `Could not add preset wallets: ${insertWalletError.message}`,
        };
      }
      addedWallets = missingWallets.length;
    }
  }

  revalidatePath('/dashboard');
  return {
    ok: true,
    addedCategories,
    addedWallets,
  };
}
