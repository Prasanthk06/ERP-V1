-- Add invoice renewal request fields

ALTER TABLE "Invoice"
ADD COLUMN IF NOT EXISTS "renewalRequestedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "renewalSlackStatus" "DeliveryStatus";