-- CreateEnum
CREATE TYPE "InvoiceSource" AS ENUM ('SUPPORT_SESSION', 'DIRECT_CALL');

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_supportSessionId_fkey";

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "paymentValidityMinutes" INTEGER NOT NULL DEFAULT 43200,
ADD COLUMN     "serviceDiagnosis" TEXT,
ADD COLUMN     "source" "InvoiceSource" NOT NULL DEFAULT 'SUPPORT_SESSION',
ALTER COLUMN "supportSessionId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Invoice_customerId_idx" ON "Invoice"("customerId");

-- CreateIndex
CREATE INDEX "Invoice_createdById_idx" ON "Invoice"("createdById");

-- CreateIndex
CREATE INDEX "Invoice_publicTokenExpiresAt_idx" ON "Invoice"("publicTokenExpiresAt");

-- AddForeignKey
ALTER TABLE "Invoice"
ADD CONSTRAINT "Invoice_supportSessionId_fkey"
FOREIGN KEY ("supportSessionId")
REFERENCES "SupportSession"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice"
ADD CONSTRAINT "Invoice_customerId_fkey"
FOREIGN KEY ("customerId")
REFERENCES "Customer"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Preserve customer associations for existing invoices.

UPDATE "Invoice" AS invoice
SET
    "customerId" = session."customerId",
    "serviceDiagnosis" = session."diagnosis"
FROM "SupportSession" AS session
WHERE invoice."supportSessionId" = session."id"
  AND invoice."customerId" IS NULL;


ALTER TABLE "Invoice"
ADD CONSTRAINT "Invoice_paymentValidityMinutes_check"
CHECK (
    "paymentValidityMinutes" >= 1
    AND "paymentValidityMinutes" <= 43200
);