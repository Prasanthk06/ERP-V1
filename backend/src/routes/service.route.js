import express from "express";

import {
  getServices,
  getServiceById,
  getAdminServices,
  createService,
  updateService,
  deactivateService
} from "../controllers/service.controller.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

import validate from "../middleware/validate.middleware.js";

import {
  createServiceSchema,
  updateServiceSchema
} from "../validators/service.validator.js";

const router = express.Router();

// Public routes

router.get("/", getServices);

// Admin routes

router.get(
  "/admin/all",
  authenticate,
  authorize("ADMIN"),
  getAdminServices
);

router.post(
  '/',
  authenticate,
  authorize("ADMIN"),
  validate(createServiceSchema),
  createService
)

router.patch(
  '/:id',
  authenticate,
  authorize("ADMIN"),
  validate(updateServiceSchema),
  updateService
)

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  deactivateService
);

router.get("/:id", getServiceById);

export default router;