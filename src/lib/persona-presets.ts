import type { PersonaConfig, UserPersona } from '@/types/finance';

const DEFAULT_MONTH_START = '2026-12-01';

export const PERSONA_PRESETS: Record<UserPersona, PersonaConfig> = {
  student: {
    persona: 'student',
    label: 'Student',
    description:
      'Monthly allowance, stipend, and campus living budget in INR with savings kept outside expense limits.',
    defaultIncome: 18000,
    categories: [
      {
        id: 'stu-allowance',
        name: 'Allowance & Support',
        kind: 'income',
        color: '#059669',
      },
      {
        id: 'stu-stipend',
        name: 'Stipend & Freelance',
        kind: 'income',
        color: '#0d9488',
      },
      {
        id: 'stu-scholarship',
        name: 'Scholarship & Grants',
        kind: 'income',
        color: '#16a34a',
      },
      {
        id: 'stu-other-income',
        name: 'Other',
        kind: 'income',
        color: '#64748b',
      },
      {
        id: 'stu-hostel',
        name: 'Hostel & Rent',
        kind: 'expense',
        color: '#2563eb',
      },
      {
        id: 'stu-food',
        name: 'Mess & Dining',
        kind: 'expense',
        color: '#ea580c',
      },
      {
        id: 'stu-academics',
        name: 'Books & Academics',
        kind: 'expense',
        color: '#7c3aed',
      },
      {
        id: 'stu-commute',
        name: 'Campus Commute',
        kind: 'expense',
        color: '#0284c7',
      },
      {
        id: 'stu-recharge',
        name: 'Mobile & Subscriptions',
        kind: 'expense',
        color: '#db2777',
      },
      {
        id: 'stu-personal',
        name: 'Personal & Social',
        kind: 'expense',
        color: '#ca8a04',
      },
      {
        id: 'stu-other-expense',
        name: 'Other',
        kind: 'expense',
        color: '#64748b',
      },
    ],
    budgets: [
      {
        categoryName: 'Hostel & Rent',
        limitAmount: 5500,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Mess & Dining',
        limitAmount: 4000,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Books & Academics',
        limitAmount: 1500,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Campus Commute',
        limitAmount: 1200,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Mobile & Subscriptions',
        limitAmount: 800,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Personal & Social',
        limitAmount: 1500,
        monthStart: DEFAULT_MONTH_START,
      },
    ],
  },
  employee: {
    persona: 'employee',
    label: 'Employee',
    description:
      'Salaried monthly budget in INR covering housing, utilities, groceries, and lifestyle with surplus kept separate from expenses.',
    defaultIncome: 85000,
    categories: [
      {
        id: 'emp-salary',
        name: 'Monthly Salary',
        kind: 'income',
        color: '#059669',
      },
      {
        id: 'emp-bonus',
        name: 'Bonus & Reimbursements',
        kind: 'income',
        color: '#0d9488',
      },
      {
        id: 'emp-other-income',
        name: 'Other',
        kind: 'income',
        color: '#64748b',
      },
      {
        id: 'emp-rent',
        name: 'Rent & Housing',
        kind: 'expense',
        color: '#2563eb',
      },
      {
        id: 'emp-groceries',
        name: 'Groceries & Dining',
        kind: 'expense',
        color: '#ea580c',
      },
      {
        id: 'emp-utilities',
        name: 'Utilities & Internet',
        kind: 'expense',
        color: '#0284c7',
      },
      {
        id: 'emp-commute',
        name: 'Commute & Fuel',
        kind: 'expense',
        color: '#7c3aed',
      },
      {
        id: 'emp-health',
        name: 'Healthcare & Fitness',
        kind: 'expense',
        color: '#dc2626',
      },
      {
        id: 'emp-lifestyle',
        name: 'Shopping & Leisure',
        kind: 'expense',
        color: '#db2777',
      },
      {
        id: 'emp-other-expense',
        name: 'Other',
        kind: 'expense',
        color: '#64748b',
      },
    ],
    budgets: [
      {
        categoryName: 'Rent & Housing',
        limitAmount: 24000,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Groceries & Dining',
        limitAmount: 12000,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Utilities & Internet',
        limitAmount: 4500,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Commute & Fuel',
        limitAmount: 5500,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Healthcare & Fitness',
        limitAmount: 3500,
        monthStart: DEFAULT_MONTH_START,
      },
      {
        categoryName: 'Shopping & Leisure',
        limitAmount: 6000,
        monthStart: DEFAULT_MONTH_START,
      },
    ],
  },
};

export const PERSONA_ORDER: UserPersona[] = ['student', 'employee'];

