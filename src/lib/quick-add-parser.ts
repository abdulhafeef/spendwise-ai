import {
  PAYMENT_METHODS,
  type CategoryKind,
  type PaymentMethod,
  type QuickAddParsedTransaction,
  type TransactionType,
} from '@/types/finance';

export interface QuickAddWalletInput {
  id: string;
  name: string;
  type: string;
}

export interface QuickAddCategoryInput {
  id: string;
  name: string;
  kind: CategoryKind;
}

const INCOME_KEYWORDS = [
  'salary',
  'stipend',
  'allowance',
  'scholarship',
  'freelance',
  'bonus',
  'refund',
  'reimburse',
  'reimbursement',
  'cashback',
  'received',
  'credited',
  'income',
  'grant',
  'pocket money',
  'payout',
  'gave me',
  'sent me',
  'paid me',
  'returned',
  'from dad',
  'from mom',
  'from father',
  'from mother',
];

const CATEGORY_SYNONYMS: Array<{ patterns: string[]; categoryHints: string[] }> =
  [
    {
      patterns: [
        'petrol',
        'diesel',
        'fuel',
        'metro',
        'bus',
        'auto',
        'rickshaw',
        'cab',
        'uber',
        'ola',
        'rapido',
        'train',
        'commute',
        'travel',
        'ticket',
      ],
      categoryHints: ['commute', 'fuel', 'transport'],
    },
    {
      patterns: [
        'food',
        'lunch',
        'dinner',
        'breakfast',
        'mess',
        'canteen',
        'cafe',
        'coffee',
        'tea',
        'chai',
        'snack',
        'snacks',
        'pizza',
        'burger',
        'biryani',
        'zomato',
        'swiggy',
        'grocery',
        'groceries',
        'vegetables',
        'milk',
        'dining',
      ],
      categoryHints: ['dining', 'mess', 'groceries', 'food'],
    },
    {
      patterns: ['rent', 'hostel', 'pg', 'room', 'maintenance', 'flat'],
      categoryHints: ['hostel', 'rent', 'housing'],
    },
    {
      patterns: [
        'wifi',
        'internet',
        'broadband',
        'jio',
        'airtel',
        'vi',
        'recharge',
        'electricity',
        'power',
        'water bill',
        'gas bill',
        'bill',
        'bills',
        'netflix',
        'spotify',
        'subscription',
        'mobile',
      ],
      categoryHints: ['bills', 'utilities', 'internet', 'mobile', 'subscriptions'],
    },
    {
      patterns: [
        'book',
        'books',
        'notebook',
        'pen',
        'stationery',
        'print',
        'xerox',
        'tuition',
        'course',
        'exam',
        'academic',
      ],
      categoryHints: ['books', 'academics'],
    },
    {
      patterns: [
        'emi',
        'loan',
        'loans',
        'installment',
        'mortgage',
        'home loan',
        'car loan',
        'bike loan',
      ],
      categoryHints: ['emi', 'loans'],
    },
    {
      patterns: [
        'doctor',
        'medicine',
        'pharmacy',
        'hospital',
        'clinic',
        'gym',
        'fitness',
        'health',
        'insurance',
        'lic',
        'mediclaim',
        'premium',
        'policy',
      ],
      categoryHints: ['health', 'insurance', 'healthcare', 'fitness'],
    },
    {
      patterns: [
        'movie',
        'cinema',
        'game',
        'shopping',
        'clothes',
        'shirt',
        'shoes',
        'amazon',
        'flipkart',
        'gift',
        'outing',
        'party',
      ],
      categoryHints: ['shopping', 'personal', 'leisure', 'social'],
    },
    {
      patterns: ['salary', 'paycheck', 'ctc'],
      categoryHints: ['salary'],
    },
    {
      patterns: [
        'stipend',
        'freelance',
        'project',
        'payout',
        'client',
        'side income',
        'consulting',
        'dividend',
        'interest',
      ],
      categoryHints: ['side income', 'stipend', 'freelance'],
    },
    {
      patterns: ['allowance', 'parents', 'mom', 'dad', 'home', 'pocket'],
      categoryHints: ['allowance', 'support'],
    },
    {
      patterns: ['scholarship', 'grant'],
      categoryHints: ['scholarship', 'grants'],
    },
    {
      patterns: ['reimbursement', 'reimbursements', 'reimburse'],
      categoryHints: ['reimbursements'],
    },
    {
      patterns: ['bonus', 'incentive', 'incentives', 'appraisal', 'refund', 'cashback'],
      categoryHints: ['bonus', 'incentives', 'reimbursements'],
    },
  ];

