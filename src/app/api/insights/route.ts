import { NextResponse } from 'next/server';
import {
  callGeminiWithFallback,
  createRouteSupabaseClient,
} from '@/lib/gemini-server';
import {
  answerFallbackQuestion,
  buildFallbackInsights,
  type InsightCard,
  type InsightsSnapshot,
} from '@/lib/insights-engine';

interface InsightsRequestBody {
  snapshot?: Partial<InsightsSnapshot>;
  question?: string;
}

function normalizeSnapshot(raw?: Partial<InsightsSnapshot>): InsightsSnapshot {
  const safeNum = (value: unknown, fallback = 0): number => {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
  };

  return {
    persona: typeof raw?.persona === 'string' ? raw.persona : 'student',
    currency:
      typeof raw?.currency === 'string' && raw.currency ? raw.currency : 'INR',
    totalBalance: safeNum(raw?.totalBalance),
    wallets: Array.isArray(raw?.wallets)
      ? raw.wallets.slice(0, 12).map((w) => ({
          name: String(w?.name ?? 'Wallet'),
          type: String(w?.type ?? 'other'),
          balance: safeNum(w?.balance),
        }))
      : [],
    monthlyIncome: Math.max(0, safeNum(raw?.monthlyIncome)),
    monthlyExpenses: Math.max(0, safeNum(raw?.monthlyExpenses)),
    currentDayOfMonth: Math.max(
      1,
      Math.round(safeNum(raw?.currentDayOfMonth, 1)),
    ),
    daysInMonth: Math.max(28, Math.round(safeNum(raw?.daysInMonth, 30))),
    daysRemainingInMonth: Math.max(
      1,
      Math.round(safeNum(raw?.daysRemainingInMonth, 1)),
    ),
    avgDailySpend: Math.max(0, safeNum(raw?.avgDailySpend)),
    safeDailySpend: Math.max(0, safeNum(raw?.safeDailySpend)),
    categoryBreakdown: Array.isArray(raw?.categoryBreakdown)
      ? raw.categoryBreakdown.slice(0, 15).map((c) => ({
          name: String(c?.name ?? 'Other'),
          spent: Math.max(0, safeNum(c?.spent)),
          percentage: Math.max(0, Math.round(safeNum(c?.percentage))),
        }))
      : [],
    spendingLimits: Array.isArray(raw?.spendingLimits)
      ? raw.spendingLimits.slice(0, 15).map((l) => ({
          categoryName: String(l?.categoryName ?? 'Other'),
          spent: Math.max(0, safeNum(l?.spent)),
          limit: Math.max(0, safeNum(l?.limit)),
          percentage: Math.max(0, Math.round(safeNum(l?.percentage))),
        }))
      : [],
    goals: Array.isArray(raw?.goals)
      ? raw.goals.slice(0, 12).map((g) => ({
          name: String(g?.name ?? 'Goal'),
          saved: Math.max(0, safeNum(g?.saved)),
          target: Math.max(0, safeNum(g?.target)),
          percentage: Math.max(0, Math.round(safeNum(g?.percentage))),
        }))
      : [],
  };
}

function isValidInsightCard(value: unknown): value is InsightCard {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  const tone = candidate.tone;
  return (
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.message === 'string' &&
    candidate.message.trim().length > 0 &&
    (tone === 'positive' || tone === 'warning' || tone === 'tip')
  );
}

function normalizeInsightCard(card: InsightCard): InsightCard {
  return {
    title: card.title.trim(),
    message: card.message.trim(),
    tone: card.tone,
    ...(typeof card.metric === 'string' && card.metric.trim()
      ? { metric: card.metric.trim() }
      : {}),
    ...(typeof card.badge === 'string' && card.badge.trim()
      ? { badge: card.badge.trim() }
      : {}),
  };
}

export async function POST(request: Request) {
  const supabase = await createRouteSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase environment variables are not configured.' },
      { status: 500 },
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: InsightsRequestBody;
  try {
    body = (await request.json()) as InsightsRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const snapshot = normalizeSnapshot(body.snapshot);
  const question =
    typeof body.question === 'string' ? body.question.trim() : '';

  const isEmployee = snapshot.persona === 'employee';
  const personaCoachingFocus = isEmployee
    ? 'User mode is Employee (salaried professional): prioritize fixed bills, rent, EMIs, emergency fund runway, reimbursements, and pacing salary cleanly to month-end.'
    : 'User mode is Student: prioritize allowance/stipend pacing, hostel/mess/commute limits, and modest student savings goals.';

  if (question.length > 0) {
    const prompt = [
      `You are SpendWise AI, a plain-English personal finance coach for an Indian ${isEmployee ? 'salaried employee' : 'student'} using INR (₹).`,
      personaCoachingFocus,
      'Answer the user question strictly using the numbers in the JSON financial snapshot below.',
      'Be concise (2 to 4 sentences), helpful, and cite exact INR (₹) amounts from the snapshot.',
      'Return strictly valid JSON: {"answer": string}.',
      `Snapshot: ${JSON.stringify(snapshot)}`,
      `Question: ${JSON.stringify(question)}`,
    ].join('\n');

    const geminiAttempt = await callGeminiWithFallback(prompt, (parsed) => {
      if (!parsed || typeof parsed !== 'object') {
        return null;
      }
      const rawAnswer = (parsed as Record<string, unknown>).answer;
      if (typeof rawAnswer === 'string' && rawAnswer.trim().length > 0) {
        return rawAnswer.trim();
      }
      return null;
    });

    if (geminiAttempt.ok) {
      return NextResponse.json({
        answer: geminiAttempt.data,
        source: 'gemini',
        model: geminiAttempt.model,
      });
    }

    return NextResponse.json({
      answer: answerFallbackQuestion(snapshot, question),
      source: 'fallback',
      reason: geminiAttempt.reason,
    });
  }

  const prompt = [
    `You are SpendWise AI, a calm, concise fintech coach for an Indian ${isEmployee ? 'salaried employee' : 'student'} using INR (₹).`,
    personaCoachingFocus,
    'Return at most 3 non-repetitive coaching cards grounded strictly in the JSON snapshot below.',
    'Rules: short title (2-4 words), short badge (e.g. "On Track", "Tight Pace", "Watch Spend", "Goal Tip"), 1 key metric (e.g. "₹250/day", "14 days", "67%"), and 1 plain-English sentence under 18 words for message.',
    'Return strictly valid JSON: {"cards": [{"title": string, "badge": string, "metric": string, "message": string, "tone": "positive" | "warning" | "tip"}]}.',
    `Snapshot: ${JSON.stringify(snapshot)}`,
  ].join('\n');

  const geminiAttempt = await callGeminiWithFallback(prompt, (parsed) => {
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const rawCards = (parsed as Record<string, unknown>).cards;
    if (!Array.isArray(rawCards)) {
      return null;
    }
    const validCards = rawCards
      .filter(isValidInsightCard)
      .slice(0, 3)
      .map(normalizeInsightCard);
    return validCards.length >= 2 ? validCards : null;
  });

  if (geminiAttempt.ok) {
    return NextResponse.json({
      cards: geminiAttempt.data,
      source: 'gemini',
      model: geminiAttempt.model,
    });
  }

  return NextResponse.json({
    cards: buildFallbackInsights(snapshot),
    source: 'fallback',
    reason: geminiAttempt.reason,
  });
}
