/**
 * Exact integer minor-unit monetary arithmetic (NO floating-point accounting).
 * Default scale: VND uses scale 0 (1 VND integer unit). USD/EUR use scale 2 (cents).
 */
export type SupportedCurrency = 'VND' | 'USD' | 'EUR' | 'JPY';

export interface Money {
  currency: SupportedCurrency;
  /** Exact minor unit stored as stringified bigint-compatible integer (safe across JSON) */
  minorUnits: string;
  scale: number;
}

export const CURRENCY_SCALE: Record<SupportedCurrency, number> = {
  VND: 0,
  JPY: 0,
  USD: 2,
  EUR: 2,
};

export function createMoney(amountMinor: bigint | number | string, currency: SupportedCurrency = 'VND'): Money {
  const scale = CURRENCY_SCALE[currency] ?? 0;
  let bi: bigint;
  if (typeof amountMinor === 'bigint') {
    bi = amountMinor;
  } else if (typeof amountMinor === 'string') {
    if (!/^-?\d+$/.test(amountMinor.trim())) {
      throw new Error(`Invalid exact integer minor-unit amount: "${amountMinor}"`);
    }
    bi = BigInt(amountMinor.trim());
  } else {
    if (!Number.isFinite(amountMinor) || !Number.isInteger(amountMinor)) {
      throw new Error(`Floating-point monetary value rejected: ${amountMinor}. Pass exact integer minor units.`);
    }
    bi = BigInt(amountMinor);
  }
  return { currency, minorUnits: bi.toString(), scale };
}

export function moneyFromDecimalString(decimalStr: string, currency: SupportedCurrency = 'VND'): Money {
  const scale = CURRENCY_SCALE[currency] ?? 0;
  const trimmed = decimalStr.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid decimal money string: "${decimalStr}"`);
  }
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [intPart, fracPart = ''] = unsigned.split('.');
  if (fracPart.length > scale) {
    throw new Error(`Too many decimal places for ${currency} (max ${scale}): "${decimalStr}"`);
  }
  const padded = fracPart.padEnd(scale, '0');
  const combined = BigInt(`${intPart}${padded}`);
  return { currency, minorUnits: (negative ? -combined : combined).toString(), scale };
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency || a.scale !== b.scale) {
    throw new Error(`Currency mismatch: ${a.currency} (scale ${a.scale}) vs ${b.currency} (scale ${b.scale})`);
  }
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return {
    currency: a.currency,
    scale: a.scale,
    minorUnits: (BigInt(a.minorUnits) + BigInt(b.minorUnits)).toString(),
  };
}

export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return {
    currency: a.currency,
    scale: a.scale,
    minorUnits: (BigInt(a.minorUnits) - BigInt(b.minorUnits)).toString(),
  };
}

export function multiplyMoneyByBasisPoints(amount: Money, bps: number): Money {
  if (!Number.isInteger(bps)) {
    throw new Error('Basis points must be an integer (e.g. 1000 = 10%).');
  }
  // Round half-away-from-zero strictly using bigint arithmetic
  const raw = BigInt(amount.minorUnits) * BigInt(bps);
  const sign = raw < 0n ? -1n : 1n;
  const abs = raw < 0n ? -raw : raw;
  const rounded = ((abs + 5000n) / 10000n) * sign;
  return {
    currency: amount.currency,
    scale: amount.scale,
    minorUnits: rounded.toString(),
  };
}

export function sumMoney(items: Money[], currency: SupportedCurrency = 'VND'): Money {
  let acc = 0n;
  const scale = CURRENCY_SCALE[currency] ?? 0;
  for (const item of items) {
    if (item.currency !== currency || item.scale !== scale) {
      throw new Error(`Cannot sum mixed currencies: expected ${currency}, got ${item.currency}`);
    }
    acc += BigInt(item.minorUnits);
  }
  return { currency, scale, minorUnits: acc.toString() };
}

export function moneyEquals(a: Money, b: Money): boolean {
  assertSameCurrency(a, b);
  return BigInt(a.minorUnits) === BigInt(b.minorUnits);
}

export function toNumberSafe(m: Money): number {
  const bi = BigInt(m.minorUnits);
  if (bi > BigInt(Number.MAX_SAFE_INTEGER) || bi < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error(`Monetary value exceeds safe JS Number range: ${m.minorUnits}`);
  }
  return Number(bi);
}
