// Shared formatting helpers for currency, percentages, and numbers

export function formatCurrency(value, currencyCode = 'INR', fractionDigits = 2) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return '--';
  }
  const code = currencyCode || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    return `${code} ${Number(value).toFixed(fractionDigits)}`;
  }
}

export function formatPercent(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return '--';
  }
  const num = Number(value);
  return `${num > 0 ? '+' : ''}${num.toFixed(2)}%`;
}

export function formatNumber(value, decimals = 2) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return '--';
  }
  return Number(value).toFixed(decimals);
}
