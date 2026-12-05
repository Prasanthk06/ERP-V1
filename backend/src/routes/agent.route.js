import express from "express";

import {
    getPendingSessions,
    getAssignedSessions,
    getSessionDetails,
    updateDiagnosis,
    closeSession
} from "../controllers/support.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    diagnosisSchema
} from "../validators/support.validator.js";

const router = express.Router();

// ==================== STAFF PORTAL PROTECTION ====================

router.use(
    authenticate,
    authorize("AGENT", "SUPER_TECHNICIAN", "ADMIN")
);

// ==================== ADMIN SUPPORT QUEUE ====================

router.get(
    "/queue",
    authorize("ADMIN"),
    getPendingSessions
);

// ==================== ASSIGNED SESSIONS ====================

router.get(
    "/sessions",
    getAssignedSessions
);

// ==================== SESSION DETAILS ====================

router.get(
    "/sessions/:id",
    getSessionDetails
);

// ==================== RECORD DIAGNOSIS ====================

router.patch(
    "/diagnosis/:id",
    validate(diagnosisSchema),
    updateDiagnosis
);

// ==================== COMPLETE SESSION ====================

router.patch(
    "/close/:id",
    closeSession
);

export default router;