export type UserPersona = 'student' | 'employee';

export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'upi'
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'bank_transfer';

export type WalletType = 'cash' | 'bank' | 'upi' | 'other';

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

export const WALLET_TYPES: WalletType[] = ['cash', 'bank', 'upi', 'other'];

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Cash',
  bank: 'Bank',
  upi: 'UPI',
  other: 'Other',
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

export interface WalletRecord {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  created_at: string;
}

export interface TransactionRecord {
  id: string;
  category_id: string;
  category_name: string;
  category_color: string;
  wallet_id: string | null;
  wallet_name: string | null;
  kind: TransactionType;
  amount: number;
  payment_method: PaymentMethod;
  note: string | null;
  occurred_on: string;
  created_at: string;
}

export interface SavingsGoalRecord {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  created_at: string;
}

export interface GoalContributionRecord {
  id: string;
  goal_id: string;
  wallet_id: string | null;
  wallet_name: string | null;
  amount: number;
  note: string | null;
  occurred_on: string;
  created_at: string;
}
