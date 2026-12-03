import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== CREATE ORDER ====================

export const createOrder = asyncHandler(
    async (req, res) => {

        const { serviceId } = req.body;

        const customer = await prisma.customer.findUnique({
            where: {
                userId: req.user.id
            }
        });

        if (!customer) {
            throw new ApiError(404, "Customer not found");
        }

        const service = await prisma.service.findFirst({
            where: {
                id: serviceId,
                active: true
            }
        });

        if (!service) {
            throw new ApiError(404, "Service not available");
        }

        const order = await prisma.order.create({
            data: {
                customerId: customer.id,
                serviceId: service.id,
                amount: service.price,
                currency: service.currency,
                status: "PENDING"
            }
        });

        res.status(201).json({
            success: true,
            message: "Order created successfully",
            data: order
        });
    }
);

// ==================== CUSTOMER ORDERS ====================

export const getMyOrders = asyncHandler(
    async (req, res) => {

        const orders = await prisma.order.findMany({
            where: {
                customer: {
                    userId: req.user.id
                }
            },
            include: {
                service: true
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        res.status(200).json({
            success: true,
            data: orders
        });
    }
);

// ==================== SINGLE ORDER ====================

export const getOrderById = asyncHandler(
    async (req, res) => {

        const order = await prisma.order.findFirst({
            where: {
                id: req.params.id,
                customer: {
                    userId: req.user.id
                }
            },
            include: {
                service: true,
                payments: true,
                onboarding: true
            }
        });

        if (!order) {
            throw new ApiError(404, "Order not found");
        }

        res.status(200).json({
            success: true,
            data: order
        });
    }
);