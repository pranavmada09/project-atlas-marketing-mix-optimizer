const exactCurrency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactNumber = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatExactCurrency(value: number): string {
  return exactCurrency.format(value);
}

export function formatExecutiveCurrency(value: number): string {
  const absolute = Math.abs(value);
  const sign = value < 0 ? '−' : '';

  if (absolute >= 10_000_000) {
    const crores = Number((absolute / 10_000_000).toFixed(2));
    return `${sign}₹${crores}Cr`;
  }

  if (absolute >= 100_000) {
    const lakhs = absolute / 100_000;
    const precision = Number.isInteger(lakhs) ? 0 : lakhs >= 20 ? 1 : 2;
    return `${sign}₹${Number(lakhs.toFixed(precision))}L`;
  }

  return `${sign}₹${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(absolute)}`;
}

export function formatCompactCount(value: number): string {
  return compactNumber.format(value);
}

export function formatRoas(value: number): string {
  return `${value.toFixed(2)}×`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function formatPlanningMonth(value: string): string {
  const date = new Date(`${value}-01T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

export function formatDataThrough(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}
