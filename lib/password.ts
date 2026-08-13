// Password hashing helpers (bcryptjs).
//
// Passwords are never stored or logged in plaintext. bcrypt hashes are salted
// automatically and include a work factor (`SALT_ROUNDS`), matching the
// documented security design (docs/PROJECT_ARCHITECTURE.md §9, §13).

import bcrypt from "bcryptjs";

// Cost factor: higher = slower to compute, harder to brute-force. 10 is the
// value used by the Phase 2 seed and is a sensible default for this project.
const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

// Constant-time compare against the stored hash. Returns false (never throws)
// for a wrong password or an unparsable hash.
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
