export type UserPersona = 'student' | 'employee';

export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'upi'
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'bank_transfer';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'upi',
  'cash',
  'debit_card',
  'credit_card',
  'bank_transfer',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  cash: 'Cash',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  bank_transfer: 'Bank Transfer',
};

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

export interface TransactionRecord {
  id: string;
  category_id: string;
  category_name: string;
  category_color: string;
  kind: TransactionType;
  amount: number;
  payment_method: PaymentMethod;
  note: string | null;
  occurred_on: string;
  created_at: string;
}
