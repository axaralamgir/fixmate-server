import { Router } from "express";

import {
  cancelMyBooking,
  createBooking,
  listMyBookings,
} from "../controllers/booking.controller.js";
import { verifyCustomer, verifyToken } from "../middleware/auth.js";

const router = Router();

router.use(verifyToken, verifyCustomer);

router.post("/", createBooking);
router.get("/mine", listMyBookings);
router.patch("/mine/:id/cancel", cancelMyBooking);

export default router;
