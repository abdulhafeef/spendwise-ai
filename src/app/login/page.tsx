'use client';

import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { createClient } from '@/lib/supabase/client';

type AuthMode = 'signin' | 'signup';

function withAuthTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  actionLabel: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `${actionLabel} timed out. Please check your internet connection and try again.`,
        ),
      );
    }, timeoutMs);

    promise.then(
      (result) => {
        clearTimeout(timer);
        resolve(result);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();

      if (mode === 'signin') {
        const { error: signInError } = await withAuthTimeout(
          supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          }),
          15000,
          'Sign in',
        );

        if (signInError) {
          setError(signInError.message);
          return;
        }

        window.location.assign('/dashboard');
        return;
      }

      const { data, error: signUpError } = await withAuthTimeout(
        supabase.auth.signUp({
          email: trimmedEmail,
          password,
        }),
        15000,
        'Account creation',
      );

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        window.location.assign('/dashboard');
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setError(
          'An account with this email already exists. Try signing in instead.',
        );
        return;
      }

      setNotice(
        'Account created. Please check your email inbox to confirm your address before signing in.',
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach authentication service. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  const isSignUp = mode === 'signup';

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden bg-white text-zinc-950 lg:grid lg:grid-cols-12 dark:bg-[#09090B] dark:text-zinc-50">
      {/* Desktop Showcase Panel */}
      <aside className="relative hidden min-w-0 max-w-full overflow-hidden border-r border-zinc-200 bg-zinc-50 p-10 lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7 xl:p-14 dark:border-white/[0.08] dark:bg-[#111114]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-zinc-300 [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_85%)] dark:text-zinc-800"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-950 shadow-xs dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-400 dark:shadow-none">
            <Wallet aria-hidden="true" className="h-4 w-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
            SpendWise AI
          </span>
          <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300">
            INR (₹)
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6 py-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 xl:text-4xl dark:text-white">
              Track every rupee, without the spreadsheet stress.
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Manage student allowances or salaried accounts with multi-wallet
              balances, calm savings milestones, and 2-second AI Quick Add.
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-emerald-500/25 dark:bg-[#18181B] dark:bg-gradient-to-br dark:from-emerald-500/[0.06] dark:via-[#18181B] dark:to-[#18181B] dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Total Available Balance
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
                  +₹10,590 this month
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-zinc-950 dark:text-white">
                  ₹18,930
                </span>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
                    Cash
                  </span>
                  <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-teal-700 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-300">
                    Bank
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-xs dark:border-white/[0.08] dark:bg-[#18181B] dark:shadow-none">
              <div className="flex items-center gap-2 text-xs">
                <Sparkles
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                />
                <span className="font-mono text-zinc-600 dark:text-zinc-300">
                  &ldquo;120 tea cash&rdquo;
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <ArrowRight
                  aria-hidden="true"
                  className="h-3 w-3 text-zinc-400 dark:text-zinc-500"
                />
                <span>Expense · ₹120 · Cash in Hand</span>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5 shadow-xs dark:border-white/[0.08] dark:bg-[#18181B] dark:shadow-none">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  New Laptop
                </span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  68% funded
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className="h-full w-[68%] rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Student &amp; Employee Modes · Multi-Wallet Tracking · Smart AI
          Insights
        </p>
      </aside>

      {/* Right Auth Panel (Full width on mobile/tablet) */}
      <main className="flex min-h-dvh w-full min-w-0 max-w-full flex-col overflow-x-hidden bg-white lg:col-span-6 xl:col-span-5 dark:bg-[#09090B]">
        {/* Mobile/Tablet Top Bar */}
        <header className="flex w-full min-w-0 items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-950 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Wallet aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-zinc-950 dark:text-white">
              SpendWise AI
            </span>
            <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:border-white/10 dark:bg-[#18181B] dark:text-zinc-300">
              INR (₹)
            </span>
          </div>
          <ThemeToggle className="shrink-0" />
        </header>

        {/* Desktop Theme Switcher */}
        <div className="hidden w-full min-w-0 items-center justify-end px-6 py-5 lg:flex">
          <ThemeToggle showLabel className="shrink-0" />
        </div>

        <div className="mx-auto my-auto w-full max-w-[420px] px-4 py-6 sm:px-6 lg:max-w-[400px] lg:py-0 lg:pb-10">
          <p className="mb-3 text-center text-xs font-medium text-zinc-600 lg:hidden dark:text-zinc-400">
            Track every rupee, effortlessly.
          </p>

          <div className="w-full rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:p-7 dark:border-white/[0.08] dark:bg-[#111114] dark:shadow-none">
            <div className="mb-5">
              <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                {isSignUp ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {isSignUp
                  ? 'Set up your personal finance workspace in seconds.'
                  : 'Sign in to access your wallets, budgets, and AI insights.'}
              </p>
            </div>

            <div
              role="group"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#18181B]"
            >
              <button
                type="button"
                aria-pressed={!isSignUp}
                disabled={isLoading}
                onClick={() => switchMode('signin')}
                className={`min-h-[44px] rounded-md py-2 text-sm font-semibold transition-colors ${
                  !isSignUp
                    ? 'bg-zinc-950 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-700 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                aria-pressed={isSignUp}
                disabled={isLoading}
                onClick={() => switchMode('signup')}
                className={`min-h-[44px] rounded-md py-2 text-sm font-semibold transition-colors ${
                  isSignUp
                    ? 'bg-zinc-950 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-700 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-200"
                >
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                  />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isLoading}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="block min-h-[48px] w-full rounded-lg border border-zinc-300 bg-white py-2.5 pr-3.5 pl-10 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none disabled:bg-zinc-100 disabled:text-zinc-500 sm:text-sm dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-200"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    disabled={isLoading}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={isSignUp ? 'At least 6 characters' : '••••••••'}
                    className="block min-h-[48px] w-full rounded-lg border border-zinc-300 bg-white py-2.5 pr-12 pl-10 text-base text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none disabled:bg-zinc-100 disabled:text-zinc-500 sm:text-sm dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-1 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 transition-colors hover:text-zinc-800 disabled:opacity-50 dark:text-zinc-400 dark:hover:text-zinc-200"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400"
                >
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
              >
                {isLoading && (
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                )}
                <span>
                  {isLoading
                    ? isSignUp
                      ? 'Creating account...'
                      : 'Signing in...'
                    : isSignUp
                      ? 'Create account'
                      : 'Sign in'}
                </span>
              </button>
            </form>
          </div>

          {/* Mobile/Tablet Feature Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 lg:hidden">
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-300">
              Student &amp; Employee
            </span>
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-300">
              Multi-Wallet
            </span>
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-white/[0.08] dark:bg-[#111114] dark:text-zinc-300">
              AI Quick Add
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
