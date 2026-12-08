'use client';

import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  warningNote?: string | null;
  confirmLabel?: string;
  isDeleting: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDeleteModal({
  isOpen,
  title,
  message,
  warningNote,
  confirmLabel = 'Yes, Delete',
  isDeleting,
  error,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      onClick={() => {
        if (!isDeleting) {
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
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
              <AlertTriangle aria-hidden="true" className="h-4 w-4" />
            </span>
            <h2
              id="confirm-delete-title"
              className="text-base font-semibold text-slate-950 dark:text-white"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            aria-label="Close delete confirmation"
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <p className="break-words rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-zinc-300">
            {message}
          </p>

          {warningNote && (
            <p className="break-words rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
              {warningNote}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="break-words rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancel}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void onConfirm()}
              className="min-h-[44px] w-full rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:bg-slate-400 sm:w-auto dark:bg-rose-600 dark:text-white dark:hover:bg-rose-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              {isDeleting ? 'Deleting...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

