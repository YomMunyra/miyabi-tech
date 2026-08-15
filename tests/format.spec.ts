// Unit tests for presentation helpers (money/text formatting).

import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";

describe("formatPrice", () => {
  it("formats whole-dollar strings with two decimals", () => {
    expect(formatPrice("180")).toBe("$180.00");
  });

  it("formats decimal strings as-is with two decimals", () => {
    expect(formatPrice("1999.99")).toBe("$1999.99");
  });

  it("accepts numbers and object-like values", () => {
    expect(formatPrice(60)).toBe("$60.00");
    expect(formatPrice({ toString: () => "12.5" })).toBe("$12.50");
  });

  it("renders an em dash for non-finite input instead of NaN", () => {
    expect(formatPrice("abc")).toBe("—");
    expect(formatPrice(NaN)).toBe("—");
  });
});
