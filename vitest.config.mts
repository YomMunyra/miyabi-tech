import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vitest config: map the `@/*` alias used across the app/source files so tests
// can import the real modules (lib/prisma, lib/errors, generated Prisma client).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
  },
});