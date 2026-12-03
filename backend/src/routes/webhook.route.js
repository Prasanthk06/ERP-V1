import express from "express";

import {
    paypalWebhook
} from "../controllers/payment.controller.js";

const router = express.Router();

// ==================== PAYPAL WEBHOOK ====================

router.post("/paypal", paypalWebhook);

export default router;  