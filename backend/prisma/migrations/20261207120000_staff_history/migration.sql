ALTER TABLE "User" ADD COLUMN "removedAt" TIMESTAMP(3);
ALTER TABLE "SupportSession" ADD COLUMN "closedById" TEXT;
ALTER TABLE "SupportSession" ADD CONSTRAINT "SupportSession_closedById_fkey"
    FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "SupportSession_closedById_idx" ON "SupportSession"("closedById");
