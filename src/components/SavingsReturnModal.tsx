'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import type { WalletRecord } from '@/types/finance';

export type SavingsReturnTarget =
  | {
      kind: 'contribution';
      contributionId: string;
      goalName: string;
      amount: number;
      defaultWalletId: string;
    }
  | {
      kind: 'goal';
      goalId: string;
      goalName: string;
      amount: number;
      defaultWalletId: string;
    };

interface SavingsReturnModalProps {
  target: SavingsReturnTarget;
  wallets: WalletRecord[];
  currency: string;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (returnWalletId: string) => Promise<void> | void;
}

export function SavingsReturnModal({
  target,
  wallets,
  currency,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: SavingsReturnModalProps) {
  const [selectedWalletId, setSelectedWalletId] = useState<string>(() => {
    if (
      target.defaultWalletId &&
      wallets.some((wallet) => wallet.id === target.defaultWalletId)
    ) {
      return target.defaultWalletId;
    }
    return wallets[0]?.id ?? '';
  });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onCancel]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWalletId) {
      setLocalError('Please select a wallet to return money to.');
      return;
    }
    setLocalError(null);
    await onConfirm(selectedWalletId);
  }

  const formattedAmount = formatCurrency(target.amount, currency);
  const isGoalDelete = target.kind === 'goal';
  const displayError = error ?? localError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="savings-return-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      onClick={() => {
        if (!isSubmitting) {
          onCancel();
        }
      }}
    >
      <div
        className="max-h-[90dvh] w-full max-w-full overflow-y-auto overflow-x-hidden rounded-t-2xl border border-slate-200 bg-white p-5 pb-6 text-slate-900 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-50"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/[0.08]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            </span>
            <h2
              id="savings-return-title"
              className="text-base font-semibold text-slate-950 dark:text-white"
            >
              {isGoalDelete
                ? `Delete "${target.goalName}"?`
                : 'Take Back Money from Savings?'}
            </h2>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label="Close confirmation modal"
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-zinc-300">
            {isGoalDelete ? (
              <p className="break-words">
                Are you sure you want to delete{' '}
                <strong className="font-semibold text-slate-950 dark:text-white">
                  &ldquo;{target.goalName}&rdquo;
                </strong>{' '}
                and return{' '}
                <strong className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formattedAmount}
                </strong>{' '}
                to your wallet?
              </p>
            ) : (
              <p className="break-words">
                Are you sure you want to delete this entry and take back{' '}
                <strong className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formattedAmount}
                </strong>{' '}
                from{' '}
                <strong className="font-semibold text-slate-950 dark:text-white">
                  &ldquo;{target.goalName}&rdquo;
                </strong>
                ?
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="savings-return-wallet"
              className="block text-sm font-medium text-slate-900 dark:text-zinc-200"
            >
              Return money to wallet
            </label>
            <select
              id="savings-return-wallet"
              required
              disabled={isSubmitting || wallets.length === 0}
              value={selectedWalletId}
              onChange={(event) => {
                setSelectedWalletId(event.target.value);
                setLocalError(null);
              }}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
            >
              {wallets.length === 0 ? (
                <option
                  value=""
                  className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                >
                  No wallets available
                </option>
              ) : (
                wallets.map((wallet) => (
                  <option
                    key={wallet.id}
                    value={wallet.id}
                    className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                  >
                    {wallet.name} ({formatCurrency(wallet.balance, currency)})
                  </option>
                ))
              )}
            </select>
          </div>

          {displayError && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
            >
              {displayError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onCancel}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || wallets.length === 0}
              className="min-h-[44px] w-full rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              {isSubmitting
                ? 'Returning...'
                : isGoalDelete
                  ? 'Yes, Delete & Return Money'
                  : 'Yes, Take Back Money'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SavingsReturnToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function SavingsReturnToast({
  message,
  onDismiss,
}: SavingsReturnToastProps) {
  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 top-16 z-50 mx-auto max-w-sm md:inset-x-auto md:top-5 md:right-5 md:mx-0 md:w-full"
    >
      <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3.5 text-slate-900 shadow-lg ring-1 ring-emerald-500/15 dark:border-emerald-500/20 dark:bg-[#111114] dark:text-zinc-50 dark:ring-white/10">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
        </span>
        <p className="min-w-0 flex-1 break-words text-xs font-semibold text-slate-900 dark:text-zinc-100">
          {message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close notification"
          className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

