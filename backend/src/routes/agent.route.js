import express from "express";

import {
    getPendingSessions,
    acceptSession,
    autoClaimNextSession,
    joinCallAsSuperTech,
    getAssignedSessions,
    getSessionDetails,
    updateDiagnosis,
    closeSession,
} from "../controllers/support.controller.js";

import {
    authenticate,
    authorize,
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    diagnosisSchema,
} from "../validators/support.validator.js";

const router = express.Router();

// ==================== STAFF PORTAL PROTECTION ====================

router.use(authenticate, authorize("AGENT", "SUPER_TECHNICIAN", "ADMIN"));

// ==================== SUPPORT QUEUE & SESSIONS ====================

router.get("/queue", getPendingSessions);
router.get("/sessions", getAssignedSessions);
router.post("/accept/:id", acceptSession);
router.post("/auto-claim", authorize("AGENT"), autoClaimNextSession);
router.post("/join/:id", authorize("SUPER_TECHNICIAN", "ADMIN"), joinCallAsSuperTech);
router.get("/sessions/:id", getSessionDetails);

// ==================== DIAGNOSIS & CLOSE ====================

router.patch(
    "/diagnosis/:id",
    validate(diagnosisSchema),
    updateDiagnosis
);

router.patch("/close/:id", closeSession);

export default router;
