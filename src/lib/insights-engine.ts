import { formatCurrency } from '@/lib/format';

export type InsightTone = 'positive' | 'warning' | 'tip';

export interface InsightCard {
  title: string;
  message: string;
  tone: InsightTone;
  metric?: string;
  badge?: string;
}

export interface InsightsWalletSummary {
  name: string;
  type: string;
  balance: number;
}

export interface InsightsCategorySummary {
  name: string;
  spent: number;
  percentage: number;
}

export interface InsightsLimitSummary {
  categoryName: string;
  spent: number;
  limit: number;
  percentage: number;
}

export interface InsightsGoalSummary {
  name: string;
  saved: number;
  target: number;
  percentage: number;
}

export interface InsightsSnapshot {
  persona: string;
  currency: string;
  totalBalance: number;
  wallets: InsightsWalletSummary[];
  monthlyIncome: number;
  monthlyExpenses: number;
  currentDayOfMonth: number;
  daysInMonth: number;
  daysRemainingInMonth: number;
  avgDailySpend: number;
  safeDailySpend: number;
  categoryBreakdown: InsightsCategorySummary[];
  spendingLimits: InsightsLimitSummary[];
  goals: InsightsGoalSummary[];
}

function fmt(amount: number, currency: string): string {
  return formatCurrency(Math.round(amount * 100) / 100, currency || 'INR');
}

export function buildFallbackInsights(snapshot: InsightsSnapshot): InsightCard[] {
  const currency = snapshot.currency || 'INR';
  const isEmployee = snapshot.persona === 'employee';
  const paceTitle = isEmployee ? 'Salary Runway' : 'Monthly Cash Pace';
  const cards: InsightCard[] = [];

  if (snapshot.avgDailySpend <= 0) {
    cards.push({
      title: paceTitle,
      badge: 'On Track',
      metric: `${fmt(snapshot.safeDailySpend, currency)}/day`,
      message: isEmployee
        ? `No expenses logged yet; your ${fmt(
            snapshot.totalBalance,
            currency,
          )} covers ${snapshot.daysRemainingInMonth} remaining days plus bills.`
        : `No spending logged yet; your ${fmt(
            snapshot.totalBalance,
            currency,
          )} covers ${snapshot.daysRemainingInMonth} remaining days.`,
      tone: 'positive',
    });
  } else {
    const daysAtPace =
      snapshot.totalBalance <= 0
        ? 0
        : Math.floor(snapshot.totalBalance / snapshot.avgDailySpend);

    if (daysAtPace < snapshot.daysRemainingInMonth) {
      cards.push({
        title: paceTitle,
        badge: 'Tight Pace',
        metric: `${daysAtPace} ${daysAtPace === 1 ? 'day' : 'days'} left`,
        message: `At ${fmt(snapshot.avgDailySpend, currency)}/day, aim for ≤ ${fmt(
          snapshot.safeDailySpend,
          currency,
        )}/day to last all ${snapshot.daysRemainingInMonth} days.`,
        tone: 'warning',
      });
    } else {
      cards.push({
        title: paceTitle,
        badge: 'On Track',
        metric: `${fmt(snapshot.safeDailySpend, currency)}/day`,
        message: `Your ${fmt(
          snapshot.totalBalance,
          currency,
        )} balance lasts ~${daysAtPace} days at your current spending pace.`,
        tone: 'positive',
      });
    }
  }

  const sortedLimits = [...snapshot.spendingLimits]
    .filter((item) => item.limit > 0)
    .sort((a, b) => b.percentage - a.percentage);
  const topLimit = sortedLimits[0];

  if (topLimit && topLimit.percentage >= 100) {
    cards.push({
      title: topLimit.categoryName,
      badge: 'Over Limit',
      metric: `${topLimit.percentage}% used`,
      message: `Spent ${fmt(topLimit.spent, currency)} of your ${fmt(
        topLimit.limit,
        currency,
      )} monthly cap.`,
      tone: 'warning',
    });
  } else if (topLimit && topLimit.percentage >= 80) {
    const remaining = Math.max(0, topLimit.limit - topLimit.spent);
    cards.push({
      title: topLimit.categoryName,
      badge: 'Watch Spend',
      metric: `${fmt(remaining, currency)} left`,
      message: `${topLimit.percentage}% used (${fmt(
        topLimit.spent,
        currency,
      )} / ${fmt(topLimit.limit, currency)}) this month.`,
      tone: 'warning',
    });
  } else if (snapshot.categoryBreakdown.length > 0) {
    const topCategory = snapshot.categoryBreakdown[0];
    cards.push({
      title: `Top Spend: ${topCategory.name}`,
      badge: `${topCategory.percentage}% share`,
      metric: fmt(topCategory.spent, currency),
      message: `Trimming 10% frees ${fmt(
        Math.round(topCategory.spent * 0.1),
        currency,
      )} for savings this month.`,
      tone: 'tip',
    });
  } else {
    const totalLimit = snapshot.spendingLimits.reduce(
      (sum, item) => sum + item.limit,
      0,
    );
    cards.push({
      title: 'Spending Limits',
      badge: 'Ready',
      metric: fmt(totalLimit, currency),
      message: `Configured across ${snapshot.spendingLimits.length} categories; log expenses to track pace.`,
      tone: 'tip',
    });
  }

  if (snapshot.goals.length === 0) {
    cards.push({
      title: isEmployee ? 'Emergency Fund' : 'Savings Goals',
      badge: 'Get Started',
      metric: `${fmt(0, currency)} saved`,
      message: isEmployee
        ? 'Start an Emergency Fund goal under Budgets → Savings Goals separate from monthly salary bills.'
        : 'Create a goal under Budgets → Savings Goals to separate savings from spendable cash.',
      tone: 'tip',
    });
  } else {
    const activeGoal = snapshot.goals.find((goal) => goal.saved < goal.target);
    if (!activeGoal) {
      const firstGoal = snapshot.goals[0];
      cards.push({
        title: firstGoal.name,
        badge: 'Goal Reached',
        metric: fmt(firstGoal.saved, currency),
        message: `Reached 100% of your ${fmt(
          firstGoal.target,
          currency,
        )} savings target.`,
        tone: 'positive',
      });
    } else {
      const remaining = Math.max(0, activeGoal.target - activeGoal.saved);
      cards.push({
        title: activeGoal.name,
        badge: `${activeGoal.percentage}% saved`,
        metric: `${fmt(remaining, currency)} left`,
        message: `${fmt(activeGoal.saved, currency)} saved of ${fmt(
          activeGoal.target,
          currency,
        )} target so far.`,
        tone: 'tip',
      });
    }
  }

  return cards.slice(0, 3);
}

