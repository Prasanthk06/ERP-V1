-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "publicTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN     "publicTokenRevokedAt" TIMESTAMP(3);

UPDATE "Invoice"
SET "publicTokenExpiresAt" =
    "sentAt" + INTERVAL '30 days'
WHERE "publicTokenHash" IS NOT NULL
  AND "sentAt" IS NOT NULL
  AND "publicTokenExpiresAt" IS NULL;