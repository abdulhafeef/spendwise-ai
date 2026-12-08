'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

export const THEME_STORAGE_KEY = 'spendwise-theme';
const THEME_CHANGE_EVENT = 'spendwise-theme-change';

function subscribeToTheme(callback: () => void) {
  const handleCustomChange = () => callback();
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      const nextDark = event.newValue === 'dark';
      document.documentElement.classList.toggle('dark', nextDark);
      callback();
    }
  };

  window.addEventListener(THEME_CHANGE_EVENT, handleCustomChange);
  window.addEventListener('storage', handleStorageChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, handleCustomChange);
    window.removeEventListener('storage', handleStorageChange);
  };
}

function getClientThemeSnapshot(): boolean {
  return document.documentElement.classList.contains('dark');
}

function getServerThemeSnapshot(): boolean {
  return false;
}

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggle({
  showLabel = false,
  className = '',
}: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot,
  );

  function handleToggle() {
    const nextDark = !isDark;
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        nextDark ? 'dark' : 'light',
      );
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800 dark:focus:ring-zinc-500 ${
        showLabel ? 'px-3 text-xs font-semibold' : 'w-11'
      } ${className}`}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="h-4 w-4 text-amber-400" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4 text-slate-700" />
      )}
      {showLabel && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}

