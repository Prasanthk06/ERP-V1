-- CreateEnum
CREATE TYPE "ServiceCategory" AS ENUM ('PRINTER', 'SERVER', 'WIFI');

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "category" "ServiceCategory",
ADD COLUMN     "specifications" JSONB;
