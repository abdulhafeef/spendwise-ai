'use client';

import { useActionState, useState } from 'react';
import { Briefcase, GraduationCap } from 'lucide-react';
import {
  completeOnboarding,
  type OnboardingActionState,
} from '@/app/onboarding/actions';
import { ThemeToggle } from '@/components/ThemeToggle';
import { formatCurrency } from '@/lib/format';
import { PERSONA_ORDER, PERSONA_PRESETS } from '@/lib/persona-presets';
import { createClient } from '@/lib/supabase/client';
import type { UserPersona } from '@/types/finance';

const INITIAL_STATE: OnboardingActionState = { error: null };

export function OnboardingForm({ userEmail }: { userEmail: string }) {
  const [selectedPersona, setSelectedPersona] =
    useState<UserPersona>('student');
  const [monthlyIncome, setMonthlyIncome] = useState<string>(
    String(PERSONA_PRESETS.student.defaultIncome),
  );
  const [hasEditedIncome, setHasEditedIncome] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [state, formAction, isPending] = useActionState(
    completeOnboarding,
    INITIAL_STATE,
  );

  function handleSelectPersona(persona: UserPersona) {
    setSelectedPersona(persona);
    if (!hasEditedIncome) {
      setMonthlyIncome(String(PERSONA_PRESETS[persona].defaultIncome));
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.assign('/login');
    } catch {
      setIsSigningOut(false);
    }
  }

  const activePreset = PERSONA_PRESETS[selectedPersona];
  const totalStarterBudget = activePreset.budgets.reduce(
    (sum, item) => sum + item.limitAmount,
    0,
  );

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6 lg:px-8 dark:bg-[#09090B] dark:text-zinc-50">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              SpendWise AI · Setup
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Configure your INR workspace
            </h1>
            {userEmail && (
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Signed in as{' '}
                <span className="font-medium text-slate-900 dark:text-zinc-200">
                  {userEmail}
                </span>
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle showLabel />
            <button
              type="button"
              disabled={isSigningOut || isPending}
              onClick={handleSignOut}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              {isSigningOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </header>

        <form action={formAction} className="space-y-6">
          <input type="hidden" name="persona" value={selectedPersona} />

          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#111114]">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              1. Choose your persona
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              This seeds your starter income/expense categories, wallets, and
              monthly INR budget limits. Savings and investments stay separate
              from expense budgets.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {PERSONA_ORDER.map((personaKey) => {
                const preset = PERSONA_PRESETS[personaKey];
                const isSelected = selectedPersona === personaKey;
                const budgetSum = preset.budgets.reduce(
                  (sum, budget) => sum + budget.limitAmount,
                  0,
                );
                const PersonaIcon =
                  personaKey === 'employee' ? Briefcase : GraduationCap;

                return (
                  <button
                    key={personaKey}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isPending}
                    onClick={() => handleSelectPersona(personaKey)}
                    className={`relative flex flex-col justify-between rounded-xl border p-5 text-left transition-all ${
                      isSelected
                        ? 'border-zinc-950 bg-zinc-50/80 text-zinc-950 ring-1 ring-zinc-950 dark:border-emerald-400/70 dark:bg-emerald-500/[0.05] dark:text-zinc-50 dark:ring-1 dark:ring-emerald-400/40'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              isSelected
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400'
                                : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300'
                            }`}
                          >
                            <PersonaIcon
                              aria-hidden="true"
                              className="h-5 w-5"
                            />
                          </span>
                          <div className="min-w-0">
                            <span className="block text-base font-semibold text-slate-950 dark:text-white">
                              {preset.label}
                            </span>
                            <span
                              className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                                isSelected
                                  ? 'border-zinc-300 bg-white text-zinc-900 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100'
                                  : 'border-transparent bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}
                            >
                              {formatCurrency(preset.defaultIncome)}/mo
                            </span>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                            Selected ✓
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-3 text-sm ${
                          isSelected
                            ? 'text-slate-700 dark:text-zinc-300'
                            : 'text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        {preset.description}
                      </p>
                    </div>

                    <p
                      className={`mt-4 border-t pt-3 text-xs font-medium ${
                        isSelected
                          ? 'border-slate-200/80 text-slate-700 dark:border-emerald-500/20 dark:text-zinc-300'
                          : 'border-slate-100 text-slate-600 dark:border-white/[0.06] dark:text-zinc-400'
                      }`}
                    >
                      {preset.wallets.length}{' '}
                      {preset.wallets.length === 1 ? 'wallet' : 'wallets'} ·{' '}
                      {preset.categories.length} categories ·{' '}
                      {formatCurrency(budgetSum)} starter expense budgets
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-white/[0.08] dark:bg-[#111114]">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              2. Confirm monthly income (INR)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Enter your expected monthly inflow in Indian Rupees (₹). You can
              adjust this later.
            </p>

            <div className="mt-4 max-w-sm">
              <label
                htmlFor="monthly_income"
                className="block text-sm font-medium text-slate-900 dark:text-zinc-200"
              >
                Monthly Income (₹)
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm font-semibold text-slate-500 dark:text-zinc-400"
                >
                  ₹
                </span>
                <input
                  id="monthly_income"
                  name="monthly_income"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  required
                  disabled={isPending}
                  value={monthlyIncome}
                  onChange={(event) => {
                    setHasEditedIncome(true);
                    setMonthlyIncome(event.target.value);
                  }}
                  className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-8 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900"
                />
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
                Starter expense budget limits for {activePreset.label}:{' '}
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                  {formatCurrency(totalStarterBudget)}
                </span>
              </p>
            </div>
          </section>

          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
            >
              {state.error}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isPending || isSigningOut}
              className="min-h-[44px] rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              {isPending
                ? 'Setting up your workspace...'
                : 'Save & Continue to Dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
