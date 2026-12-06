'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  completeOnboarding,
  type OnboardingActionState,
} from '@/app/onboarding/actions';
import { formatCurrency } from '@/lib/format';
import { PERSONA_ORDER, PERSONA_PRESETS } from '@/lib/persona-presets';
import { createClient } from '@/lib/supabase/client';
import type { UserPersona } from '@/types/finance';

const INITIAL_STATE: OnboardingActionState = { error: null };

export function OnboardingForm({ userEmail }: { userEmail: string }) {
  const router = useRouter();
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
      router.replace('/login');
      router.refresh();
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
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              SpendWise AI · Setup
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              Configure your INR workspace
            </h1>
            {userEmail && (
              <p className="mt-1 text-sm text-slate-600">
                Signed in as{' '}
                <span className="font-medium text-slate-900">{userEmail}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isSigningOut || isPending}
            onClick={handleSignOut}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSigningOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </header>

        <form action={formAction} className="space-y-6">
          <input type="hidden" name="persona" value={selectedPersona} />

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-950">
              1. Choose your persona
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This seeds your starter income/expense categories and monthly INR
              budget limits. Savings and investments stay separate from expense
              budgets.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {PERSONA_ORDER.map((personaKey) => {
                const preset = PERSONA_PRESETS[personaKey];
                const isSelected = selectedPersona === personaKey;
                const budgetSum = preset.budgets.reduce(
                  (sum, budget) => sum + budget.limitAmount,
                  0,
                );

                return (
                  <button
                    key={personaKey}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isPending}
                    onClick={() => handleSelectPersona(personaKey)}
                    className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-semibold">
                          {preset.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {formatCurrency(preset.defaultIncome)}/mo
                        </span>
                      </div>
                      <p
                        className={`mt-2 text-sm ${
                          isSelected ? 'text-slate-200' : 'text-slate-600'
                        }`}
                      >
                        {preset.description}
                      </p>
                    </div>

                    <p
                      className={`mt-4 border-t pt-3 text-xs font-medium ${
                        isSelected
                          ? 'border-white/20 text-slate-200'
                          : 'border-slate-100 text-slate-600'
                      }`}
                    >
                      {preset.categories.length} categories ·{' '}
                      {formatCurrency(budgetSum)} starter expense budgets
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-950">
              2. Confirm monthly income (INR)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter your expected monthly inflow in Indian Rupees (₹). You can
              adjust this later.
            </p>

            <div className="mt-4 max-w-sm">
              <label
                htmlFor="monthly_income"
                className="block text-sm font-medium text-slate-900"
              >
                Monthly Income (₹)
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm font-semibold text-slate-500"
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
                  className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-8 font-mono text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Starter expense budget limits for {activePreset.label}:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatCurrency(totalStarterBudget)}
                </span>
              </p>
            </div>
          </section>

          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {state.error}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isPending || isSigningOut}
              className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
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
