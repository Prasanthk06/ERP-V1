import express from "express";

import {
    getPendingSessions,
    acceptSession,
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

// ==================== EMPLOYEE PROTECTION ====================

router.use(authenticate, authorize("AGENT"));

// ==================== SUPPORT QUEUE ====================

router.get("/queue", getPendingSessions);

// ==================== ASSIGNED SESSIONS ====================

router.get("/sessions", getAssignedSessions);

// ==================== ACCEPT CUSTOMER ====================

router.post("/accept/:id", acceptSession);

// ==================== SESSION DETAILS ====================

router.get("/sessions/:id", getSessionDetails);

// ==================== RECORD DIAGNOSIS ====================

router.patch(
    "/diagnosis/:id",
    validate(diagnosisSchema),
    updateDiagnosis
);

// ==================== CLOSE SESSION ====================

router.patch("/close/:id", closeSession);

export default router;