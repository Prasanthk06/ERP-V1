BEGIN;

CREATE TYPE "EscalationStatus" AS ENUM (
    'PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED'
);

CREATE TABLE "EscalationRequest" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "requestedToId" TEXT NOT NULL,
    "status" "EscalationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "EscalationRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EscalationRequest_sessionId_status_idx"
ON "EscalationRequest"("sessionId", "status");

CREATE INDEX "EscalationRequest_requestedToId_status_idx"
ON "EscalationRequest"("requestedToId", "status");

CREATE INDEX "EscalationRequest_requestedById_idx"
ON "EscalationRequest"("requestedById");

ALTER TABLE "EscalationRequest"
ADD CONSTRAINT "EscalationRequest_sessionId_fkey"
FOREIGN KEY ("sessionId") REFERENCES "SupportSession"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EscalationRequest"
ADD CONSTRAINT "EscalationRequest_requestedById_fkey"
FOREIGN KEY ("requestedById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EscalationRequest"
ADD CONSTRAINT "EscalationRequest_requestedToId_fkey"
FOREIGN KEY ("requestedToId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "EscalationRequest_one_pending_per_session"
ON "EscalationRequest" ("sessionId")
WHERE "status" = 'PENDING';

COMMIT;
