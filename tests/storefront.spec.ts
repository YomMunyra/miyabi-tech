// Unit tests for the storefront presentation helpers.

import { describe, expect, it } from "vitest";
import { LOW_STOCK_THRESHOLD, stockStatus } from "@/lib/storefront";

describe("stockStatus", () => {
  it("returns out for zero or negative stock", () => {
    expect(stockStatus(0)).toBe("out");
    expect(stockStatus(-3)).toBe("out");
  });

  it("returns low for stock at or below the low-stock threshold", () => {
    expect(stockStatus(1)).toBe("low");
    expect(stockStatus(LOW_STOCK_THRESHOLD)).toBe("low");
  });

  it("returns in for stock above the threshold", () => {
    expect(stockStatus(LOW_STOCK_THRESHOLD + 1)).toBe("in");
  });
});
