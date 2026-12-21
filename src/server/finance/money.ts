/**
 * Exact integer-millimes financial arithmetic (1 TND = 1000 millimes).
 * Never uses IEEE-754 floating point for authoritative financial totals.
 */

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unitPriceTnd: string;
}

export interface ComputedInvoiceLine {
  description: string;
  quantity: number;
  unitPriceMillimes: number;
  unitPriceTnd: string;
  lineTotalMillimes: number;
  lineTotalTnd: string;
}

export function parseTndToMillimes(value: string | number): number {
  const raw = typeof value === "number" ? value.toFixed(3) : String(value).trim();
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
    throw new Error(`Invalid TND amount: ${raw}`);
  }
  const [wholePart, fracPart = ""] = raw.split(".");
  const paddedFrac = fracPart.padEnd(3, "0").slice(0, 3);
  const whole = BigInt(wholePart) * BigInt(1000);
  const frac = BigInt(paddedFrac);
  const total = whole + frac;
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Amount exceeds safe integer millimes range.");
  }
  return Number(total);
}

export function formatMillimesToTnd(millimes: number): string {
  const sign = millimes < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(millimes));
  const whole = Math.floor(abs / 1000);
  const frac = String(abs % 1000).padStart(3, "0");
  return `${sign}${whole}.${frac}`;
}

export function computeInvoiceLines(items: InvoiceLineInput[]): {
  lines: ComputedInvoiceLine[];
  totalMillimes: number;
  totalTnd: string;
} {
  let totalMillimes = 0;
  const lines: ComputedInvoiceLine[] = items.map((item) => {
    const qty = Math.trunc(item.quantity);
    if (qty <= 0) {
      throw new Error("Line item quantity must be a positive integer.");
    }
    const unitPriceMillimes = parseTndToMillimes(item.unitPriceTnd);
    const lineTotalMillimes = qty * unitPriceMillimes;
    totalMillimes += lineTotalMillimes;

    return {
      description: item.description.trim(),
      quantity: qty,
      unitPriceMillimes,
      unitPriceTnd: formatMillimesToTnd(unitPriceMillimes),
      lineTotalMillimes,
      lineTotalTnd: formatMillimesToTnd(lineTotalMillimes),
    };
  });

  return {
    lines,
    totalMillimes,
    totalTnd: formatMillimesToTnd(totalMillimes),
  };
}

export function computeOutstandingBalance(
  invoiceAmountTnd: string | number,
  payments: Array<{ amount_tnd: string | number }>
): {
  totalMillimes: number;
  paidMillimes: number;
  outstandingMillimes: number;
  totalTnd: string;
  paidTnd: string;
  outstandingTnd: string;
} {
  const totalMillimes = parseTndToMillimes(invoiceAmountTnd);
  let paidMillimes = 0;
  for (const p of payments) {
    paidMillimes += parseTndToMillimes(p.amount_tnd);
  }
  const outstandingMillimes = Math.max(0, totalMillimes - paidMillimes);

  return {
    totalMillimes,
    paidMillimes,
    outstandingMillimes,
    totalTnd: formatMillimesToTnd(totalMillimes),
    paidTnd: formatMillimesToTnd(paidMillimes),
    outstandingTnd: formatMillimesToTnd(outstandingMillimes),
  };
}
