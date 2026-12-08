'use client';

import { useState, type FormEvent } from 'react';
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
    <div className="relative flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-16 text-slate-900 sm:px-6 lg:px-8 dark:bg-[#09090B] dark:text-zinc-50">
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <ThemeToggle showLabel />
      </div>

      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
            Personal Finance · INR (₹)
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            SpendWise AI
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            {isSignUp
              ? 'Create your account to configure your persona and budgets.'
              : 'Sign in to access your persona dashboard and budgets.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-white/[0.08] dark:bg-[#111114] dark:shadow-none">
          <div
            role="group"
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-zinc-800 dark:bg-[#18181B]"
          >
            <button
              type="button"
              aria-pressed={!isSignUp}
              disabled={isLoading}
              onClick={() => switchMode('signin')}
              className={`min-h-[40px] rounded-md py-2 text-sm font-semibold transition-colors ${
                !isSignUp
                  ? 'bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={isSignUp}
              disabled={isLoading}
              onClick={() => switchMode('signup')}
              className={`min-h-[40px] rounded-md py-2 text-sm font-semibold transition-colors ${
                isSignUp
                  ? 'bg-slate-900 text-white dark:border dark:border-white/10 dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-900 dark:text-zinc-200"
              >
                Email address
              </label>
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
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-500"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-900 dark:text-zinc-200"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                minLength={6}
                disabled={isLoading}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isSignUp ? 'At least 6 characters' : '••••••••'}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-500"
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
              className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              {isLoading
                ? isSignUp
                  ? 'Creating account...'
                  : 'Signing in...'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

