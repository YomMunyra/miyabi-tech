// Zod schemas for authentication input.
//
// Every public entry point validates user input with these schemas before
// touching the database (docs/PROJECT_ARCHITECTURE.md §13). Note the `.strict()`
// calls: unknown fields such as `role` are rejected outright, which is what
// guarantees public registration can never create an ADMIN — the role is
// always hard-coded to CUSTOMER in the service layer.

import { z } from "zod";

// `.pipe` runs the email check on the already-trimmed/lowercased value, so a
// value like " Jane@Example.com " is validated as "jane@example.com".
const email = z
  .string("Email must be a string.")
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long.")
  .pipe(z.email("Please enter a valid email address."));

const password = z
  .string("Password must be a string.")
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

export const registerSchema = z
  .object({
    name: z
      .string("Name must be a string.")
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be at most 100 characters."),
    email,
    password,
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string("Password must be a string.").min(1, "Password is required.").max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
