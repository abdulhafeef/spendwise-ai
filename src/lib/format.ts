export function formatCurrency(amount: number, currency = 'INR'): string {
  const safeAmount = Number.isFinite(amount)
    ? Object.is(amount, -0)
      ? 0
      : amount
    : 0;
  const hasDecimals = Math.abs(safeAmount - Math.trunc(safeAmount)) > 1e-9;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(safeAmount);
}

