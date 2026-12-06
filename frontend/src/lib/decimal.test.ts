import { describe, expect, it } from "vitest";

import {
  absDiffMoneyStrings,
  addMoneyStrings,
  compareMoneyStrings,
  formatCurrency,
  formatNullableField,
  isWithinMoneyTolerance,
  multiplyQtyByUnitPrice,
  parseScaledDecimal,
  subtractMoneyStrings,
  sumMoneyStrings,
} from "./decimal";

describe("decimal fixed-point utilities", () => {
  it("avoids IEEE-754 float drift on currency addition and subtraction", () => {
    expect(addMoneyStrings("0.10", "0.20")).toBe("0.30");
    expect(subtractMoneyStrings("100.00", "0.01")).toBe("99.99");
    expect(sumMoneyStrings(["1250.00", "240.35", "0.65"])).toBe("1491.00");
  });

  it("multiplies 4dp quantity and unit price with half-up 2dp rounding", () => {
    expect(multiplyQtyByUnitPrice("3.0000", "19.9950")).toBe("59.99");
    expect(multiplyQtyByUnitPrice("12.0000", "200.0000")).toBe("2400.00");
    expect(multiplyQtyByUnitPrice(null, "10.00")).toBeNull();
  });

  it("checks exact tolerances matching backend validation.py rules", () => {
    expect(absDiffMoneyStrings("100.02", "100.00")).toBe("0.02");
    expect(isWithinMoneyTolerance("100.02", "100.00", "0.02")).toBe(true);
    expect(isWithinMoneyTolerance("100.03", "100.00", "0.02")).toBe(false);
    expect(isWithinMoneyTolerance("100.05", "100.00", "0.05")).toBe(true);
    expect(compareMoneyStrings("14690.00", "2420.00")).toBe(1);
  });

  it("rejects non-finite and malformed numeric inputs", () => {
    expect(() => parseScaledDecimal("NaN")).toThrow();
    expect(() => parseScaledDecimal("Infinity")).toThrow();
    expect(() => parseScaledDecimal("1e5")).toThrow();
    expect(parseScaledDecimal(null)).toBeNull();
  });

  it("formats currency strings cleanly without Number coercion loss and preserves null markers", () => {
    expect(formatCurrency("14690.00", "USD")).toBe("$14,690.00");
    expect(formatCurrency("-120.50", "EUR")).toBe("-€120.50");
    expect(formatCurrency("999999999999.99", "USD")).toBe("$999,999,999,999.99");
    expect(formatCurrency(null, "USD")).toBe("Not detected (null)");
    expect(formatNullableField(null)).toBe("Not detected (null)");
    expect(formatNullableField("INV-2026-884")).toBe("INV-2026-884");
  });
});
