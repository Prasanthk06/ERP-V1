-- CreateEnum
CREATE TYPE "BillingCountry" AS ENUM ('US', 'CA');

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "billingCountry" "BillingCountry";

-- CreateTable
CREATE TABLE "InvoicePayment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'PAYPAL',
    "paypalOrderId" TEXT,
    "captureId" TEXT,
    "createRequestId" TEXT NOT NULL,
    "captureRequestId" TEXT NOT NULL,
    "approvalUrl" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "billingCountry" "BillingCountry" NOT NULL,
    "payerCountry" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "failureReason" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvoicePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_paypalOrderId_key" ON "InvoicePayment"("paypalOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_captureId_key" ON "InvoicePayment"("captureId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_createRequestId_key" ON "InvoicePayment"("createRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_captureRequestId_key" ON "InvoicePayment"("captureRequestId");

-- CreateIndex
CREATE INDEX "InvoicePayment_invoiceId_idx" ON "InvoicePayment"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoicePayment_status_idx" ON "InvoicePayment"("status");

-- AddForeignKey
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
