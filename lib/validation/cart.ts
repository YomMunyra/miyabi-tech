// Zod schemas for the cart API.
//
// Used by the cart service (and route handlers). Schemas are `.strict()` so
// unknown fields — including a forged `userId` or `role` — are rejected
// outright (docs/PROJECT_ARCHITECTURE.md §13). The authenticated user id is
// always resolved server-side from the session, never accepted from input.

import { z } from "zod";

// A single line cannot exceed this many units.
export const MAX_CART_QUANTITY = 99;

const quantity = z.coerce
  .number("Quantity must be a number.")
  .int("Quantity must be a whole number.")
  .min(1, "Quantity must be at least 1.")
  .max(MAX_CART_QUANTITY, `Quantity cannot exceed ${MAX_CART_QUANTITY}.`);

export const cartAddSchema = z
  .object({
    productId: z.coerce.number().int().positive("Product is required."),
    quantity: quantity.default(1),
  })
  .strict();

export const cartUpdateSchema = z
  .object({
    quantity,
  })
  .strict();

export type CartAddInput = z.infer<typeof cartAddSchema>;
export type CartUpdateInput = z.infer<typeof cartUpdateSchema>;
