import express from "express";

import prisma from "../config/prisma.js";
import { createStaffAccount, deleteStaffAccount, updateStaffAccountStatus } from "../controllers/admin.controller.js";
import { getTechnicianRoster } from "../services/dispatch.service.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(authenticate, authorize("SUPER_TECHNICIAN"));

router.get("/customers", asyncHandler(async (req, res) => {
    const scope = { superTechnicianId: req.user.id };
    const customers = await prisma.customer.findMany({
        where: { supportSessions: { some: scope } },
        select: {
            id: true,
            customerNumber: true,
            name: true,
            email: true,
            phone: true,
            company: true,
            createdAt: true,
            supportSessions: {
                where: scope,
                select: { status: true, category: true, createdAt: true },
                orderBy: { createdAt: "desc" },
            },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    res.set("Cache-Control", "no-store");
    return res.status(200).json({ success: true, data: customers });
}));

router.get("/technicians", asyncHandler(async (_req, res) => {
    const roster = await getTechnicianRoster(prisma);
    const employees = roster
        .filter((member) => member.role === "AGENT")
        .map(({ earnings: _earnings, ...member }) => member);

    return res.status(200).json({ success: true, data: employees });
}));

router.post("/technicians", (req, _res, next) => {
    // Super Technicians may add employee accounts only; the role is enforced server-side.
    req.body = { ...req.body, role: "AGENT" };
    return next();
}, createStaffAccount);

const requireEmployeeTarget = asyncHandler(async (req, _res, next) => {
    if (!UUID_PATTERN.test(req.params.id)) {
        throw new ApiError(400, "Invalid employee ID");
    }

    const employee = await prisma.user.findFirst({
        where: { id: req.params.id, role: "AGENT", removedAt: null },
        select: { id: true },
    });

    if (!employee) {
        throw new ApiError(404, "Employee account not found");
    }

    return next();
});

router.patch("/technicians/:id", requireEmployeeTarget, updateStaffAccountStatus);
router.delete("/technicians/:id", requireEmployeeTarget, deleteStaffAccount);

export default router;
