// Zod schemas for inventory adjustments.
//
// The admin inventory API validates input with these before touching the
// database (docs/PROJECT_ARCHITECTURE.md §13). The schema is `.strict()` so
// unknown fields — including forged `productId`, `adminId`, `userId` or `role`
// — are rejected outright. The admin's identity is always taken from the
// session server-side, never from the request body.

import { z } from "zod";

// Matches the product catalog's stock ceiling (lib/validation/catalog.ts).
export const MAX_STOCK = 1_000_000;

const delta = z.coerce
  .number("Delta must be a number.")
  .int("Delta must be a whole number.")
  .min(-MAX_STOCK, "Delta is out of range.")
  .max(MAX_STOCK, "Delta is out of range.")
  .refine((value) => value !== 0, "Delta cannot be zero.");

const reason = z
  .string("Reason must be a string.")
  .trim()
  .min(3, "Reason must be at least 3 characters.")
  .max(500, "Reason must be at most 500 characters.");

export const inventoryAdjustSchema = z
  .object({
    delta,
    reason,
  })
  .strict();

export type InventoryAdjustInput = z.infer<typeof inventoryAdjustSchema>;
