import { NextResponse } from 'next/server';
import {
  GEMINI_MODELS,
  callGeminiWithFallback,
  createRouteSupabaseClient,
} from '@/lib/gemini-server';
import {
  normalizeGeminiQuickAdd,
  parseQuickAddFallback,
  type QuickAddCategoryInput,
  type QuickAddWalletInput,
} from '@/lib/quick-add-parser';

interface QuickAddRequestBody {
  text?: string;
  persona?: string;
  wallets?: Array<{ id?: string; name?: string; type?: string }>;
  categories?: Array<{ id?: string; name?: string; kind?: string }>;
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

  let body: QuickAddRequestBody;
  try {
    body = (await request.json()) as QuickAddRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText || rawText.length > 200) {
    return NextResponse.json(
      { error: 'Enter a short note with an amount, e.g. "100 petrol cash".' },
      { status: 400 },
    );
  }

  const wallets: QuickAddWalletInput[] = Array.isArray(body.wallets)
    ? body.wallets
        .filter((w) => typeof w?.id === 'string' && typeof w?.name === 'string')
        .slice(0, 20)
        .map((w) => ({
          id: String(w.id),
          name: String(w.name),
          type: String(w.type ?? 'other'),
        }))
    : [];

  const categories: QuickAddCategoryInput[] = Array.isArray(body.categories)
    ? body.categories
        .filter((c) => typeof c?.id === 'string' && typeof c?.name === 'string')
        .slice(0, 40)
        .map((c) => ({
          id: String(c.id),
          name: String(c.name),
          kind: c.kind === 'income' ? 'income' : 'expense',
        }))
    : [];

  const persona = body.persona === 'employee' ? 'employee' : 'student';
  const incomeCategories = categories
    .filter((c) => c.kind === 'income')
    .map((c) => c.name);
  const expenseCategories = categories
    .filter((c) => c.kind === 'expense')
    .map((c) => c.name);

  const personaContext =
    persona === 'employee'
      ? 'Active Mode: Employee (Salaried INR user). Expect entries like Monthly Salary, Bonus & Incentives, Reimbursements, Side Income, House Rent / PG, Bills & Utilities, EMI & Loans, Health & Insurance, and transfers like "salary to savings" (Salary Account -> Savings Account).'
      : 'Active Mode: Student (INR user). Expect entries like Allowance & Support, Stipend & Freelance, Hostel & Rent, Mess & Dining, Campus Commute, and transfers like "canara to cash".';

  const prompt = [
    'You parse natural-language personal finance entries in Indian Rupees (INR).',
    personaContext,
    'Carefully read the full English sentence and extract structured transaction data using ONLY the wallets and categories below.',
    'Transaction type rules:',
    '- Money coming TO the user is ALWAYS type = "income": e.g., "600 father gave me", "500 father gave me for food", "200 friend returned", "salary 85000", "2500 reimbursement credited".',
    '- Money going OUT from the user is type = "expense": e.g., "100 gave to sister", "80 coffee", "12000 house rent online", "4500 emi bank".',
    '- Money moved between the user\'s own wallets is type = "transfer": e.g., "500 canara to cash", "5000 salary to savings", "atm withdrawal 1000". Set wallet_id to the source wallet id, to_wallet_id to the destination wallet id, and category to null.',
    'Category matching rules:',
    `- If type === "income", ONLY pick category from IncomeCategories: ${JSON.stringify(incomeCategories)}. NEVER pick an expense category (such as food or dining) even if the note mentions "for food". If none fits, pick "Other".`,
    `- If type === "expense", ONLY pick category from ExpenseCategories: ${JSON.stringify(expenseCategories)}. If none fits clearly, pick "Other".`,
    'Wallet matching rules:',
    '- Each wallet in Wallets has {id, name, type}.',
    '- If the text says online, upi, gpay, google pay, phonepe, paytm, bhim, bank, account, credited, neft, imps, card, swipe, netbanking, or transfer, ALWAYS select a bank/digital wallet (type !== "cash"), NEVER a cash wallet.',
    '- If the text says cash, by hand, in hand, hand, notes, or coins, select a cash wallet.',
    '- If a specific wallet name (like salary, savings, canara, baroda, sbi, hdfc) appears in the text, pick that exact wallet.',
    '- Only pick a cash wallet by default if no digital keyword is present and no other wallet fits.',
    '- Choose payment_method from: "upi", "cash", "debit_card", "credit_card", "bank_transfer". For "online" / UPI / GPay / PhonePe / Paytm, use "upi" (never "cash").',
    '- Keep note clean and readable summarizing what happened (e.g., "Father gave me for food", "Petrol", "Gave to sister").',
    'Return strictly valid JSON: {"type": "expense"|"income"|"transfer", "amount": number, "category": string|null, "wallet_id": string|null, "to_wallet_id": string|null, "payment_method": string, "note": string}.',
    `Wallets: ${JSON.stringify(wallets)}`,
    `Input: ${JSON.stringify(rawText)}`,
  ].join('\n');

  const geminiAttempt = await callGeminiWithFallback(
    prompt,
    (parsed) => {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      return normalizeGeminiQuickAdd(
        parsed as Record<string, unknown>,
        rawText,
        wallets,
        categories,
      );
    },
    {
      models: GEMINI_MODELS,
      timeoutMs: 10000,
      temperature: 0.1,
      maxOutputTokens: 1000,
      thinkingLevel: 'minimal',
    },
  );

  if (geminiAttempt.ok) {
    return NextResponse.json({
      parsed: geminiAttempt.data,
      source: 'gemini',
      model: geminiAttempt.model,
    });
  }

  console.error('[api/quick-add] Falling back to local parser:', geminiAttempt.reason);

  const fallbackResult = parseQuickAddFallback(rawText, wallets, categories);
  if (!fallbackResult) {
    return NextResponse.json(
      {
        error:
          'Could not find an amount. Try something like "100 petrol cash" or "500 canara to cash".',
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    parsed: fallbackResult,
    source: 'fallback',
    reason: geminiAttempt.reason,
    fallbackReason: geminiAttempt.reason,
  });
}

