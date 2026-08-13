// Prisma CLI configuration (Prisma 7).
// The datasource URL is read from the environment; DATABASE_URL must be set
// (see .env.example). The seed command lives here, not in package.json.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});