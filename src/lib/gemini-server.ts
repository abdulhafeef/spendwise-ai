import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export const GEMINI_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
] as const;

export type GeminiAttemptResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; reason: string };

export async function createRouteSupabaseClient() {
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

export async function callGeminiWithFallback<T>(
  prompt: string,
  extractValid: (parsed: unknown) => T | null,
  options?: {
    temperature?: number;
    maxOutputTokens?: number;
    models?: readonly string[];
    timeoutMs?: number;
    thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  },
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

  const modelsToTry =
    options?.models && options.models.length > 0
      ? options.models
      : GEMINI_MODELS;
  const timeoutMs = options?.timeoutMs ?? 10000;
  let lastReason = 'Gemini API request failed.';

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const generationConfig: Record<string, unknown> = {
      responseMimeType: 'application/json',
      temperature: options?.temperature ?? 0.4,
      maxOutputTokens: options?.maxOutputTokens ?? 1024,
    };

    if (options?.thinkingLevel) {
      generationConfig.thinkingConfig = {
        thinkingLevel: options.thinkingLevel,
      };
    }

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
            generationConfig,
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
        console.error('[Gemini API error]', {
          model,
          status: response.status,
          reason: lastReason,
        });
        continue;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string; thought?: boolean }>;
          };
        }>;
      };

      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const nonThoughtText = parts
        .filter((part) => !part.thought && typeof part.text === 'string')
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      const rawText =
        nonThoughtText ||
        parts
          .map((part) => (typeof part.text === 'string' ? part.text : ''))
          .join('')
          .trim();

      if (!rawText) {
        lastReason = `Gemini model "${model}" returned an empty response.`;
        console.error('[Gemini API empty response]', { model, reason: lastReason });
        continue;
      }

      const parsed = JSON.parse(stripJsonCodeFences(rawText)) as unknown;
      const validated = extractValid(parsed);
      if (validated === null) {
        lastReason = `Gemini model "${model}" returned an unexpected JSON shape.`;
        console.error('[Gemini API invalid shape]', { model, reason: lastReason });
        continue;
      }

      return { ok: true, data: validated, model };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        lastReason = `Gemini request timed out after ${timeoutMs}ms on ${model}.`;
      } else if (error instanceof SyntaxError) {
        lastReason = `Gemini model "${model}" returned invalid JSON.`;
      } else {
        lastReason = `Unable to reach Gemini API for ${model}.`;
      }
      console.error('[Gemini API request failed]', { model, reason: lastReason });
    } finally {
      clearTimeout(timeout);
    }
  }

  return { ok: false, reason: lastReason };
}

