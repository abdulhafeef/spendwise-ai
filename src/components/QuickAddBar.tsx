'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Pencil,
  Sparkles,
  X,
} from 'lucide-react';
import { addTransaction } from '@/app/dashboard/actions';
import { formatCurrency } from '@/lib/format';
import { parseQuickAddFallback } from '@/lib/quick-add-parser';
import {
  PAYMENT_METHOD_LABELS,
  WALLET_TYPE_LABELS,
  type CategoryRecord,
  type QuickAddParsedTransaction,
  type UserPersona,
  type WalletRecord,
} from '@/types/finance';

interface QuickAddBarProps {
  persona: UserPersona;
  wallets: WalletRecord[];
  categories: CategoryRecord[];
  currency: string;
  defaultDate: string;
  onEditParsed: (parsed: QuickAddParsedTransaction) => void;
}

function getTypeBadge(type: QuickAddParsedTransaction['type']) {
  switch (type) {
    case 'income':
      return {
        label: 'Income',
        classes:
          'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
      };
    case 'transfer':
      return {
        label: 'Transfer',
        classes:
          'border-sky-200 bg-sky-50 text-sky-800 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-300',
      };
    case 'expense':
      return {
        label: 'Expense',
        classes:
          'border-red-200 bg-red-50 text-red-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400',
      };
  }
}

