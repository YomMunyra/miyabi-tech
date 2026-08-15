// Unit tests for presentation helpers (money/text/date formatting).

import { describe, expect, it } from "vitest";
import { formatPrice, formatShortDate, formatShortDateTime } from "@/lib/format";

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

describe("formatShortDate", () => {
  it("formats an ISO datetime as an uppercase month + day", () => {
    expect(formatShortDate("2026-08-16T14:30:00")).toBe("AUG 16");
  });

  it("accepts Date objects", () => {
    expect(formatShortDate(new Date(2026, 0, 5))).toBe("JAN 05");
  });

  it("renders an em dash for invalid input", () => {
    expect(formatShortDate("not-a-date")).toBe("—");
  });
});

describe("formatShortDateTime", () => {
  it("formats an ISO datetime with a 12-hour time", () => {
    expect(formatShortDateTime("2026-08-16T14:30:00")).toMatch(/^AUG 16 · \d{1,2}:\d{2} (AM|PM)$/);
  });

  it("renders an em dash for invalid input", () => {
    expect(formatShortDateTime("not-a-date")).toBe("—");
  });
});
