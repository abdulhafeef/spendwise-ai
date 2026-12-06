'use client';

import { useState } from 'react';
import { AppShell, type NavSection } from '@/components/AppShell';
import { formatCurrency } from '@/lib/format';
import { PERSONA_PRESETS } from '@/lib/persona-presets';
import type {
  BudgetWithCategory,
  CategoryRecord,
  PaymentMethod,
  UserProfile,
} from '@/types/finance';

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  bank_transfer: 'Bank Transfer',
};

interface DashboardClientProps {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  monthStart: string;
  userEmail: string;
}

function OverviewSection({
  profile,
  categories,
  budgets,
  onNavigate,
}: {
  profile: UserProfile;
  categories: CategoryRecord[];
  budgets: BudgetWithCategory[];
  onNavigate: (section: NavSection) => void;
}) {
  const personaMeta = PERSONA_PRESETS[profile.persona];
  const totalBudget = budgets.reduce((sum, item) => sum + item.limit_amount, 0);
  const projectedSurplus = profile.monthly_income - totalBudget;
  const incomeCategories = categories.filter((c) => c.kind === 'income');
  const expenseCategories = categories.filter((c) => c.kind === 'expense');

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-950">
                {personaMeta.label} Account Overview
              </h2>
              <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {profile.currency} (₹)
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {personaMeta.description}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Key metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Monthly Income
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(profile.monthly_income, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Saved for {personaMeta.label.toLowerCase()} profile
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Planned Expense Budget
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(totalBudget, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Across {budgets.length} expense categories
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Recorded Expenses
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {formatCurrency(0, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">0 transactions recorded</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Planned Net Surplus
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              projectedSurplus >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(projectedSurplus, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Savings excluded from expense limits
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-950">
              Saved Categories
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-950"
            >
              View budget limits
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Income ({incomeCategories.length})
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {incomeCategories.map((category) => (
                  <li
                    key={category.id}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Expenses ({expenseCategories.length})
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {expenseCategories.map((category) => (
                  <li
                    key={category.id}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    {category.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-white p-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-950">
              Recent Activity
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              No transactions have been recorded yet. Once entries are added,
              real income, expenses, and cashflow calculations will populate
              here.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
            >
              Go to Transactions
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function TransactionsSection({ profile }: { profile: UserProfile }) {
  const personaLabel = PERSONA_PRESETS[profile.persona].label;
  const paymentMethods = Object.entries(PAYMENT_METHOD_LABELS) as [
    PaymentMethod,
    string,
  ][];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <h2 className="text-base font-semibold text-slate-950">
          No transactions recorded
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
          Your {personaLabel.toLowerCase()} ledger is empty with zero synthetic
          sample rows. Recorded income and expense entries will appear here with
          category and payment method filtering.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {paymentMethods.map(([method, label]) => (
            <span
              key={method}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              {label}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

function BudgetsSection({
  profile,
  budgets,
  monthStart,
}: {
  profile: UserProfile;
  budgets: BudgetWithCategory[];
  monthStart: string;
}) {
  const personaLabel = PERSONA_PRESETS[profile.persona].label;
  const totalBudget = budgets.reduce((sum, item) => sum + item.limit_amount, 0);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-950">
            {personaLabel} Monthly Expense Budgets
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Savings and investments are excluded from expense limits so{' '}
            <span className="font-mono text-xs font-semibold text-slate-800">
              income - expenses
            </span>{' '}
            stays accurate.
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Total Limit ({monthStart})
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-950">
            {formatCurrency(totalBudget, profile.currency)}
          </p>
        </div>
      </section>

      {budgets.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h3 className="text-sm font-semibold text-slate-950">
            No budgets found for {monthStart}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            No expense category limits are configured for the current month yet.
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200">
            {budgets.map((budget) => (
              <div key={budget.id} className="space-y-2 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: budget.category_color }}
                    />
                    <span className="text-sm font-semibold text-slate-950">
                      {budget.category_name}
                    </span>
                  </div>
                  <div className="font-mono text-sm text-slate-700">
                    <span className="font-semibold text-slate-950">
                      {formatCurrency(0, profile.currency)}
                    </span>{' '}
                    / {formatCurrency(budget.limit_amount, profile.currency)}
                  </div>
                </div>
                <div
                  aria-label={`${budget.category_name} usage 0%`}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div className="h-full w-0 rounded-full bg-slate-900" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function InsightsSection({ profile }: { profile: UserProfile }) {
  const personaLabel = PERSONA_PRESETS[profile.persona].label;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <h2 className="text-base font-semibold text-slate-950">
          Insights require transaction history
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
          No analytics or spend breakdowns are synthesized for your{' '}
          {personaLabel.toLowerCase()} account without actual entries. Once
          transactions are logged, this section will summarize category variance
          against your{' '}
          {formatCurrency(profile.monthly_income, profile.currency)} monthly
          income and payment method mix.
        </p>
      </section>
    </div>
  );
}

export function DashboardClient({
  profile,
  categories,
  budgets,
  monthStart,
  userEmail,
}: DashboardClientProps) {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const totalBudgetLimit = budgets.reduce(
    (sum, item) => sum + item.limit_amount,
    0,
  );

  return (
    <AppShell
      persona={profile.persona}
      monthlyIncome={profile.monthly_income}
      currency={profile.currency}
      totalBudgetLimit={totalBudgetLimit}
      userEmail={userEmail}
      activeSection={activeSection}
      onSectionChange={setActiveSection}
    >
      {activeSection === 'overview' && (
        <OverviewSection
          profile={profile}
          categories={categories}
          budgets={budgets}
          onNavigate={setActiveSection}
        />
      )}
      {activeSection === 'transactions' && (
        <TransactionsSection profile={profile} />
      )}
      {activeSection === 'budgets' && (
        <BudgetsSection
          profile={profile}
          budgets={budgets}
          monthStart={monthStart}
        />
      )}
      {activeSection === 'insights' && <InsightsSection profile={profile} />}
    </AppShell>
  );
}

