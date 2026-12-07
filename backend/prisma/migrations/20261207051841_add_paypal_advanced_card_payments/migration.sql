-- CreateEnum
CREATE TYPE "InvoicePaymentMethod" AS ENUM ('PAYPAL_WALLET', 'CREDIT_DEBIT_CARD');

-- AlterTable
ALTER TABLE "InvoicePayment" ADD COLUMN     "authenticationStatus" TEXT,
ADD COLUMN     "cardBillingCountry" TEXT,
ADD COLUMN     "cardBrand" TEXT,
ADD COLUMN     "cardLastDigits" TEXT,
ADD COLUMN     "liabilityShift" TEXT,
ADD COLUMN     "paymentMethod" "InvoicePaymentMethod" NOT NULL DEFAULT 'PAYPAL_WALLET';