function extractRupeeAmount(question: string): number | null {
  const match =
    /(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i.exec(question);
  if (!match) {
    return null;
  }
  const numeric = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

function containsAny(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword));
}

export function answerFallbackQuestion(
  snapshot: InsightsSnapshot,
  question: string,
): string {
  const currency = snapshot.currency || 'INR';
  const normalized = question.trim().toLowerCase();
  const parsedAmount = extractRupeeAmount(question);

  const sortedWallets = [...snapshot.wallets].sort(
    (a, b) => b.balance - a.balance,
  );
  const bestWallet = sortedWallets[0];
  const topCategory = snapshot.categoryBreakdown[0];
  const activeGoal =
    snapshot.goals.find((goal) => goal.saved < goal.target) ?? snapshot.goals[0];

  // Check if user named a specific wallet, goal, or spending limit/category
  const mentionedWallet = snapshot.wallets.find((w) =>
    normalized.includes(w.name.toLowerCase()),
  );
  const mentionedGoal = snapshot.goals.find((g) =>
    normalized.includes(g.name.toLowerCase()),
  );
  const mentionedLimit = snapshot.spendingLimits.find((l) =>
    normalized.includes(l.categoryName.toLowerCase()),
  );
  const mentionedCategory = snapshot.categoryBreakdown.find((c) =>
    normalized.includes(c.name.toLowerCase()),
  );

  // 1. Affordability / spending decisions (with or without explicit ₹ amount)
  if (
    parsedAmount !== null ||
    containsAny(normalized, [
      'afford',
      'spend',
      'buy',
      'cost',
      'pay',
      'tonight',
      'today',
      'tomorrow',
      'weekend',
      'friends',
      'dinner',
      'lunch',
      'snack',
      'coffee',
      'movie',
      'outing',
      'should i',
      'can i',
    ])
  ) {
    const targetWallet = mentionedWallet ?? bestWallet;
    const hasExplicitAmount = parsedAmount !== null;
    const amountToCheck =
      parsedAmount ?? Math.max(0, Math.round(snapshot.safeDailySpend));

    if (!hasExplicitAmount) {
      const limitNote = mentionedLimit
        ? ` Your ${mentionedLimit.categoryName} limit has ${fmt(
            Math.max(0, mentionedLimit.limit - mentionedLimit.spent),
            currency,
          )} left.`
        : '';
      const goalNote = activeGoal
        ? ` Keeping within your daily budget protects your "${activeGoal.name}" goal (${fmt(
            activeGoal.saved,
            currency,
          )} / ${fmt(activeGoal.target, currency)}).`
        : '';

      if (snapshot.totalBalance <= 0) {
        return `Your total available balance is ${fmt(
          snapshot.totalBalance,
          currency,
        )}, so hold off on extra spending until you add money to a wallet.${goalNote}`;
      }

      return `You have ${fmt(
        snapshot.totalBalance,
        currency,
      )} total (${
        targetWallet
          ? `${targetWallet.name}: ${fmt(targetWallet.balance, currency)}`
          : 'across your wallets'
      }), giving you a daily budget of ${fmt(
        snapshot.safeDailySpend,
        currency,
      )}/day for the next ${
        snapshot.daysRemainingInMonth
      } days.${limitNote}${goalNote}`;
    }

    if (snapshot.totalBalance < amountToCheck) {
      return `Hold off: ${fmt(
        amountToCheck,
        currency,
      )} is more than your total available balance of ${fmt(
        snapshot.totalBalance,
        currency,
      )}${
        targetWallet
          ? ` (${targetWallet.name} has ${fmt(targetWallet.balance, currency)})`
          : ''
      }. Wait until you log new income or top up a wallet.`;
    }

    const remainingTotal = snapshot.totalBalance - amountToCheck;
    const daysAfterToday = Math.max(1, snapshot.daysRemainingInMonth - 1);
    const updatedSafeDaily = Math.max(0, remainingTotal) / daysAfterToday;
    const fitsDailyBudget = amountToCheck <= snapshot.safeDailySpend;

    const categoryContext = mentionedLimit
      ? ` ${mentionedLimit.categoryName} currently sits at ${fmt(
          mentionedLimit.spent,
          currency,
        )} of ${fmt(mentionedLimit.limit, currency)} (${
          mentionedLimit.percentage
        }%).`
      : topCategory
        ? ` Your top category so far is ${topCategory.name} at ${fmt(
            topCategory.spent,
            currency,
          )} (${topCategory.percentage}%).`
        : '';

    const goalContext = activeGoal
      ? ` Active goal "${activeGoal.name}" is at ${fmt(
          activeGoal.saved,
          currency,
        )} / ${fmt(activeGoal.target, currency)}.`
      : '';

    return `${
      fitsDailyBudget
        ? `Yes, ${fmt(amountToCheck, currency)} fits comfortably inside your ${fmt(
            snapshot.safeDailySpend,
            currency,
          )}/day budget to last the month.`
        : `You can cover ${fmt(
            amountToCheck,
            currency,
          )}, though it uses more than your ${fmt(
            snapshot.safeDailySpend,
            currency,
          )}/day budget for today.`
    } Using ${
      targetWallet
        ? `${targetWallet.name} (${fmt(targetWallet.balance, currency)})`
        : 'your wallets'
    } leaves ${fmt(
      remainingTotal,
      currency,
    )} total (~${fmt(
      updatedSafeDaily,
      currency,
    )}/day for the rest of the month).${categoryContext}${goalContext}`;
  }

  // 2. Specific goal or goal acceleration questions
  if (
    mentionedGoal ||
    containsAny(normalized, ['goal', 'faster', 'save', 'saving', 'target', 'reach', 'finish'])
  ) {
    const goal = mentionedGoal ?? activeGoal;
    if (!goal) {
      return `You don't have any savings goals yet. With ${fmt(
        snapshot.totalBalance,
        currency,
      )} available and a daily budget of ${fmt(
        snapshot.safeDailySpend,
        currency,
      )}/day, setting up a first goal under Budgets → Savings Goals is a great step.`;
    }

    const remaining = Math.max(0, goal.target - goal.saved);
    if (remaining === 0) {
      return `Your "${goal.name}" goal has already reached ${fmt(
        goal.saved,
        currency,
      )} of ${fmt(goal.target, currency)}! You can open a new goal for your next target.`;
    }

    const extraMonthly = topCategory
      ? Math.max(200, Math.round((topCategory.spent * 0.15) / 50) * 50)
      : Math.max(500, Math.round(remaining / 6 / 100) * 100);
    const monthsNeeded = Math.ceil(remaining / extraMonthly);

    return `For "${goal.name}", you have saved ${fmt(
      goal.saved,
      currency,
    )} of ${fmt(goal.target, currency)} (${fmt(
      remaining,
      currency,
    )} left). ${
      topCategory
        ? `Cutting 15% from ${topCategory.name} (${fmt(
            topCategory.spent,
            currency,
          )} spent this month) frees ~${fmt(
            extraMonthly,
            currency,
          )}/month to finish in ~${monthsNeeded} ${
            monthsNeeded === 1 ? 'month' : 'months'
          }.`
        : `Saving ${fmt(
            extraMonthly,
            currency,
          )}/month from your ${fmt(
            snapshot.totalBalance,
            currency,
          )} balance will finish it in ~${monthsNeeded} ${
            monthsNeeded === 1 ? 'month' : 'months'
          }.`
    }`;
  }

  // 3. Specific category/limit or general spending breakdown questions
  if (
    mentionedCategory ||
    mentionedLimit ||
    containsAny(normalized, [
      'where',
      'most',
      'category',
      'categories',
      'limit',
      'limits',
      'budget',
      'overspend',
      'spent',
      'spending',
      'expenses',
    ])
  ) {
    if (mentionedLimit || mentionedCategory) {
      const catName =
        mentionedLimit?.categoryName ?? mentionedCategory?.name ?? 'That category';
      const spent = mentionedLimit?.spent ?? mentionedCategory?.spent ?? 0;
      const limitStr =
        mentionedLimit && mentionedLimit.limit > 0
          ? ` against a ${fmt(mentionedLimit.limit, currency)} limit (${mentionedLimit.percentage}%)`
          : '';
      return `You have spent ${fmt(
        spent,
        currency,
      )} on ${catName} this month${limitStr}. Overall spending is ${fmt(
        snapshot.monthlyExpenses,
        currency,
      )} with a daily budget of ${fmt(
        snapshot.safeDailySpend,
        currency,
      )}/day left for the month.`;
    }

    if (snapshot.categoryBreakdown.length === 0) {
      return `No expenses have been recorded yet this month, so your full ${fmt(
        snapshot.totalBalance,
        currency,
      )} balance across ${snapshot.wallets.length} wallet(s) is untouched (${fmt(
        snapshot.safeDailySpend,
        currency,
      )}/day budget to last the month).`;
    }

    const topList = snapshot.categoryBreakdown
      .slice(0, 3)
      .map(
        (cat) =>
          `${cat.name}: ${fmt(cat.spent, currency)} (${cat.percentage}%)`,
      )
      .join(', ');
    const alertLimits = snapshot.spendingLimits.filter(
      (limit) => limit.limit > 0 && limit.percentage >= 80,
    );

    return `Your top monthly expenses are ${topList} (total spent: ${fmt(
      snapshot.monthlyExpenses,
      currency,
    )}). ${
      alertLimits.length > 0
        ? `Watch limits at 80%+: ${alertLimits
            .map((l) => `${l.categoryName} (${l.percentage}%)`)
            .join(', ')}.`
        : 'None of your spending limits are at or above 80% yet.'
    }`;
  }

  // 4. Specific wallet or "how long will money last" / balance / general fallback
  if (mentionedWallet) {
    return `${mentionedWallet.name} currently holds ${fmt(
      mentionedWallet.balance,
      currency,
    )} out of your ${fmt(
      snapshot.totalBalance,
      currency,
    )} total available balance. Your daily budget to last the remaining ${
      snapshot.daysRemainingInMonth
    } days is ${fmt(snapshot.safeDailySpend, currency)}/day.`;
  }

  const walletSummary = sortedWallets
    .slice(0, 3)
    .map((w) => `${w.name} (${fmt(w.balance, currency)})`)
    .join(', ');
  const daysAtPace =
    snapshot.avgDailySpend > 0
      ? Math.max(0, Math.floor(snapshot.totalBalance / snapshot.avgDailySpend))
      : snapshot.daysRemainingInMonth;

  const topCatText = topCategory
    ? ` Top spend is ${topCategory.name} at ${fmt(
        topCategory.spent,
        currency,
      )} (${topCategory.percentage}%).`
    : ' No expenses recorded yet this month.';
  const goalText = activeGoal
    ? ` Active goal "${activeGoal.name}" is at ${fmt(
        activeGoal.saved,
        currency,
      )} / ${fmt(activeGoal.target, currency)}.`
    : '';

  return `You have ${fmt(
    snapshot.totalBalance,
    currency,
  )} available across ${
    walletSummary || 'your wallets'
  }, with ${
    snapshot.avgDailySpend > 0
      ? `~${daysAtPace} days left at ${fmt(snapshot.avgDailySpend, currency)}/day and `
      : ''
  }a daily budget of ${fmt(
    snapshot.safeDailySpend,
    currency,
  )}/day for the remaining ${
    snapshot.daysRemainingInMonth
  } days.${topCatText}${goalText}`;
}
