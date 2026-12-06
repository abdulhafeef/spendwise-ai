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

export interface UserProfile {
  id: string;
  persona: UserPersona;
  currency: string;
  monthly_income: number;
}

export interface CategoryRecord {
  id: string;
  name: string;
  kind: TransactionType;
  color: string;
}

export interface BudgetWithCategory {
  id: string;
  category_id: string;
  category_name: string;
  category_color: string;
  month_start: string;
  limit_amount: number;
}
