import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  answerFallbackQuestion,
  buildFallbackInsights,
  type InsightCard,
  type InsightsSnapshot,
} from '@/lib/insights-engine';

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] as const;

interface InsightsRequestBody {
  snapshot?: Partial<InsightsSnapshot>;
  question?: string;
}

type GeminiAttemptResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; reason: string };

async function createRouteSupabaseClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Cookies may be read-only in some server contexts.
        }
      },
    },
  });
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

function stripJsonCodeFences(rawText: string): string {
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function describeHttpFailure(
  status: number,
  model: string,
  apiMessage?: string,
): string {
  if (status === 429) {
    return 'Gemini API rate limit or quota exceeded (HTTP 429).';
  }
  if (status === 401 || status === 403) {
    return `Gemini API authentication failed for ${model} (HTTP ${status}).`;
  }
  if (status === 404) {
    return `Gemini model "${model}" is unavailable (HTTP 404).`;
  }
  const cleanMsg = apiMessage
    ? apiMessage.replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]').slice(0, 120)
    : '';
  return cleanMsg
    ? `Gemini API error on ${model} (HTTP ${status}): ${cleanMsg}`
    : `Gemini API returned HTTP ${status} for ${model}.`;
}

async function callGeminiWithFallback<T>(
  prompt: string,
  extractValid: (parsed: unknown) => T | null,
): Promise<GeminiAttemptResult<T>> {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    '';

  if (!apiKey) {
    return {
      ok: false,
      reason: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  let lastReason = 'Gemini API request failed.';

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.4,
              maxOutputTokens: 700,
            },
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        let apiMessage: string | undefined;
        try {
          const errJson = (await response.json()) as {
            error?: { message?: string };
          };
          apiMessage = errJson.error?.message;
        } catch {
          // Ignore non-JSON error body
        }
        lastReason = describeHttpFailure(response.status, model, apiMessage);
        continue;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        lastReason = `Gemini model "${model}" returned an empty response.`;
        continue;
      }

      const parsed = JSON.parse(stripJsonCodeFences(rawText)) as unknown;
      const validated = extractValid(parsed);
      if (validated === null) {
        lastReason = `Gemini model "${model}" returned an unexpected JSON shape.`;
        continue;
      }

      return { ok: true, data: validated, model };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        lastReason = `Gemini request timed out on ${model}.`;
      } else if (error instanceof SyntaxError) {
        lastReason = `Gemini model "${model}" returned invalid JSON.`;
      } else {
        lastReason = `Unable to reach Gemini API for ${model}.`;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return { ok: false, reason: lastReason };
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

  if (question.length > 0) {
    const prompt = [
      'You are SpendWise AI, a plain-English personal finance coach for an Indian user using INR (₹).',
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
    'You are SpendWise AI, a calm, concise fintech coach for an Indian user using INR (₹).',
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
