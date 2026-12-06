'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { addTransaction } from '@/app/dashboard/actions';
import { InlineAddCategoryForm } from '@/components/InlineAddCategoryForm';
import { formatCurrency } from '@/lib/format';
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type CategoryRecord,
  type PaymentMethod,
  type TransactionType,
  type WalletRecord,
} from '@/types/finance';

interface AddTransactionModalProps {
  onClose: () => void;
  categories: CategoryRecord[];
  wallets: WalletRecord[];
  currency: string;
  defaultDate: string;
}

function getDefaultPaymentMethodForWallet(
  wallet?: WalletRecord,
): PaymentMethod {
  if (wallet?.type === 'cash') {
    return 'cash';
  }
  if (wallet?.type === 'bank' || wallet?.type === 'upi') {
    return 'upi';
  }
  return 'upi';
}

export function AddTransactionModal({
  onClose,
  categories,
  wallets,
  currency,
  defaultDate,
}: AddTransactionModalProps) {
  const router = useRouter();
  const [kind, setKind] = useState<TransactionType>('expense');
  const [localCategories, setLocalCategories] =
    useState<CategoryRecord[]>(categories);
  const filteredCategories = localCategories.filter((c) => c.kind === kind);

  const [categoryId, setCategoryId] = useState<string>(
    () => categories.find((c) => c.kind === 'expense')?.id ?? '',
  );
  const [walletId, setWalletId] = useState<string>(() => wallets[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    getDefaultPaymentMethodForWallet(wallets[0]),
  );
  const [occurredOn, setOccurredOn] = useState(defaultDate);
  const [otherLabel, setOtherLabel] = useState('');
  const [note, setNote] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedCategory = filteredCategories.find(
    (category) => category.id === categoryId,
  );
  const isOtherCategory =
    selectedCategory?.name.trim().toLowerCase() === 'other';

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  function handleKindChange(nextKind: TransactionType) {
    setKind(nextKind);
    setShowAddCategory(false);
    setError(null);
    const matching = localCategories.filter((c) => c.kind === nextKind);
    if (!matching.some((c) => c.id === categoryId)) {
      const nextId = matching[0]?.id ?? '';
      setCategoryId(nextId);
      const nextCategory = matching.find((c) => c.id === nextId);
      if (nextCategory?.name.trim().toLowerCase() !== 'other') {
        setOtherLabel('');
      }
    }
  }

  function handleWalletChange(nextWalletId: string) {
    setWalletId(nextWalletId);
    const selectedWallet = wallets.find((wallet) => wallet.id === nextWalletId);
    if (selectedWallet?.type === 'cash') {
      setPaymentMethod('cash');
    } else if (
      selectedWallet?.type === 'bank' ||
      selectedWallet?.type === 'upi'
    ) {
      setPaymentMethod('upi');
    }
  }

  function handleCategoryChange(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    const nextCategory = filteredCategories.find(
      (c) => c.id === nextCategoryId,
    );
    if (nextCategory?.name.trim().toLowerCase() !== 'other') {
      setOtherLabel('');
    }
  }

  function handleCategoryCreated(newCategory: CategoryRecord) {
    setLocalCategories((prev) => {
      if (prev.some((c) => c.id === newCategory.id)) {
        return prev;
      }
      return [...prev, newCategory].sort((a, b) => a.name.localeCompare(b.name));
    });
    setCategoryId(newCategory.id);
    if (newCategory.name.trim().toLowerCase() !== 'other') {
      setOtherLabel('');
    }
    setShowAddCategory(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than ₹0.');
      return;
    }

    if (!categoryId) {
      setError('Please select a category.');
      return;
    }

    if (!walletId) {
      setError('Please select a wallet.');
      return;
    }

    if (!occurredOn) {
      setError('Please choose a date.');
      return;
    }

    const trimmedSpecify = isOtherCategory ? otherLabel.trim() : '';
    const trimmedNote = note.trim();
    const combinedNote =
      trimmedSpecify && trimmedNote
        ? `${trimmedSpecify} — ${trimmedNote}`
        : trimmedSpecify || trimmedNote;

    setIsSubmitting(true);
    try {
      const result = await addTransaction({
        kind,
        amount: parsedAmount,
        categoryId,
        walletId,
        paymentMethod,
        occurredOn,
        note: combinedNote,
      });

      if (!result.ok) {
        setError(result.error ?? 'Could not save transaction.');
        setIsSubmitting(false);
        return;
      }

      onClose();
      router.refresh();
    } catch {
      setError('Unable to save transaction. Please try again.');
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-transaction-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2
            id="add-transaction-title"
            className="text-base font-semibold text-slate-950 sm:text-lg"
          >
            Add Transaction
          </h2>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div
            role="group"
            aria-label="Transaction type"
            className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={kind === 'expense'}
              disabled={isSubmitting}
              onClick={() => handleKindChange('expense')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                kind === 'expense'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              aria-pressed={kind === 'income'}
              disabled={isSubmitting}
              onClick={() => handleKindChange('income')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                kind === 'income'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              Income
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-slate-900"
            >
              Amount (INR)
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm font-semibold text-slate-500"
              >
                ₹
              </span>
              <input
                id="tx-amount"
                name="amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                required
                disabled={isSubmitting}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0"
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-8 font-mono text-base font-semibold text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-wallet"
              className="block text-sm font-medium text-slate-900"
            >
              Wallet
            </label>
            <select
              id="tx-wallet"
              name="wallet_id"
              required
              disabled={isSubmitting || wallets.length === 0}
              value={walletId}
              onChange={(event) => handleWalletChange(event.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
            >
              {wallets.length === 0 ? (
                <option value="">No wallets available</option>
              ) : (
                wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name} ({formatCurrency(wallet.balance, currency)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-slate-900"
              >
                Category
              </label>
              {!showAddCategory && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowAddCategory(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Add Category</span>
                </button>
              )}
            </div>
            <select
              id="tx-category"
              name="category_id"
              required
              disabled={isSubmitting || filteredCategories.length === 0}
              value={categoryId}
              onChange={(event) => handleCategoryChange(event.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
            >
              {filteredCategories.length === 0 ? (
                <option value="">No categories available</option>
              ) : (
                filteredCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))
              )}
            </select>

            {isOtherCategory && (
              <div className="mt-3">
                <label
                  htmlFor="tx-other-specify"
                  className="block text-sm font-medium text-slate-900"
                >
                  Specify Other{' '}
                  <span className="font-normal text-slate-500">
                    (e.g., Scooter Petrol, Juice, Friend)
                  </span>
                </label>
                <input
                  id="tx-other-specify"
                  name="other_label"
                  type="text"
                  maxLength={80}
                  disabled={isSubmitting}
                  value={otherLabel}
                  onChange={(event) => setOtherLabel(event.target.value)}
                  placeholder="e.g., Scooter Petrol, Juice, Friend"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                />
              </div>
            )}

            {showAddCategory && (
              <div className="mt-2">
                <InlineAddCategoryForm
                  defaultKind={kind}
                  onCancel={() => setShowAddCategory(false)}
                  onCreated={handleCategoryCreated}
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-payment-method"
                className="block text-sm font-medium text-slate-900"
              >
                Payment Method
              </label>
              <select
                id="tx-payment-method"
                name="payment_method"
                required
                disabled={isSubmitting}
                value={paymentMethod}
                onChange={(event) =>
                  setPaymentMethod(event.target.value as PaymentMethod)
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-900"
              >
                Date
              </label>
              <input
                id="tx-date"
                name="occurred_on"
                type="date"
                required
                disabled={isSubmitting}
                value={occurredOn}
                onChange={(event) => setOccurredOn(event.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-note"
              className="block text-sm font-medium text-slate-900"
            >
              Note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="tx-note"
              name="note"
              type="text"
              maxLength={200}
              disabled={isSubmitting}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Mess dinner, Metro card, Freelance payout"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                filteredCategories.length === 0 ||
                wallets.length === 0
              }
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isSubmitting ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
