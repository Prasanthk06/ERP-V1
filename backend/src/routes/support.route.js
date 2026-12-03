import express from "express";

import {
    getMySessions,
    getSession,
    sendMessage,
    getMessages
} from "../controllers/support.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    messageSchema
} from "../validators/support.validator.js";

const router = express.Router();

router.use(
    authenticate,
    authorize("CUSTOMER", "AGENT")
);

router.get("/", getMySessions);

router.get("/:id", getSession);

router.post(
    "/:id/messages",
    validate(messageSchema),
    sendMessage
);

router.get("/:id/messages", getMessages);

export default router;