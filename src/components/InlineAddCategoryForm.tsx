'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { createCategory } from '@/app/dashboard/actions';
import type { CategoryRecord, TransactionType } from '@/types/finance';

interface InlineAddCategoryFormProps {
  defaultKind?: TransactionType;
  allowKindToggle?: boolean;
  onCancel: () => void;
  onCreated?: (category: CategoryRecord) => void;
}

export function InlineAddCategoryForm({
  defaultKind = 'expense',
  allowKindToggle = false,
  onCancel,
  onCreated,
}: InlineAddCategoryFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TransactionType>(defaultKind);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleCreate() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a category name.');
      return;
    }

    setIsSaving(true);
    try {
      const result = await createCategory({
        name: trimmed,
        kind: allowKindToggle ? kind : defaultKind,
      });

      if (!result.ok || !result.category) {
        setError(result.error ?? 'Could not create category.');
        setIsSaving(false);
        return;
      }

      setName('');
      setIsSaving(false);
      onCreated?.(result.category);
      router.refresh();
    } catch {
      setError('Unable to create category. Please try again.');
      setIsSaving(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleCreate();
  }

  const content = (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {allowKindToggle && (
        <div
          role="group"
          aria-label="Category type"
          className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
        >
          {(['expense', 'income'] as const).map((option) => (
            <button
              key={option}
              type="button"
              disabled={isSaving}
              onClick={() => setKind(option)}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                kind === option
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {option === 'expense' ? 'Expense' : 'Income'}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="text"
          maxLength={40}
          disabled={isSaving}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (!allowKindToggle && event.key === 'Enter') {
              event.preventDefault();
              void handleCreate();
            }
          }}
          placeholder="e.g. Food with Friends, Side Hustle"
          aria-label="New category name"
          className="block w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
        />
        <div className="flex items-center gap-2">
          <button
            type={allowKindToggle ? 'submit' : 'button'}
            disabled={isSaving}
            onClick={allowKindToggle ? undefined : () => void handleCreate()}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-400"
          >
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{isSaving ? 'Adding...' : 'Add'}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );

  if (allowKindToggle) {
    return <form onSubmit={handleFormSubmit}>{content}</form>;
  }

  return content;
}

