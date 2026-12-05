export type UserPersona = 'student' | 'employee';

export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'upi'
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'bank_transfer';

export interface CategoryPreset {
  id: string;
  name: string;
  kind: TransactionType;
  color: string;
}

export interface BudgetPreset {
  categoryName: string;
  limitAmount: number;
  monthStart: string;
}

export interface PersonaConfig {
  persona: UserPersona;
  label: string;
  description: string;
  categories: CategoryPreset[];
  budgets: BudgetPreset[];
  defaultIncome: number;
}

