import express from "express";

import {
    getDashboard,
    getTechnicians,
    createStaffAccount,
    updateStaffAccountStatus,
    deleteStaffAccount,
    assignSupportSession,
    getCustomers,
    getCustomerDetails,
    updateCustomerRecord,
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

// ==================== ADMIN PROTECTION ====================

router.use(
    authenticate,
    authorize("ADMIN")
);

// ==================== DASHBOARD ====================

router.get(
    "/dashboard",
    getDashboard
);

// ==================== EMPLOYEE MANAGEMENT ====================

router.get(
    "/technicians",
    getTechnicians
);

router.post(
    "/technicians",
    createStaffAccount
);

router.patch(
    "/technicians/:id",
    updateStaffAccountStatus
);

router.delete(
    "/technicians/:id",
    deleteStaffAccount
);

// ==================== MANUAL DISPATCH ====================

router.post(
    "/sessions/:id/assign",
    assignSupportSession
);

// ==================== CUSTOMER MANAGEMENT ====================

router.get("/customers", getCustomers);

router.get("/customers/:id", getCustomerDetails);

router.patch("/customers/:id", updateCustomerRecord);

// ==================== ORDERS & PAYMENTS ====================

router.get("/orders", getOrders);

router.get("/payments", getPayments);

// ==================== SUPPORT RECORDS ====================

router.get("/onboarding", getOnboardingRecords);

router.get("/support", getSupportSessions);

router.get(
    "/support/:id/messages",
    getConversation
);

// ==================== NOTIFICATIONS ====================

router.get(
    "/notifications",
    getNotificationLogs
);

export default router;