// Zod schema for creating an order payment (KHQR-A).
//
// Used by the payment service. The schema is `.strict()` so unknown fields —
// including a forged amount, orderId, status, verifiedAt or role — are
// rejected outright. The amount is deliberately NOT an input: the service
// always captures it from the order's frozen `total`, so a caller cannot
// record a payment intent for a different amount. Only the payment currency
// is user-supplied and it must be a supported KHQR code (USD for the current
// checkout; KHR reserved for a future currency option).

import { z } from "zod";

export const PAYMENT_CURRENCIES = ["USD", "KHR"] as const;

export const paymentCreateSchema = z
  .object({
    currency: z
      .enum(PAYMENT_CURRENCIES, { message: "Currency must be a supported KHQR currency." })
      .optional(),
  })
  .strict();

export type PaymentCreateInput = z.infer<typeof paymentCreateSchema>;