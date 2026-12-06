import { defineConfig } from "prisma/config";

// The Prisma CLI (migrate, studio) connects with DIRECT_URL when it is set: a direct, non-pooled connection,
// which migrations need behind a connection pooler (PgBouncer, Supabase/Neon pooling). The application itself
// always connects with DATABASE_URL (src/lib/prisma.ts).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || "postgresql://localhost:5432/academy" },
});