export function QuickAddBar({
  persona,
  wallets,
  categories,
  currency,
  defaultDate,
  onEditParsed,
}: QuickAddBarProps) {
  const router = useRouter();
  const [inputText, setInputText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] =
    useState<QuickAddParsedTransaction | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const exampleHint =
    persona === 'employee'
      ? 'Try: "12000 house rent online" or "5000 salary to savings"'
      : 'Try: "100 petrol cash" or "500 canara to cash"';

  async function handleParse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) {
      setParseError(`Enter an entry. ${exampleHint}`);
      return;
    }

    setParseError(null);
    setSaveError(null);
    setSuccessNote(null);
    setIsParsing(true);

    const simplifiedWallets = wallets.map((w) => ({
      id: w.id,
      name: w.name,
      type: w.type,
    }));
    const simplifiedCategories = categories.map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
    }));

    try {
      const response = await fetch('/api/quick-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          persona,
          wallets: simplifiedWallets,
          categories: simplifiedCategories,
        }),
      });

      const data = (await response.json()) as {
        parsed?: QuickAddParsedTransaction;
        error?: string;
      };

      if (!response.ok || !data.parsed) {
        if (response.status >= 500) {
          const fallback = parseQuickAddFallback(
            trimmed,
            simplifiedWallets,
            simplifiedCategories,
          );
          if (fallback) {
            setParsedPreview(fallback);
            setIsParsing(false);
            return;
          }
        }
        setParseError(
          data.error ??
            'Could not understand that entry. Try "100 petrol cash".',
        );
        setIsParsing(false);
        return;
      }

      setParsedPreview(data.parsed);
    } catch {
      const fallback = parseQuickAddFallback(
        trimmed,
        simplifiedWallets,
        simplifiedCategories,
      );
      if (fallback) {
        setParsedPreview(fallback);
      } else {
        setParseError('Unable to parse entry right now. Please try again.');
      }
    } finally {
      setIsParsing(false);
    }
  }

  async function handleConfirmAndSave() {
    if (!parsedPreview) {
      return;
    }
    setSaveError(null);

    if (!parsedPreview.walletId) {
      setSaveError('No wallet matched. Click Edit to pick a wallet.');
      return;
    }

    if (parsedPreview.type === 'transfer') {
      if (
        !parsedPreview.toWalletId ||
        parsedPreview.toWalletId === parsedPreview.walletId
      ) {
        setSaveError(
          'Select two distinct wallets for a transfer. Click Edit to adjust.',
        );
        return;
      }
    } else if (!parsedPreview.categoryId) {
      setSaveError('No category matched. Click Edit to pick a category.');
      return;
    }

    setIsSaving(true);
    try {
      const result = await addTransaction({
        kind: parsedPreview.type,
        amount: parsedPreview.amount,
        categoryId: parsedPreview.categoryId,
        walletId: parsedPreview.walletId,
        toWalletId: parsedPreview.toWalletId,
        paymentMethod: parsedPreview.paymentMethod,
        occurredOn: defaultDate,
        note: parsedPreview.note,
      });

      if (!result.ok) {
        setSaveError(result.error ?? 'Could not save transaction.');
        setIsSaving(false);
        return;
      }

      setParsedPreview(null);
      setInputText('');
      setSuccessNote(
        `Saved ${formatCurrency(parsedPreview.amount, currency)} (${parsedPreview.type}).`,
      );
      setIsSaving(false);
      router.refresh();
    } catch {
      setSaveError('Unable to save transaction. Please try again.');
      setIsSaving(false);
    }
  }

  const badge = parsedPreview ? getTypeBadge(parsedPreview.type) : null;

  return (
    <section
      aria-label="AI Quick Add"
      className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-zinc-800 dark:text-zinc-100">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              AI Quick Add
            </h2>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Type natural text to log an expense, income, or wallet transfer in
              seconds.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleParse}
        className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          maxLength={200}
          disabled={isParsing || isSaving || wallets.length === 0}
          value={inputText}
          onChange={(event) => {
            setInputText(event.target.value);
            if (parseError) setParseError(null);
            if (successNote) setSuccessNote(null);
          }}
          placeholder={exampleHint}
          aria-label="Quick add natural language transaction"
          className="block min-h-[44px] w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={isParsing || isSaving || wallets.length === 0}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400 sm:w-auto sm:text-sm dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
        >
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{isParsing ? 'Parsing...' : 'Quick Add'}</span>
        </button>
      </form>

      {parseError && (
        <p
          role="alert"
          className="mt-2 text-xs font-medium text-red-700 dark:text-rose-400"
        >
          {parseError}
        </p>
      )}

      {successNote && !parsedPreview && (
        <p
          role="status"
          className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
        >
          {successNote}
        </p>
      )}

      {parsedPreview && badge && (
        <div className="mt-3 min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 dark:border-white/[0.06] dark:bg-[#18181B]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classes}`}
              >
                {badge.label}
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-slate-950 dark:text-white">
                {formatCurrency(parsedPreview.amount, currency)}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  parsedPreview.source === 'gemini'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                }`}
              >
                {parsedPreview.source === 'gemini'
                  ? 'Gemini AI'
                  : 'Offline Fallback'}
              </span>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setParsedPreview(null);
                setSaveError(null);
              }}
              aria-label="Dismiss parsed preview"
              className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#111114]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {parsedPreview.type === 'transfer' ? 'Route' : 'Category'}
              </p>
              {parsedPreview.type === 'transfer' ? (
                <p className="mt-0.5 flex flex-wrap items-center gap-1 font-semibold text-slate-900 dark:text-zinc-100">
                  <span className="truncate">
                    {parsedPreview.walletName ?? 'Select From'}
                  </span>
                  <ArrowRight aria-hidden="true" className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {parsedPreview.toWalletName ?? 'Select To'}
                  </span>
                </p>
              ) : (
                <p className="mt-0.5 truncate font-semibold text-slate-900 dark:text-zinc-100">
                  {parsedPreview.categoryName ?? 'Uncategorized'}
                </p>
              )}
            </div>

            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#111114]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {parsedPreview.type === 'transfer' ? 'Method' : 'Wallet'}
              </p>
              {parsedPreview.type === 'transfer' ? (
                <p className="mt-0.5 truncate font-semibold text-slate-900 dark:text-zinc-100">
                  {PAYMENT_METHOD_LABELS[parsedPreview.paymentMethod]}
                </p>
              ) : (
                <div className="mt-1 flex min-w-0 flex-col gap-1">
                  <select
                    aria-label="Select wallet for quick add"
                    disabled={isSaving}
                    value={parsedPreview.walletId ?? ''}
                    onChange={(event) => {
                      const nextWallet = wallets.find(
                        (w) => w.id === event.target.value,
                      );
                      if (!nextWallet) return;
                      setParsedPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              walletId: nextWallet.id,
                              walletName: nextWallet.name,
                              paymentMethod:
                                nextWallet.type === 'cash'
                                  ? 'cash'
                                  : prev.paymentMethod === 'cash'
                                    ? 'upi'
                                    : prev.paymentMethod,
                            }
                          : prev,
                      );
                    }}
                    className="min-h-[36px] w-full min-w-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none disabled:opacity-50 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500"
                  >
                    {!parsedPreview.walletId && (
                      <option
                        value=""
                        className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                      >
                        Select wallet...
                      </option>
                    )}
                    {wallets.map((wallet) => (
                      <option
                        key={wallet.id}
                        value={wallet.id}
                        className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                      >
                        {wallet.name} ({WALLET_TYPE_LABELS[wallet.type]})
                      </option>
                    ))}
                  </select>
                  <span className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                    Method: {PAYMENT_METHOD_LABELS[parsedPreview.paymentMethod]}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-white/[0.08] dark:bg-[#111114]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Note
              </p>
              <p className="mt-0.5 truncate font-semibold text-slate-900 dark:text-zinc-100">
                {parsedPreview.note || '—'}
              </p>
            </div>
          </div>

          {saveError && (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-red-700 dark:text-rose-400"
            >
              {saveError}
            </p>
          )}

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                const current = parsedPreview;
                setParsedPreview(null);
                setSaveError(null);
                onEditParsed(current);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleConfirmAndSave()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{isSaving ? 'Saving...' : 'Confirm & Save'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

