/**
 * Exact fixed-point Decimal arithmetic and formatting utilities for financial fields.
 * Zero IEEE-754 floating-point math is used anywhere in parsing, addition, subtraction,
 * multiplication, tolerance checks, or currency string formatting.
 */

const DECIMAL_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

/** Display-only zero trimming: no rounding, parsing as float, or persistence change. */
export function compactDecimalDisplay(value: string): string {
  if (!DECIMAL_RE.test(value)) return value;
  return value.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
  INR: "₹",
  JPY: "¥",
};

function pow10(exponent: number): bigint {
  return 10n ** BigInt(exponent);
}

/**
 * Round `numerator / divisor` using half-away-from-zero precision matching standard Decimal rounding.
 */
function divRoundHalfUp(numerator: bigint, divisor: bigint): bigint {
  if (divisor === 0n) {
    throw new Error("Division by zero in fixed-point arithmetic.");
  }
  const sign = numerator < 0n ? -1n : 1n;
  const absNum = numerator < 0n ? -numerator : numerator;
  const quotient = absNum / divisor;
  const remainder = absNum % divisor;
  const twiceRemainder = remainder * 2n;
  const rounded = twiceRemainder >= divisor ? quotient + 1n : quotient;
  return sign * rounded;
}

/**
 * Parse a decimal string into a scaled BigInt with exact `scale` fractional digits.
 * Returns null if `value` is null, undefined, or empty/whitespace, or throws if invalid.
 */
export function parseScaledDecimal(
  value: string | null | undefined,
  scale = 2,
): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!DECIMAL_RE.test(trimmed)) {
    throw new Error(`Invalid decimal string: "${value}"`);
  }

  const isNegative = trimmed.startsWith("-");
  const unsigned =
    trimmed.startsWith("-") || trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;
  const [rawInt = "0", rawFrac = ""] = unsigned.split(".");
  const intPart = rawInt.length > 0 ? rawInt : "0";

  if (rawFrac.length <= scale) {
    const paddedFrac = rawFrac.padEnd(scale, "0");
    const combined = BigInt(`${intPart}${paddedFrac}`);
    return isNegative ? -combined : combined;
  }

  const fullDigits = BigInt(`${intPart}${rawFrac}`);
  const excessDigits = rawFrac.length - scale;
  const rounded = divRoundHalfUp(fullDigits, pow10(excessDigits));
  return isNegative ? -rounded : rounded;
}

/**
 * Safely parse a decimal string without throwing, returning null on invalid input.
 */
export function tryParseScaledDecimal(
  value: string | null | undefined,
  scale = 2,
): bigint | null {
  try {
    return parseScaledDecimal(value, scale);
  } catch {
    return null;
  }
}

/**
 * Convert a scaled BigInt back into a canonical string with `scale` fractional places.
 */
export function formatScaledDecimal(scaled: bigint, scale = 2): string {
  const isNegative = scaled < 0n;
  const absVal = isNegative ? -scaled : scaled;
  const factor = pow10(scale);
  const intPart = absVal / factor;
  const fracPart = absVal % factor;

  if (scale === 0) {
    return `${isNegative ? "-" : ""}${intPart.toString()}`;
  }
  const fracStr = fracPart.toString().padStart(scale, "0");
  return `${isNegative ? "-" : ""}${intPart.toString()}.${fracStr}`;
}

export function addMoneyStrings(a: string | null | undefined, b: string | null | undefined): string {
  const left = parseScaledDecimal(a, 2) ?? 0n;
  const right = parseScaledDecimal(b, 2) ?? 0n;
  return formatScaledDecimal(left + right, 2);
}

export function subtractMoneyStrings(
  a: string | null | undefined,
  b: string | null | undefined,
): string {
  const left = parseScaledDecimal(a, 2) ?? 0n;
  const right = parseScaledDecimal(b, 2) ?? 0n;
  return formatScaledDecimal(left - right, 2);
}

export function sumMoneyStrings(values: ReadonlyArray<string | null | undefined>): string {
  let total = 0n;
  for (const val of values) {
    total += parseScaledDecimal(val, 2) ?? 0n;
  }
  return formatScaledDecimal(total, 2);
}

/**
 * Multiply quantity (up to 4dp) by unit price (up to 4dp) and round half-up to 2dp currency string.
 */
export function multiplyQtyByUnitPrice(
  quantity: string | null | undefined,
  unitPrice: string | null | undefined,
): string | null {
  const qty = parseScaledDecimal(quantity, 4);
  const price = parseScaledDecimal(unitPrice, 4);
  if (qty === null || price === null) {
    return null;
  }
  // Product has scale 8; divide by 10^6 with half-up rounding to yield scale 2.
  const product8 = qty * price;
  const money2 = divRoundHalfUp(product8, pow10(6));
  return formatScaledDecimal(money2, 2);
}

export function absDiffMoneyStrings(
  a: string | null | undefined,
  b: string | null | undefined,
): string {
  const left = parseScaledDecimal(a, 2) ?? 0n;
  const right = parseScaledDecimal(b, 2) ?? 0n;
  const diff = left - right;
  return formatScaledDecimal(diff < 0n ? -diff : diff, 2);
}

export function isWithinMoneyTolerance(
  actual: string | null | undefined,
  expected: string | null | undefined,
  tolerance = "0.02",
): boolean {
  const actualVal = parseScaledDecimal(actual, 2);
  const expectedVal = parseScaledDecimal(expected, 2);
  const tolVal = parseScaledDecimal(tolerance, 2);
  if (actualVal === null || expectedVal === null || tolVal === null) {
    return false;
  }
  const diff = actualVal >= expectedVal ? actualVal - expectedVal : expectedVal - actualVal;
  return diff <= tolVal;
}

export function compareMoneyStrings(a: string, b: string): -1 | 0 | 1 {
  const left = parseScaledDecimal(a, 2) ?? 0n;
  const right = parseScaledDecimal(b, 2) ?? 0n;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Format a decimal currency string cleanly with thousands grouping and currency symbol/code
 * without converting through Number() / float.
 */
export function formatCurrency(
  value: string | null | undefined,
  currency: string | null | undefined = "USD",
): string {
  const parsed = tryParseScaledDecimal(value, 2);
  if (parsed === null) {
    return "Not provided";
  }

  const canonical = formatScaledDecimal(parsed, 2);
  const isNegative = canonical.startsWith("-");
  const unsigned = isNegative ? canonical.slice(1) : canonical;
  const [intPart = "0", fracPart = "00"] = unsigned.split(".");
  const grouped = `${groupThousands(intPart)}.${fracPart}`;

  const code = (currency ?? "").trim().toUpperCase();
  const symbol = code ? CURRENCY_SYMBOLS[code] : undefined;

  if (symbol) {
    return `${isNegative ? "-" : ""}${symbol}${grouped}`;
  }
  if (code) {
    return `${isNegative ? "-" : ""}${code} ${grouped}`;
  }
  return `${isNegative ? "-" : ""}${grouped}`;
}

export function formatNullableField(value: string | null | undefined): string {
  if (value === null || value === undefined || value.trim().length === 0) {
    return "Not provided";
  }
  return value;
}
