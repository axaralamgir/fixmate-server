import { Router } from "express";

import {
  cancelMyBooking,
  createBooking,
  listAdminBookings,
  listMyBookings,
  listTechnicianBookings,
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

// Read-only dashboards ------------------------------------------------------
router.get("/technician", verifyTechnician, listTechnicianBookings);
router.get("/admin", verifyAdmin, listAdminBookings);

export default router;
