'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { createIou, deleteIou, settleIou } from '@/app/dashboard/actions';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { formatCurrency, formatDateLabel } from '@/lib/format';
import type {
  IouDirection,
  IouRecord,
  IouStatus,
  WalletRecord,
} from '@/types/finance';

interface FriendIousPanelProps {
  ious: IouRecord[];
  wallets: WalletRecord[];
  currency: string;
  onDeleted?: (message: string) => void;
}

export function FriendIousPanel({
  ious,
  wallets,
  currency,
  onDeleted,
}: FriendIousPanelProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<IouStatus>('pending');
  const [showAddForm, setShowAddForm] = useState(false);

  const [friendName, setFriendName] = useState('');
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<IouDirection>('owed_to_me');
  const [note, setNote] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const [settlingIou, setSettlingIou] = useState<IouRecord | null>(null);
  const [settleWalletId, setSettleWalletId] = useState<string>(
    () => wallets[0]?.id ?? '',
  );
  const [settleError, setSettleError] = useState<string | null>(null);
  const [isSettling, setIsSettling] = useState(false);

  const [deleteTargetIou, setDeleteTargetIou] = useState<IouRecord | null>(
    null,
  );
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [isDeletingIou, setIsDeletingIou] = useState(false);

  const pendingIous = ious.filter((iou) => iou.status === 'pending');
  const settledIous = ious.filter((iou) => iou.status === 'settled');
  const visibleIous = statusFilter === 'pending' ? pendingIous : settledIous;

  let owedToMeTotal = 0;
  let owedToMeCount = 0;
  let iOweTotal = 0;
  let iOweCount = 0;

  for (const iou of pendingIous) {
    if (iou.direction === 'owed_to_me') {
      owedToMeTotal += iou.amount;
      owedToMeCount += 1;
    } else {
      iOweTotal += iou.amount;
      iOweCount += 1;
    }
  }

  async function handleCreateIou(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError(null);

    const trimmedName = friendName.trim();
    const parsedAmount = Number(amount);
    if (!trimmedName) {
      setAddError("Enter your friend's name.");
      return;
    }
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAddError('Enter a valid amount greater than ₹0.');
      return;
    }

    setIsAdding(true);
    try {
      const result = await createIou({
        friendName: trimmedName,
        amount: parsedAmount,
        direction,
        note,
      });

      if (!result.ok) {
        setAddError(result.error ?? 'Could not add Friend IOU.');
        setIsAdding(false);
        return;
      }

      setFriendName('');
      setAmount('');
      setNote('');
      setShowAddForm(false);
      setStatusFilter('pending');
      setIsAdding(false);
      router.refresh();
    } catch {
      setAddError('Unable to save Friend IOU. Please try again.');
      setIsAdding(false);
    }
  }

  function openSettleModal(iou: IouRecord) {
    setSettlingIou(iou);
    setSettleWalletId(wallets[0]?.id ?? '');
    setSettleError(null);
  }

  async function handleConfirmSettle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settlingIou) {
      return;
    }

    setSettleError(null);
    if (!settleWalletId) {
      setSettleError('Please select a wallet.');
      return;
    }

    setIsSettling(true);
    try {
      const result = await settleIou({
        iouId: settlingIou.id,
        walletId: settleWalletId,
      });

      if (!result.ok) {
        setSettleError(result.error ?? 'Could not settle IOU.');
        setIsSettling(false);
        return;
      }

      setSettlingIou(null);
      setIsSettling(false);
      router.refresh();
    } catch {
      setSettleError('Unable to settle IOU. Please try again.');
      setIsSettling(false);
    }
  }

  function requestDeleteIou(iou: IouRecord) {
    setDeleteModalError(null);
    setDeleteTargetIou(iou);
  }

  async function handleConfirmDeleteIou() {
    if (!deleteTargetIou) {
      return;
    }
    setDeleteModalError(null);
    setIsDeletingIou(true);
    try {
      const result = await deleteIou(deleteTargetIou.id);
      if (!result.ok) {
        setDeleteModalError(result.error ?? 'Could not delete IOU.');
        setIsDeletingIou(false);
        return;
      }
      const deletedFriend = deleteTargetIou.friend_name;
      setDeleteTargetIou(null);
      setIsDeletingIou(false);
      onDeleted?.(`Friend IOU with ${deletedFriend} deleted`);
      router.refresh();
    } catch {
      setDeleteModalError('Unable to delete IOU. Please try again.');
      setIsDeletingIou(false);
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {/* Summary Header */}
      <section className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5 dark:border-emerald-500/20 dark:bg-[#111114]">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-400">
            Owed to Me (Pending)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-900 dark:text-emerald-400">
            {formatCurrency(owedToMeTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-emerald-800/80 dark:text-zinc-400">
            {owedToMeCount} pending {owedToMeCount === 1 ? 'IOU' : 'IOUs'} to
            collect
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-500/20 dark:bg-[#111114]">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-400">
            I Owe (Pending)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-700 dark:text-rose-400">
            {formatCurrency(iOweTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-amber-900/80 dark:text-zinc-400">
            {iOweCount} pending {iOweCount === 1 ? 'IOU' : 'IOUs'} to pay back
          </p>
        </div>
      </section>

      {/* Toolbar & Add Form */}
      <section className="min-w-0 max-w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#111114]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter IOUs by status"
            className="inline-flex w-full max-w-full rounded-lg border border-slate-200 bg-slate-100 p-1 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B]"
          >
            <button
              type="button"
              aria-pressed={statusFilter === 'pending'}
              onClick={() => setStatusFilter('pending')}
              className={`min-h-[44px] flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
                statusFilter === 'pending'
                  ? 'bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Pending ({pendingIous.length})
            </button>
            <button
              type="button"
              aria-pressed={statusFilter === 'settled'}
              onClick={() => setStatusFilter('settled')}
              className={`min-h-[44px] flex-1 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
                statusFilter === 'settled'
                  ? 'bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Settled ({settledIous.length})
            </button>
          </div>

          {!showAddForm && (
            <button
              type="button"
              onClick={() => {
                setAddError(null);
                setShowAddForm(true);
              }}
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:w-auto sm:text-sm dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>Add Friend IOU</span>
            </button>
          )}
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateIou}
            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.06] dark:bg-[#18181B]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-zinc-300">
                New Friend IOU
              </p>
              <button
                type="button"
                disabled={isAdding}
                onClick={() => {
                  setShowAddForm(false);
                  setAddError(null);
                }}
                aria-label="Close Add IOU form"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="iou-friend-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Friend Name
                </label>
                <input
                  id="iou-friend-name"
                  type="text"
                  maxLength={60}
                  required
                  disabled={isAdding}
                  value={friendName}
                  onChange={(event) => setFriendName(event.target.value)}
                  placeholder="e.g. Rohan, Priya"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                />
              </div>

              <div>
                <label
                  htmlFor="iou-amount"
                  className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Amount (₹)
                </label>
                <div className="relative mt-1">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs font-semibold text-slate-500 dark:text-zinc-400"
                  >
                    ₹
                  </span>
                  <input
                    id="iou-amount"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="any"
                    required
                    disabled={isAdding}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="250"
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 font-mono text-sm font-semibold tabular-nums text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Type
                </span>
                <div
                  role="group"
                  aria-label="IOU direction"
                  className="mt-1 grid grid-cols-2 rounded-lg border border-slate-300 bg-white p-1 dark:border-zinc-800 dark:bg-[#18181B]"
                >
                  <button
                    type="button"
                    aria-pressed={direction === 'owed_to_me'}
                    disabled={isAdding}
                    onClick={() => setDirection('owed_to_me')}
                    className={`min-h-[38px] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                      direction === 'owed_to_me'
                        ? 'bg-emerald-700 text-white dark:border dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    They owe me
                  </button>
                  <button
                    type="button"
                    aria-pressed={direction === 'i_owe'}
                    disabled={isAdding}
                    onClick={() => setDirection('i_owe')}
                    className={`min-h-[38px] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                      direction === 'i_owe'
                        ? 'bg-amber-700 text-white dark:border dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    I owe them
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="iou-note"
                  className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Note (optional)
                </label>
                <input
                  id="iou-note"
                  type="text"
                  maxLength={120}
                  disabled={isAdding}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="e.g. Lunch split, Cab share"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                />
              </div>
            </div>

            {addError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-rose-400">
                {addError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isAdding}
                onClick={() => {
                  setShowAddForm(false);
                  setAddError(null);
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAdding}
                className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
              >
                {isAdding ? 'Saving...' : 'Save IOU'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* IOU List */}
      {visibleIous.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#111114]">
          <Users
            aria-hidden="true"
            className="mx-auto h-8 w-8 text-slate-400 dark:text-zinc-500"
          />
          <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">
            {statusFilter === 'pending'
              ? 'No pending Friend IOUs'
              : 'No settled Friend IOUs yet'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-zinc-400">
            {statusFilter === 'pending'
              ? 'Keep track of split lunches, cab shares, or borrowed cash with friends here.'
              : 'Settled IOUs appear here once marked settled and linked to a wallet.'}
          </p>
        </section>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
          {visibleIous.map((iou) => {
            const isOwedToMe = iou.direction === 'owed_to_me';
            const settledDate = iou.settled_at
              ? iou.settled_at.slice(0, 10)
              : null;

            return (
              <article
                key={iou.id}
                className="flex min-w-0 max-w-full flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#111114]"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="max-w-full truncate text-sm font-semibold text-slate-950 dark:text-white">
                        {iou.friend_name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          isOwedToMe
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                        }`}
                      >
                        {isOwedToMe ? 'They owe me' : 'I owe them'}
                      </span>
                    </div>
                    {iou.note && (
                      <p className="mt-1 break-words text-xs text-slate-700 dark:text-zinc-300">
                        {iou.note}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {iou.status === 'settled'
                        ? `Settled via ${iou.settled_wallet_name ?? 'Wallet'}${
                            settledDate ? ` · ${formatDateLabel(settledDate)}` : ''
                          }`
                        : `Added ${formatDateLabel(iou.created_at.slice(0, 10))}`}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-base font-bold tabular-nums ${
                      isOwedToMe
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrency(iou.amount, currency)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/[0.08]">
                  {iou.status === 'pending' && (
                    <button
                      type="button"
                      disabled={isDeletingIou || wallets.length === 0}
                      onClick={() => openSettleModal(iou)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400 sm:flex-none dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                    >
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Mark Settled</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isDeletingIou}
                    onClick={() => requestDeleteIou(iou)}
                    aria-label={`Delete IOU with ${iou.friend_name}`}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Settle IOU Confirmation Modal */}
      {settlingIou && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settle-iou-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => {
            if (!isSettling) {
              setSettlingIou(null);
            }
          }}
        >
          <div
            className="max-h-[90dvh] w-full max-w-full overflow-y-auto overflow-x-hidden rounded-t-2xl border border-slate-200 bg-white p-5 pb-6 text-slate-900 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-100"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/[0.08]">
              <h2
                id="settle-iou-title"
                className="text-base font-semibold text-slate-950 dark:text-white"
              >
                Settle Friend IOU
              </h2>
              <button
                type="button"
                disabled={isSettling}
                onClick={() => setSettlingIou(null)}
                aria-label="Close settle modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSettle} className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-white/[0.06] dark:bg-[#18181B]">
                <p className="font-semibold text-slate-950 dark:text-white">
                  {settlingIou.friend_name} ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatCurrency(settlingIou.amount, currency)}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-zinc-300">
                  {settlingIou.direction === 'owed_to_me'
                    ? `Choose which wallet received ${formatCurrency(
                        settlingIou.amount,
                        currency,
                      )} — this amount will be added to the selected wallet balance.`
                    : `Choose which wallet paid ${formatCurrency(
                        settlingIou.amount,
                        currency,
                      )} — this amount will be deducted from the selected wallet balance.`}
                </p>
              </div>

              <div>
                <label
                  htmlFor="settle-iou-wallet"
                  className="block text-sm font-medium text-slate-900 dark:text-zinc-200"
                >
                  Wallet Used for Settlement
                </label>
                <select
                  id="settle-iou-wallet"
                  required
                  disabled={isSettling || wallets.length === 0}
                  value={settleWalletId}
                  onChange={(event) => setSettleWalletId(event.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                >
                  {wallets.map((wallet) => (
                    <option
                      key={wallet.id}
                      value={wallet.id}
                      className="bg-white text-slate-950 dark:bg-[#18181B] dark:text-zinc-50"
                    >
                      {wallet.name} ({formatCurrency(wallet.balance, currency)})
                    </option>
                  ))}
                </select>
              </div>

              {settleError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-rose-400">
                  {settleError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSettling}
                  onClick={() => setSettlingIou(null)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSettling || wallets.length === 0}
                  className="min-h-[44px] w-full rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                >
                  {isSettling ? 'Settling...' : 'Confirm & Update Wallet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={deleteTargetIou !== null}
        title="Delete Friend IOU?"
        message={
          deleteTargetIou
            ? `Are you sure you want to delete the ${formatCurrency(
                deleteTargetIou.amount,
                currency,
              )} IOU with ${deleteTargetIou.friend_name}?`
            : ''
        }
        warningNote={
          deleteTargetIou?.status === 'settled'
            ? 'This removes the settled record only and will not reverse your wallet balance.'
            : null
        }
        isDeleting={isDeletingIou}
        error={deleteModalError}
        onCancel={() => {
          if (!isDeletingIou) {
            setDeleteTargetIou(null);
            setDeleteModalError(null);
          }
        }}
        onConfirm={handleConfirmDeleteIou}
      />
    </div>
  );
}

