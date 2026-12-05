-- Add SUPER_TECHNICIAN portal role and round-robin / escalation columns
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPER_TECHNICIAN';

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "maxConcurrentCalls" INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS "lastAssignedAt" TIMESTAMP(3);

ALTER TABLE "SupportSession"
  ADD COLUMN IF NOT EXISTS "superTechnicianId" TEXT,
  ADD COLUMN IF NOT EXISTS "escalatedAt" TIMESTAMP(3);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SupportSession_superTechnicianId_fkey'
  ) THEN
    ALTER TABLE "SupportSession"
      ADD CONSTRAINT "SupportSession_superTechnicianId_fkey"
      FOREIGN KEY ("superTechnicianId") REFERENCES "User"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "SupportSession_superTechnicianId_idx"
  ON "SupportSession"("superTechnicianId");
