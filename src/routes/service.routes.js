import { Router } from "express";

import {
  createService,
  deleteMyService,
  getMyService,
  getService,
  listAdminServices,
  listMyServices,
  listServices,
  setMyServiceAvailability,
  updateMyService,
  updateServiceApproval,
} from "../controllers/service.controller.js";
import { verifyAdmin, verifyTechnician, verifyToken } from "../middleware/auth.js";

const router = Router();

// Public reads ---------------------------------------------------------------
router.get("/", listServices);

// Technician-owned services -------------------------------------------------
router.post("/", verifyToken, verifyTechnician, createService);
router.get("/technician/mine", verifyToken, verifyTechnician, listMyServices);
router.get("/technician/mine/:id", verifyToken, verifyTechnician, getMyService);
router.patch("/technician/mine/:id", verifyToken, verifyTechnician, updateMyService);
router.patch(
  "/technician/mine/:id/availability",
  verifyToken,
  verifyTechnician,
  setMyServiceAvailability,
);
router.delete("/technician/mine/:id", verifyToken, verifyTechnician, deleteMyService);

// Admin moderation -----------------------------------------------------------
router.get("/admin", verifyToken, verifyAdmin, listAdminServices);
router.patch("/admin/:id/approval", verifyToken, verifyAdmin, updateServiceApproval);

// Public detail must come last so it cannot capture management paths.
router.get("/:id", getService);

export default router;
