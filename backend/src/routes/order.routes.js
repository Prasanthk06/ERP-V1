import express from "express";

import {
    createOrder,
    getMyOrders,
    getOrderById
} from "../controllers/order.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
    createOrderSchema
} from "../validators/order.validator.js";

const router = express.Router();

router.use(authenticate, authorize("CUSTOMER"));

router.post(
    "/",
    validate(createOrderSchema),
    createOrder
);

router.get("/", getMyOrders);

router.get("/:id", getOrderById);

export default router;