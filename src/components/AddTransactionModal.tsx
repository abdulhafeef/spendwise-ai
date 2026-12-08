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
  type QuickAddParsedTransaction,
  type TransactionType,
  type WalletRecord,
} from '@/types/finance';

interface AddTransactionModalProps {
  onClose: () => void;
  categories: CategoryRecord[];
  wallets: WalletRecord[];
  currency: string;
  defaultDate: string;
  initialValues?: QuickAddParsedTransaction | null;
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
  initialValues,
}: AddTransactionModalProps) {
  const router = useRouter();
  const [kind, setKind] = useState<TransactionType>(
    () => initialValues?.type ?? 'expense',
  );
  const [localCategories, setLocalCategories] =
    useState<CategoryRecord[]>(categories);
  const categoryKind = kind === 'income' ? 'income' : 'expense';
  const filteredCategories = localCategories.filter(
    (c) => c.kind === categoryKind,
  );

  const [categoryId, setCategoryId] = useState<string>(() => {
    if (initialValues?.categoryId) {
      return initialValues.categoryId;
    }
    const targetKind = initialValues?.type === 'income' ? 'income' : 'expense';
    return categories.find((c) => c.kind === targetKind)?.id ?? '';
  });
  const [walletId, setWalletId] = useState<string>(
    () => initialValues?.walletId ?? wallets[0]?.id ?? '',
  );
  const [toWalletId, setToWalletId] = useState<string>(() => {
    if (initialValues?.toWalletId) {
      return initialValues.toWalletId;
    }
    const fromId = initialValues?.walletId ?? wallets[0]?.id ?? '';
    return wallets.find((w) => w.id !== fromId)?.id ?? wallets[0]?.id ?? '';
  });
  const [amount, setAmount] = useState(() =>
    initialValues?.amount && initialValues.amount > 0
      ? String(initialValues.amount)
      : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    if (initialValues?.paymentMethod) {
      return initialValues.paymentMethod;
    }
    const initialWallet = wallets.find((w) => w.id === initialValues?.walletId);
    return getDefaultPaymentMethodForWallet(initialWallet ?? wallets[0]);
  });
  const [occurredOn, setOccurredOn] = useState(defaultDate);
  const [otherLabel, setOtherLabel] = useState('');
  const [note, setNote] = useState(() => initialValues?.note ?? '');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedCategory = filteredCategories.find(
    (category) => category.id === categoryId,
  );
  const isOtherCategory =
    kind !== 'transfer' &&
    selectedCategory?.name.trim().toLowerCase() === 'other';
  const isSameTransferWallet =
    kind === 'transfer' && Boolean(walletId) && walletId === toWalletId;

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

    if (nextKind === 'transfer') {
      setPaymentMethod('bank_transfer');
      if (!toWalletId || toWalletId === walletId) {
        const altWallet = wallets.find((w) => w.id !== walletId);
        if (altWallet) {
          setToWalletId(altWallet.id);
        }
      }
      return;
    }

    const matching = localCategories.filter((c) => c.kind === nextKind);
    if (!matching.some((c) => c.id === categoryId)) {
      const nextId = matching[0]?.id ?? '';
      setCategoryId(nextId);
      const nextCategory = matching.find((c) => c.id === nextId);
      if (nextCategory?.name.trim().toLowerCase() !== 'other') {
        setOtherLabel('');
      }
    }
    const selectedWallet = wallets.find((w) => w.id === walletId);
    setPaymentMethod(getDefaultPaymentMethodForWallet(selectedWallet));
  }

  function handleWalletChange(nextWalletId: string) {
    setWalletId(nextWalletId);
    setError(null);
    if (kind === 'transfer') {
      return;
    }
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

    if (!walletId) {
      setError(
        kind === 'transfer'
          ? 'Please select a From Wallet.'
          : 'Please select a wallet.',
      );
      return;
    }

    if (kind === 'transfer') {
      if (wallets.length < 2) {
        setError('You need at least 2 wallets to record a transfer.');
        return;
      }
      if (!toWalletId) {
        setError('Please select a To Wallet.');
        return;
      }
      if (walletId === toWalletId) {
        setError('From Wallet and To Wallet cannot be the same.');
        return;
      }
    } else if (!categoryId) {
      setError('Please select a category.');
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
        categoryId: kind === 'transfer' ? null : categoryId,
        walletId,
        toWalletId: kind === 'transfer' ? toWalletId : null,
        paymentMethod: kind === 'transfer' ? 'bank_transfer' : paymentMethod,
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="max-h-[90dvh] w-full max-w-full overflow-y-auto overflow-x-hidden rounded-t-2xl border border-slate-200 bg-white p-5 pb-6 text-slate-900 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-50"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/[0.08]">
          <h2
            id="add-transaction-title"
            className="text-base font-semibold text-slate-950 sm:text-lg dark:text-white"
          >
            {kind === 'transfer' ? 'Wallet Transfer' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div
            role="group"
            aria-label="Transaction type"
            className="grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-zinc-800 dark:bg-[#18181B]"
          >
            <button
              type="button"
              aria-pressed={kind === 'expense'}
              disabled={isSubmitting}
              onClick={() => handleKindChange('expense')}
              className={`min-h-[44px] rounded-md py-2 text-xs font-semibold transition-colors sm:text-sm ${
                kind === 'expense'
                  ? 'bg-slate-900 text-white dark:border dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              aria-pressed={kind === 'income'}
              disabled={isSubmitting}
              onClick={() => handleKindChange('income')}
              className={`min-h-[44px] rounded-md py-2 text-xs font-semibold transition-colors sm:text-sm ${
                kind === 'income'
                  ? 'bg-emerald-700 text-white dark:border dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Income
            </button>
            <button
              type="button"
              aria-pressed={kind === 'transfer'}
              disabled={isSubmitting}
              onClick={() => handleKindChange('transfer')}
              className={`min-h-[44px] rounded-md py-2 text-xs font-semibold transition-colors sm:text-sm ${
                kind === 'transfer'
                  ? 'bg-sky-700 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Transfer
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
            >
              Amount (INR)
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm font-semibold text-slate-500 dark:text-zinc-400"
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
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-8 font-mono text-base font-semibold text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-wallet"
              className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
            >
              {kind === 'transfer' ? 'From Wallet' : 'Wallet'}
            </label>
            <select
              id="tx-wallet"
              name="wallet_id"
              required
              disabled={isSubmitting || wallets.length === 0}
              value={walletId}
              onChange={(event) => handleWalletChange(event.target.value)}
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

          {kind === 'transfer' ? (
            <>
              <div>
                <label
                  htmlFor="tx-to-wallet"
                  className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
                >
                  To Wallet
                </label>
                <select
                  id="tx-to-wallet"
                  name="to_wallet_id"
                  required
                  disabled={isSubmitting || wallets.length < 2}
                  value={toWalletId}
                  onChange={(event) => {
                    setToWalletId(event.target.value);
                    setError(null);
                  }}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                >
                  {wallets.length < 2 ? (
                    <option
                      value=""
                      className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                    >
                      Add another wallet first
                    </option>
                  ) : (
                    wallets.map((wallet) => (
                      <option
                        key={wallet.id}
                        value={wallet.id}
                        disabled={wallet.id === walletId}
                        className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                      >
                        {wallet.name} ({formatCurrency(wallet.balance, currency)})
                        {wallet.id === walletId ? ' (From Wallet)' : ''}
                      </option>
                    ))
                  )}
                </select>
                {wallets.length < 2 && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                    Add at least 2 wallets under Overview to log wallet transfers.
                  </p>
                )}
                {wallets.length >= 2 && isSameTransferWallet && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-rose-400">
                    From Wallet and To Wallet cannot be the same.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="tx-transfer-date"
                  className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
                >
                  Date
                </label>
                <input
                  id="tx-transfer-date"
                  name="occurred_on"
                  type="date"
                  required
                  disabled={isSubmitting}
                  value={occurredOn}
                  onChange={(event) => setOccurredOn(event.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tx-category"
                    className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
                  >
                    Category
                  </label>
                  {!showAddCategory && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setShowAddCategory(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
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
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                >
                  {filteredCategories.length === 0 ? (
                    <option
                      value=""
                      className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                    >
                      No categories available
                    </option>
                  ) : (
                    filteredCategories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                        className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                      >
                        {category.name}
                      </option>
                    ))
                  )}
                </select>

                {isOtherCategory && (
                  <div className="mt-3">
                    <label
                      htmlFor="tx-other-specify"
                      className="block text-sm font-medium text-slate-900 dark:text-zinc-100"
                    >
                      {kind === 'income'
                        ? 'Where did this money come from?'
                        : 'What was this expense for?'}{' '}
                      <span className="font-normal text-slate-500 dark:text-zinc-400">
                        {kind === 'income'
                          ? '(e.g., Bonus, Gift, Cashback)'
                          : '(e.g., Scooter Petrol, Juice, Courier)'}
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
                      placeholder={
                        kind === 'income'
                          ? 'e.g., Freelance bonus, Friend returned, Gift'
                          : 'e.g., Scooter Petrol, Juice, Courier'
                      }
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                    />
                  </div>
                )}

                {showAddCategory && (
                  <div className="mt-2">
                    <InlineAddCategoryForm
                      defaultKind={categoryKind}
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
                    className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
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
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <option
                        key={method}
                        value={method}
                        className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                      >
                        {PAYMENT_METHOD_LABELS[method]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tx-date"
                    className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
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
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="tx-note"
              className="block text-sm font-medium text-slate-900 dark:text-zinc-300"
            >
              Note{' '}
              <span className="font-normal text-slate-500 dark:text-zinc-400">
                (optional)
              </span>
            </label>
            <input
              id="tx-note"
              name="note"
              type="text"
              maxLength={200}
              disabled={isSubmitting}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={
                kind === 'transfer'
                  ? 'e.g. ATM Withdrawal, Bank transfer'
                  : 'e.g. Groceries, Metro card, Salary credit'
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                wallets.length === 0 ||
                (kind === 'transfer'
                  ? wallets.length < 2 || isSameTransferWallet
                  : filteredCategories.length === 0)
              }
              className="min-h-[44px] w-full rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              {isSubmitting
                ? 'Saving...'
                : kind === 'transfer'
                  ? 'Save Transfer'
                  : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
