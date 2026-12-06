-- At most one RUNNING job per type (per-type lock enforced by the database, safe across concurrent workers).
-- Prisma's schema language cannot express partial indexes, so this index lives only in migrations.
CREATE UNIQUE INDEX "Job_one_running_per_type" ON "Job"("type") WHERE status = 'RUNNING';
