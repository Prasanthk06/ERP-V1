import express from "express";

import {
    getDashboard,
    getCustomers,
    getCustomerDetails,
    getOrders,
    getPayments,
    getOnboardingRecords,
    getSupportSessions,
    getConversation,
    getNotificationLogs
} from "../controllers/admin.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/dashboard", getDashboard);

router.get("/customers", getCustomers);

router.get("/customers/:id", getCustomerDetails);

router.get("/orders", getOrders);

router.get("/payments", getPayments);

router.get("/onboarding", getOnboardingRecords);

router.get("/support", getSupportSessions);

router.get("/support/:id/messages", getConversation);

router.get("/notifications", getNotificationLogs);

export default router;