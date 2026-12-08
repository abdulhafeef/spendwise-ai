import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { OnboardingForm } from '@/app/onboarding/OnboardingForm';
import { createClient } from '@/lib/supabase/server';

async function OnboardingGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-[#09090B]">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800 dark:border-rose-500/20 dark:bg-[#111114] dark:text-rose-400"
        >
          Unable to verify your profile status: {profileError.message}
        </div>
      </div>
    );
  }

  if (profile) {
    redirect('/dashboard');
  }

  return <OnboardingForm userEmail={user.email ?? ''} />;
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600 dark:bg-[#09090B] dark:text-zinc-400">
          Loading onboarding...
        </div>
      }
    >
      <OnboardingGate />
    </Suspense>
  );
}

