// Zod schemas for checkout input.
//
// Used by the checkout service (and route handler). The schema is `.strict()`
// so unknown fields — including a forged `total`, `subtotal`, `price`,
// `items`, `userId` or `role` — are rejected outright. The server derives the
// user id from the session and every price/total from the database; nothing in
// this payload influences money (docs/PROJECT_ARCHITECTURE.md §8/§13).

import { z } from "zod";

// Optional text fields: an empty string is treated as "not provided".
const optionalText = (min: number, max: number, label: string) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string({ message: `${label} must be a string.` }).trim().min(min, `${label} is required.`).max(max, `${label} is too long.`).optional(),
  );

export const checkoutSchema = z
  .object({
    recipient: z
      .string("Recipient must be a string.")
      .trim()
      .min(2, "Recipient name must be at least 2 characters.")
      .max(100, "Recipient name is too long."),
    line1: z
      .string("Address line 1 must be a string.")
      .trim()
      .min(3, "Address line 1 is required.")
      .max(150, "Address line 1 is too long."),
    line2: optionalText(1, 150, "Address line 2"),
    city: z
      .string("City must be a string.")
      .trim()
      .min(2, "City is required.")
      .max(100, "City is too long."),
    postalCode: z
      .string("Postal code must be a string.")
      .trim()
      .min(2, "Postal code is required.")
      .max(20, "Postal code is too long."),
    country: z
      .string("Country must be a string.")
      .trim()
      .min(2, "Country is required.")
      .max(100, "Country is too long."),
    phone: optionalText(5, 30, "Phone number"),
  })
  .strict();

export type CheckoutInput = z.infer<typeof checkoutSchema>;
