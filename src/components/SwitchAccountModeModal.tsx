'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Check, GraduationCap, ShieldCheck, X } from 'lucide-react';
import { switchAccountMode } from '@/app/dashboard/actions';
import { PERSONA_ORDER, PERSONA_PRESETS } from '@/lib/persona-presets';
import type { UserPersona } from '@/types/finance';

interface SwitchAccountModeModalProps {
  currentPersona: UserPersona;
  onClose: () => void;
  onSwitched: (message: string) => void;
}

export function SwitchAccountModeModal({
  currentPersona,
  onClose,
  onSwitched,
}: SwitchAccountModeModalProps) {
  const router = useRouter();
  const [selectedPersona, setSelectedPersona] = useState<UserPersona>(() =>
    currentPersona === 'student' ? 'employee' : 'student',
  );
  const [addMissingPresets, setAddMissingPresets] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const targetPreset = PERSONA_PRESETS[selectedPersona];
  const isSameAsActive = selectedPersona === currentPersona;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await switchAccountMode({
        persona: selectedPersona,
        addMissingPresets,
      });

      if (!result.ok) {
        setError(result.error ?? 'Could not switch account mode.');
        setIsSubmitting(false);
        return;
      }

      const addedTotal =
        (result.addedCategories ?? 0) + (result.addedWallets ?? 0);
      const message = isSameAsActive
        ? addedTotal > 0
          ? `Added missing ${targetPreset.label} presets`
          : `${targetPreset.label} Mode active`
        : `Switched to ${targetPreset.label} Mode`;

      onClose();
      onSwitched(message);
      router.refresh();
    } catch {
      setError('Unable to switch account mode right now. Please try again.');
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-account-mode-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="max-h-[90dvh] w-full max-w-full overflow-y-auto overflow-x-hidden rounded-t-2xl border border-slate-200 bg-white p-5 pb-6 text-slate-900 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-50"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2
              id="switch-account-mode-title"
              className="text-base font-semibold text-slate-950 sm:text-lg dark:text-white"
            >
              Switch Account Mode
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
              Tailor wallets, categories, and AI coaching between Student and
              Employee modes.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close account mode switcher"
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PERSONA_ORDER.map((personaKey) => {
              const preset = PERSONA_PRESETS[personaKey];
              const isActive = currentPersona === personaKey;
              const isSelected = selectedPersona === personaKey;
              const Icon =
                personaKey === 'employee' ? Briefcase : GraduationCap;
              const previewWallets = preset.wallets
                .map((wallet) => wallet.name)
                .join(', ');

              return (
                <button
                  key={personaKey}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isSubmitting}
                  onClick={() => {
                    setSelectedPersona(personaKey);
                    setError(null);
                  }}
                  className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900/5 ring-2 ring-slate-900 dark:border-white/30 dark:bg-zinc-800 dark:ring-white/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#18181B] dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 dark:text-white">
                        <Icon
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-indigo-700 dark:text-zinc-200"
                        />
                        <span>{preset.label}</span>
                      </span>
                      {isActive && (
                        <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
                          Active
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                      {personaKey === 'employee'
                        ? 'Salaried budgeting for salary accounts, rent, bills, EMIs, and insurance.'
                        : 'Student budgeting for allowance, stipend, hostel/mess, and campus costs.'}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 dark:border-white/[0.06] dark:text-zinc-400">
                    Wallets: {previewWallets}
                  </p>
                </button>
              );
            })}
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm transition-colors hover:bg-slate-100/80 dark:border-white/[0.06] dark:bg-[#18181B] dark:hover:bg-zinc-800/70">
            <input
              type="checkbox"
              checked={addMissingPresets}
              disabled={isSubmitting}
              onChange={(event) => setAddMissingPresets(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-slate-900 focus:ring-slate-900 dark:border-zinc-700 dark:bg-[#111114] dark:text-zinc-100 dark:focus:ring-zinc-500"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-slate-900 sm:text-sm dark:text-zinc-100">
                Add missing {targetPreset.label} preset categories &amp; wallets
              </span>
              <span className="mt-0.5 block text-xs text-slate-600 dark:text-zinc-400">
                Safely adds only presets you don&apos;t already have — zero
                duplicates.
              </span>
            </span>
          </label>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
            />
            <span>
              Non-destructive: your existing wallets, categories, transactions,
              budgets, IOUs, and savings goals stay completely untouched.
            </span>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:w-auto dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              <Check aria-hidden="true" className="h-4 w-4" />
              <span>
                {isSubmitting
                  ? 'Updating Mode...'
                  : isSameAsActive
                    ? `Keep ${targetPreset.label} Mode`
                    : `Switch to ${targetPreset.label} Mode`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

