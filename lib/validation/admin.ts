// Zod schemas for the admin area (Phase 9).
//
// Used by the admin order API. The schema is `.strict()` so unknown fields —
// including forged `orderNumber`, `userId`, `adminId` or `role` — are rejected
// outright. The order identity always comes from the URL path and admin
// identity from the session; nothing in the body can influence them.

import { z } from "zod";
import { OrderStatus } from "@/app/generated/prisma/enums";

const orderStatusValues = Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]];

export const orderStatusUpdateSchema = z
  .object({
    status: z.enum(orderStatusValues, { message: "Status must be a valid order status." }),
  })
  .strict();

export type OrderStatusUpdateInput = z.infer<typeof orderStatusUpdateSchema>;