function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
}

export function extractAmountFromText(text: string): number | null {
  const cleaned = text.replace(/,/g, '');
  const match = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i.exec(cleaned);
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return roundAmount(value);
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .filter((token) => token.length >= 2);
}

const WALLET_GENERIC_TOKENS = new Set([
  'in',
  'on',
  'at',
  'to',
  'by',
  'of',
  'for',
  'from',
  'the',
  'my',
  'me',
  'rs',
  'inr',
  'is',
  'it',
  'as',
  'an',
  'or',
  'wallet',
  'bank',
  'account',
  'cash',
  'hand',
  'upi',
  'notes',
  'coins',
  'money',
  'credit',
  'debit',
  'credited',
  'primary',
  'main',
]);

const DIGITAL_KEYWORD_REGEX =
  /\b(online|upi|gpay|google\s*pay|phonepe|paytm|bhim|bank|account|credited|neft|imps|rtgs|card|debit\s*card|credit\s*card|swipe|netbanking|net\s*banking|transfer(?:red)?)\b/i;

const CASH_KEYWORD_REGEX =
  /\b(cash|by\s+hand|in\s+hand|hand|notes|coins)\b/i;

export function isCashWallet(
  wallet: Pick<QuickAddWalletInput, 'name' | 'type'>,
): boolean {
  return (
    wallet.type.toLowerCase() === 'cash' ||
    wallet.name.toLowerCase().includes('cash')
  );
}

export function hasDigitalPaymentKeyword(text: string): boolean {
  return DIGITAL_KEYWORD_REGEX.test(text);
}

export function hasCashPaymentKeyword(text: string): boolean {
  return CASH_KEYWORD_REGEX.test(text);
}

export function getPrimaryDigitalWallet(
  wallets: QuickAddWalletInput[],
  excludeWalletId?: string | null,
): QuickAddWalletInput | null {
  const candidates = excludeWalletId
    ? wallets.filter((w) => w.id !== excludeWalletId)
    : wallets;
  return candidates.find((w) => !isCashWallet(w)) ?? null;
}

