import { Router } from "express";

import {
  acceptTechnicianBooking,
  cancelMyBooking,
  completeTechnicianBooking,
  createBooking,
  listAdminBookings,
  listMyBookings,
  listTechnicianBookings,
  rejectTechnicianBooking,
  startTechnicianBooking,
} from "../controllers/booking.controller.js";
import {
  verifyAdmin,
  verifyCustomer,
  verifyTechnician,
  verifyToken,
} from "../middleware/auth.js";

const router = Router();

// Every booking route needs a verified token; role checks are per endpoint.
router.use(verifyToken);

// Customer-owned requests ---------------------------------------------------
router.post("/", verifyCustomer, createBooking);
router.get("/mine", verifyCustomer, listMyBookings);
router.patch("/mine/:id/cancel", verifyCustomer, cancelMyBooking);

// Technician-owned job transitions -----------------------------------------
router.patch("/technician/:id/accept", verifyTechnician, acceptTechnicianBooking);
router.patch("/technician/:id/reject", verifyTechnician, rejectTechnicianBooking);
router.patch("/technician/:id/in-progress", verifyTechnician, startTechnicianBooking);
router.patch("/technician/:id/complete", verifyTechnician, completeTechnicianBooking);

// Read-only dashboards ------------------------------------------------------
router.get("/technician", verifyTechnician, listTechnicianBookings);
router.get("/admin", verifyAdmin, listAdminBookings);

export default router;
