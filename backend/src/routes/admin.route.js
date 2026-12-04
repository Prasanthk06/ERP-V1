import express from "express";

import {
    getDashboard,
    getTechnicians,
    createStaffAccount,
    updateStaffAccountStatus,
    assignSupportSession,
    autoAssignSupportSession,
    getCustomers,
    getCustomerDetails,
    getOrders,
    getPayments,
    getOnboardingRecords,
    getSupportSessions,
    getConversation,
    getNotificationLogs,
} from "../controllers/admin.controller.js";

import {
    authenticate,
    authorize,
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/dashboard", getDashboard);
router.get("/technicians", getTechnicians);
router.post("/technicians", createStaffAccount);
router.patch("/technicians/:id", updateStaffAccountStatus);
router.post("/sessions/:id/assign", assignSupportSession);
router.post("/sessions/:id/auto-assign", autoAssignSupportSession);

router.get("/customers", getCustomers);
router.get("/customers/:id", getCustomerDetails);
router.get("/orders", getOrders);
router.get("/payments", getPayments);
router.get("/onboarding", getOnboardingRecords);
router.get("/support", getSupportSessions);
router.get("/support/:id/messages", getConversation);
router.get("/notifications", getNotificationLogs);

export default router;