export function getPrimaryCashWallet(
  wallets: QuickAddWalletInput[],
  excludeWalletId?: string | null,
): QuickAddWalletInput | null {
  const candidates = excludeWalletId
    ? wallets.filter((w) => w.id !== excludeWalletId)
    : wallets;
  return candidates.find((w) => isCashWallet(w)) ?? null;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scoreSpecificWalletMatch(
  wallet: QuickAddWalletInput,
  fragment: string,
): number {
  const cleanFragment = fragment.trim().toLowerCase();
  if (!cleanFragment) {
    return 0;
  }

  const walletLower = wallet.name.trim().toLowerCase();
  if (
    walletLower.length >= 2 &&
    !WALLET_GENERIC_TOKENS.has(walletLower) &&
    new RegExp(`\\b${escapeRegex(walletLower)}\\b`, 'i').test(cleanFragment)
  ) {
    return 100 + walletLower.length;
  }

  const fragTokens = tokenize(cleanFragment);
  const specificWalletTokens = tokenize(walletLower).filter(
    (wt) => !WALLET_GENERIC_TOKENS.has(wt),
  );
  let score = 0;

  for (const token of fragTokens) {
    if (WALLET_GENERIC_TOKENS.has(token)) {
      continue;
    }
    if (specificWalletTokens.some((wt) => wt === token)) {
      score += 50;
    } else if (
      token.length >= 3 &&
      specificWalletTokens.some(
        (wt) => wt.length >= 3 && (wt.startsWith(token) || token.startsWith(wt)),
      )
    ) {
      score += 30;
    }
  }

  return score;
}

function findSpecificWalletMatch(
  wallets: QuickAddWalletInput[],
  query: string,
  excludeWalletId?: string | null,
): QuickAddWalletInput | null {
  const candidates = excludeWalletId
    ? wallets.filter((w) => w.id !== excludeWalletId)
    : wallets;

  let bestWallet: QuickAddWalletInput | null = null;
  let bestScore = 0;

  for (const wallet of candidates) {
    const score = scoreSpecificWalletMatch(wallet, query);
    if (score > bestScore) {
      bestScore = score;
      bestWallet = wallet;
    }
  }

  return bestScore > 0 ? bestWallet : null;
}

export function findBestWallet(
  wallets: QuickAddWalletInput[],
  query: string,
  excludeWalletId?: string | null,
): QuickAddWalletInput | null {
  const candidates = excludeWalletId
    ? wallets.filter((w) => w.id !== excludeWalletId)
    : wallets;

  if (candidates.length === 0) {
    return null;
  }

  // 1. Specific wallet name match (e.g. "canara", "baroda", "sbi", "hdfc", "cash in hand")
  const specificMatch = findSpecificWalletMatch(candidates, query);
  if (specificMatch) {
    return specificMatch;
  }

  const digitalMatch = hasDigitalPaymentKeyword(query);
  const cashMatch = hasCashPaymentKeyword(query);

  // 2. Digital / online keywords NEVER pick a Cash wallet unless explicitly named
  if (digitalMatch && !cashMatch) {
    return getPrimaryDigitalWallet(candidates);
  }

  // 3. Cash keywords pick the primary Cash wallet
  if (cashMatch && !digitalMatch) {
    return getPrimaryCashWallet(candidates);
  }

  // 4. Both keywords present without specific wallet name: prefer Bank/UPI
  if (digitalMatch) {
    return getPrimaryDigitalWallet(candidates) ?? getPrimaryCashWallet(candidates);
  }

  return null;
}

export function findBestCategory(
  categories: QuickAddCategoryInput[],
  kind: CategoryKind,
  query: string,
): QuickAddCategoryInput | null {
  return findBestCategoryWithMatch(categories, kind, query).category;
}

function findBestCategoryWithMatch(
  categories: QuickAddCategoryInput[],
  kind: CategoryKind,
  query: string,
): { category: QuickAddCategoryInput | null; matched: boolean } {
  const matchingKind = categories.filter((c) => c.kind === kind);
  if (matchingKind.length === 0) {
    return { category: null, matched: false };
  }

  const lower = query.toLowerCase();
  const tokens = tokenize(query);

  let bestCat: QuickAddCategoryInput | null = null;
  let bestScore = 0;

  for (const category of matchingKind) {
    const catLower = category.name.toLowerCase();
    let score = 0;

    if (lower.includes(catLower)) {
      score += 100;
    }

    const catTokens = tokenize(catLower);
    for (const token of tokens) {
      if (catTokens.some((ct) => ct === token)) {
        score += 45;
      } else if (
        token.length >= 3 &&
        catTokens.some((ct) => ct.startsWith(token) || token.startsWith(ct))
      ) {
        score += 25;
      }
    }

    for (const rule of CATEGORY_SYNONYMS) {
      const ruleTriggered = rule.patterns.some((p) => lower.includes(p));
      if (
        ruleTriggered &&
        rule.categoryHints.some((hint) => catLower.includes(hint))
      ) {
        score += 35;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCat = category;
    }
  }

  if (bestCat && bestScore > 0) {
    return { category: bestCat, matched: true };
  }

  return {
    category:
      matchingKind.find((c) => c.name.trim().toLowerCase() === 'other') ??
      matchingKind[0],
    matched: false,
  };
}

export function inferPaymentMethod(
  text: string,
  txType: TransactionType,
  wallet?: QuickAddWalletInput | null,
): PaymentMethod {
  const lower = text.toLowerCase();
  if (lower.includes('credit card') || /\bcc\b/.test(lower)) {
    return 'credit_card';
  }
  if (lower.includes('debit card') || /\b(card|swipe)\b/.test(lower)) {
    return 'debit_card';
  }
  if (
    lower.includes('bank transfer') ||
    /\b(neft|imps|rtgs|netbanking|net\s*banking)\b/.test(lower) ||
    txType === 'transfer'
  ) {
    return 'bank_transfer';
  }
  if (hasCashPaymentKeyword(lower) && !hasDigitalPaymentKeyword(lower)) {
    return 'cash';
  }
  if (wallet && isCashWallet(wallet) && !hasDigitalPaymentKeyword(lower)) {
    return 'cash';
  }
  return 'upi';
}

function cleanDescription(
  rawText: string,
  txType: TransactionType,
  walletsUsed: Array<QuickAddWalletInput | null>,
): string {
  if (txType === 'transfer' && walletsUsed[0] && walletsUsed[1]) {
    const trimmed = rawText
      .replace(/(?:₹|rs\.?|inr)?\s*\d+(?:,\d+)*(?:\.\d{1,2})?/i, '')
      .trim();
    return trimmed.length >= 3 && trimmed.length <= 60
      ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
      : `${walletsUsed[0].name} to ${walletsUsed[1].name}`;
  }

  let cleaned = rawText
    .replace(/(?:₹|rs\.?|inr)?\s*\d+(?:,\d+)*(?:\.\d{1,2})?/i, ' ')
    .replace(/\b(upi|cash|gpay|phonepe|paytm|card)\b/gi, ' ');

  for (const w of walletsUsed) {
    if (!w) continue;
    for (const token of tokenize(w.name)) {
      cleaned = cleaned.replace(new RegExp(`\\b${token}\\b`, 'gi'), ' ');
    }
  }

  const normalized = cleaned.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return rawText.trim().slice(0, 60);
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1, 80);
}

export interface QuickAddLocalParseResult {
  parsed: QuickAddParsedTransaction | null;
  isClearMatch: boolean;
}

export function parseQuickAddWithConfidence(
  text: string,
  wallets: QuickAddWalletInput[],
  categories: QuickAddCategoryInput[],
): QuickAddLocalParseResult {
  const amount = extractAmountFromText(text);
  if (!amount) {
    return { parsed: null, isClearMatch: false };
  }

  const lower = text.trim().toLowerCase();

  // Check for transfer patterns like "500 canara to cash", "transfer 500 hdfc -> cash"
  const transferMatch =
    /^(?:transfer|move|moved|withdraw)?\s*(?:₹|rs\.?|inr)?\s*[\d,.]+\s*(.+?)\s*(?:to|->|into)\s*(.+)$/i.exec(
      text.trim(),
    ) ||
    /(.+?)\s*(?:to|->|into)\s*(.+)$/i.exec(
      text
        .replace(/(?:₹|rs\.?|inr)?\s*[\d,.]+/i, '')
        .replace(/\btransfer\b|\bfrom\b/gi, ' ')
        .trim(),
    );

  const isNonTransferPhrase =
    /\b(credited|received|refund|cashback|bonus)\b/i.test(lower) ||
    /\b(gave|paid|sent)\s+to\b/i.test(lower);

  if (transferMatch && !isNonTransferPhrase && wallets.length >= 2) {
    const leftSide = transferMatch[1].replace(/\bfrom\b/gi, ' ').trim();
    const rightSide = transferMatch[2].trim();
    const fromWallet = findBestWallet(wallets, leftSide);
    const toWallet = findBestWallet(wallets, rightSide, fromWallet?.id);
    const hasSpecificTransferSide =
      findSpecificWalletMatch(wallets, leftSide) !== null ||
      findSpecificWalletMatch(wallets, rightSide) !== null;
    const isCashBankSwap =
      fromWallet !== null &&
      toWallet !== null &&
      isCashWallet(fromWallet) !== isCashWallet(toWallet);

    if (
      fromWallet &&
      toWallet &&
      fromWallet.id !== toWallet.id &&
      (hasSpecificTransferSide || isCashBankSwap)
    ) {
      return {
        parsed: {
          type: 'transfer',
          amount,
          categoryId: null,
          categoryName: null,
          walletId: fromWallet.id,
          walletName: fromWallet.name,
          toWalletId: toWallet.id,
          toWalletName: toWallet.name,
          paymentMethod: 'bank_transfer',
          note: cleanDescription(text, 'transfer', [fromWallet, toWallet]),
          source: 'fallback',
        },
        isClearMatch: true,
      };
    }
  }

  const hasOutgoingPhrase = /\b(gave to|paid to|sent to)\b/i.test(lower);
  const hasIncomingPhrase =
    /\b(gave me|sent me|paid me|from dad|from mom|from father|from mother|friend returned|got .+ from)\b/i.test(
      lower,
    );
  const isIncome =
    !hasOutgoingPhrase &&
    (hasIncomingPhrase || INCOME_KEYWORDS.some((kw) => lower.includes(kw)));
  const type: TransactionType = isIncome ? 'income' : 'expense';
  const explicitWallet = findBestWallet(wallets, text);
  const matchedWallet =
    explicitWallet ??
    (hasDigitalPaymentKeyword(text)
      ? getPrimaryDigitalWallet(wallets)
      : null) ??
    wallets[0] ??
    null;
  const categoryResult = findBestCategoryWithMatch(
    categories,
    type === 'income' ? 'income' : 'expense',
    text,
  );
  const paymentMethod = inferPaymentMethod(text, type, matchedWallet);
  const hasExplicitPaymentKeyword =
    hasDigitalPaymentKeyword(text) || hasCashPaymentKeyword(text);

  const parsed: QuickAddParsedTransaction = {
    type,
    amount,
    categoryId: categoryResult.category?.id ?? null,
    categoryName: categoryResult.category?.name ?? null,
    walletId: matchedWallet?.id ?? null,
    walletName: matchedWallet?.name ?? null,
    toWalletId: null,
    toWalletName: null,
    paymentMethod,
    note: cleanDescription(text, type, [matchedWallet]),
    source: 'fallback',
  };

  const isClearMatch =
    explicitWallet !== null ||
    categoryResult.matched ||
    isIncome ||
    hasExplicitPaymentKeyword;

  return { parsed, isClearMatch };
}

export function parseQuickAddFallback(
  text: string,
  wallets: QuickAddWalletInput[],
  categories: QuickAddCategoryInput[],
): QuickAddParsedTransaction | null {
  return parseQuickAddWithConfidence(text, wallets, categories).parsed;
}

export function normalizeGeminiQuickAdd(
  candidate: Record<string, unknown>,
  rawText: string,
  wallets: QuickAddWalletInput[],
  categories: QuickAddCategoryInput[],
): QuickAddParsedTransaction | null {
  const rawType =
    typeof candidate.type === 'string'
      ? candidate.type.trim().toLowerCase()
      : '';
  const type: TransactionType =
    rawType === 'income' || rawType === 'transfer' ? rawType : 'expense';

  const numericAmount =
    typeof candidate.amount === 'number'
      ? candidate.amount
      : typeof candidate.amount === 'string'
        ? (extractAmountFromText(candidate.amount) ?? Number(candidate.amount))
        : NaN;
  const resolvedAmount =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? roundAmount(numericAmount)
      : extractAmountFromText(rawText);

  if (!resolvedAmount) {
    return null;
  }

  const rawPayment = String(candidate.payment_method ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const requestedWalletId =
    typeof candidate.wallet_id === 'string' ? candidate.wallet_id.trim() : '';
  const requestedWalletName =
    typeof candidate.wallet_name === 'string'
      ? candidate.wallet_name.trim()
      : '';
  const requestedToWalletId =
    typeof candidate.to_wallet_id === 'string'
      ? candidate.to_wallet_id.trim()
      : '';
  const requestedCategory =
    typeof candidate.category === 'string'
      ? candidate.category.trim()
      : typeof candidate.category_name === 'string'
        ? candidate.category_name.trim()
        : '';

  const walletByIdOrName =
    wallets.find((w) => w.id === requestedWalletId) ??
    wallets.find(
      (w) =>
        (requestedWalletId &&
          w.name.toLowerCase() === requestedWalletId.toLowerCase()) ||
        (requestedWalletName &&
          w.name.toLowerCase() === requestedWalletName.toLowerCase()),
    ) ??
    null;

  let wallet =
    walletByIdOrName ??
    findBestWallet(
      wallets,
      requestedWalletId || requestedWalletName || rawText,
    ) ??
    wallets[0] ??
    null;

  const textDigital = hasDigitalPaymentKeyword(rawText);
  const textCash = hasCashPaymentKeyword(rawText);
  const specificWalletInText = findSpecificWalletMatch(wallets, rawText);

  if (type !== 'transfer') {
    if (specificWalletInText) {
      wallet = specificWalletInText;
    } else if (textDigital && !textCash) {
      if (!wallet || isCashWallet(wallet)) {
        wallet = getPrimaryDigitalWallet(wallets) ?? wallet;
      }
    } else if (textCash && !textDigital) {
      if (!wallet || !isCashWallet(wallet)) {
        wallet = getPrimaryCashWallet(wallets) ?? wallet;
      }
    } else if (textDigital && wallet && isCashWallet(wallet)) {
      wallet = getPrimaryDigitalWallet(wallets) ?? wallet;
    }
  }

  if (type === 'transfer') {
    const toWalletById =
      wallets.find(
        (w) =>
          (w.id === requestedToWalletId ||
            w.name.toLowerCase() === requestedToWalletId.toLowerCase()) &&
          w.id !== wallet?.id,
      ) ?? null;
    const toWallet =
      toWalletById ??
      findBestWallet(wallets, requestedToWalletId || rawText, wallet?.id) ??
      wallets.find((w) => w.id !== wallet?.id) ??
      null;

    if (!wallet || !toWallet || wallet.id === toWallet.id) {
      return null;
    }

    const noteText =
      typeof candidate.note === 'string' && candidate.note.trim()
        ? candidate.note.trim().slice(0, 80)
        : `${wallet.name} to ${toWallet.name}`;

    const paymentMethod: PaymentMethod = PAYMENT_METHODS.includes(
      rawPayment as PaymentMethod,
    )
      ? (rawPayment as PaymentMethod)
      : 'bank_transfer';

    return {
      type: 'transfer',
      amount: resolvedAmount,
      categoryId: null,
      categoryName: null,
      walletId: wallet.id,
      walletName: wallet.name,
      toWalletId: toWallet.id,
      toWalletName: toWallet.name,
      paymentMethod,
      note: noteText,
      source: 'gemini',
    };
  }

  const catKind: CategoryKind = type === 'income' ? 'income' : 'expense';
  const category =
    categories.find(
      (c) => c.kind === catKind && c.id === requestedCategory,
    ) ??
    categories.find(
      (c) =>
        c.kind === catKind &&
        c.name.toLowerCase() === requestedCategory.toLowerCase(),
    ) ??
    findBestCategory(categories, catKind, `${requestedCategory} ${rawText}`);

  let paymentMethod: PaymentMethod = PAYMENT_METHODS.includes(
    rawPayment as PaymentMethod,
  )
    ? (rawPayment as PaymentMethod)
    : inferPaymentMethod(rawText, type, wallet);

  if (textDigital && !textCash && paymentMethod === 'cash') {
    paymentMethod = inferPaymentMethod(rawText, type, wallet);
  } else if (textCash && !textDigital && !specificWalletInText) {
    paymentMethod = 'cash';
  }

  const noteText =
    typeof candidate.note === 'string' && candidate.note.trim()
      ? candidate.note.trim().slice(0, 80)
      : cleanDescription(rawText, type, [wallet]);

  return {
    type,
    amount: resolvedAmount,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    walletId: wallet?.id ?? null,
    walletName: wallet?.name ?? null,
    toWalletId: null,
    toWalletName: null,
    paymentMethod,
    note: noteText,
    source: 'gemini',
  };
}

