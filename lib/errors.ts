// Minimal error-handling foundation for server code.
//
// Conventions (see docs/PROJECT_ARCHITECTURE.md §13):
// - Never return raw database/library error messages to the client.
// - Map well-known failures (Prisma constraint errors, etc.) to safe messages.
// - Always log the underlying cause server-side, then throw a sanitized error.
// - Route handlers should catch and translate to HTTP responses; they must not
//   swallow the error silently.
//
// Railway-oriented: helpers return errors instead of throwing empty catches.

import { Prisma } from "@/app/generated/prisma/client";

export class AppError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403);
    this.name = "ForbiddenError";
  }
}

// Translate a thrown unknown error (typically from Prisma or the driver) into
// a safe AppError. The full original error is logged server-side; only a generic
// message reaches the caller.
export function toSafeError(error: unknown, fallbackMessage = "Something went wrong"): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // P2002 = unique constraint violation (e.g. duplicate email/slug/sku).
    if (error.code === "P2002") {
      const target = Array.isArray(error.meta?.target) ? error.meta.target.join(", ") : String(error.meta?.target ?? "");
      return new AppError(`A record with the same value already exists${target ? ` (${target})` : ""}.`, 409);
    }
    // P2025 = record not found for update/delete.
    if (error.code === "P2025") {
      return new NotFoundError();
    }
    // P2003 = foreign key constraint failed (e.g. referencing a deleted
    // category, or deleting a record that is still referenced).
    if (error.code === "P2003") {
      return new AppError("This action conflicts with existing data.", 409);
    }
    console.error("[db-error] Known Prisma error:", error.code, error.message);
    return new AppError(fallbackMessage, 400);
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    console.error("[db-error] Validation error:", error.message);
    return new AppError("Invalid data supplied to the database.", 400);
  }

  console.error("[db-error] Unexpected error:", error);
  return new AppError(fallbackMessage, 500);
}

// Small helper for route handlers: run a database operation and map any
// thrown error through toSafeError.
export async function handleDbError<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw toSafeError(error);
  }
}