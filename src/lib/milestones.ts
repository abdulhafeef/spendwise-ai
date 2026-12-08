import type { SavingsGoalRecord, TransactionRecord } from '@/types/finance';

export interface MilestoneStep {
  percent: 10 | 25 | 50 | 75 | 100;
  label: string;
  targetAmount: number;
  unlocked: boolean;
}

export interface GoalMilestoneSummary {
  milestones: MilestoneStep[];
  unlockedCount: number;
  nextMilestone: MilestoneStep | null;
  remainingToNext: number;
}

export interface BudgetThresholdItem {
  limit_amount: number;
  spent_amount: number;
  percentage: number;
}

export interface MonthlyWinsSummary {
  noSpendDays: number;
  elapsedDays: number;
  underBudgetCount: number;
  activeBudgetCount: number;
}

const MILESTONE_DEFINITIONS: Array<{
  percent: 10 | 25 | 50 | 75 | 100;
  label: string;
}> = [
  { percent: 10, label: 'First Step' },
  { percent: 25, label: 'Quarter Way' },
  { percent: 50, label: 'Halfway There' },
  { percent: 75, label: 'Almost Done' },
  { percent: 100, label: 'Goal Reached' },
];

export function getGoalMilestones(
  goal: Pick<SavingsGoalRecord, 'target_amount' | 'saved_amount'>,
): GoalMilestoneSummary {
  const target = Math.max(0, goal.target_amount);
  const saved = Math.max(0, goal.saved_amount);

  const milestones: MilestoneStep[] = MILESTONE_DEFINITIONS.map((def) => {
    const milestoneTarget = Math.round(target * (def.percent / 100));
    const unlocked = target > 0 && saved + 1e-6 >= milestoneTarget;
    return {
      percent: def.percent,
      label: def.label,
      targetAmount: milestoneTarget,
      unlocked,
    };
  });

  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const nextMilestone = milestones.find((m) => !m.unlocked) ?? null;
  const remainingToNext = nextMilestone
    ? Math.max(0, Math.round((nextMilestone.targetAmount - saved) * 100) / 100)
    : 0;

  return {
    milestones,
    unlockedCount,
    nextMilestone,
    remainingToNext,
  };
}

export function getNewlyUnlockedMilestone(
  targetAmount: number,
  previousSavedAmount: number,
  nextSavedAmount: number,
): MilestoneStep | null {
  if (nextSavedAmount <= previousSavedAmount || targetAmount <= 0) {
    return null;
  }

  const before = getGoalMilestones({
    target_amount: targetAmount,
    saved_amount: previousSavedAmount,
  }).milestones;
  const after = getGoalMilestones({
    target_amount: targetAmount,
    saved_amount: nextSavedAmount,
  }).milestones;

  const newlyUnlocked = after.filter(
    (step, index) => step.unlocked && !before[index]?.unlocked,
  );
  return newlyUnlocked.length > 0
    ? newlyUnlocked[newlyUnlocked.length - 1]
    : null;
}

export function calculateMonthlyWins(
  transactions: TransactionRecord[],
  budgetProgress: BudgetThresholdItem[],
  todayDate: string,
): MonthlyWinsSummary {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayDate);
  const year = match ? Number(match[1]) : 2026;
  const month = match ? Number(match[2]) : 1;
  const elapsedDays = match ? Math.max(1, Number(match[3])) : 1;
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-`;

  const spendDays = new Set<string>();
  for (const tx of transactions) {
    // Strictly exclude transfers and income; only actual expenses count as spending.
    if (tx.kind !== 'expense') {
      continue;
    }
    if (tx.amount > 0 && tx.occurred_on.startsWith(monthPrefix)) {
      spendDays.add(tx.occurred_on);
    }
  }

  let noSpendDays = 0;
  for (let d = 1; d <= elapsedDays; d += 1) {
    const isoDay = `${monthPrefix}${String(d).padStart(2, '0')}`;
    if (!spendDays.has(isoDay)) {
      noSpendDays += 1;
    }
  }

  const activeBudgets = budgetProgress.filter((item) => item.limit_amount > 0);
  const underBudgetCount = activeBudgets.filter(
    (item) => item.spent_amount < item.limit_amount * 0.8 && item.percentage < 80,
  ).length;

  return {
    noSpendDays,
    elapsedDays,
    underBudgetCount,
    activeBudgetCount: activeBudgets.length,
  };
}

