import express from "express";

import {
    getPendingSessions,
    getAssignedSessions,
    getAgentMetrics,
    getSessionDetails,
    updateDiagnosis,
    closeSession,
    editSessionCustomerAndResolution,
    getAgentCustomers,
} from "../controllers/support.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    diagnosisSchema,
    editSupportCaseSchema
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

router.get("/metrics", getAgentMetrics);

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

// ==================== EDIT CUSTOMER & RESOLUTION ====================

router.patch(
    "/sessions/:id/edit",
    validate(editSupportCaseSchema),
    editSessionCustomerAndResolution
);

// ==================== ROLE-SCOPED CUSTOMERS ====================

router.get(
    "/customers",
    getAgentCustomers
);

router.get('/customers/:id', getAgentCustomers);

export default router;