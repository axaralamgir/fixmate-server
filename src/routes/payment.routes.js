import { Router } from "express";

import {
  createCheckout,
  listAdminPayments,
  listMyPayments,
  stripeWebhook,
  verifyCheckout,
} from "../controllers/payment.controller.js";
import { verifyAdmin, verifyCustomer, verifyToken } from "../middleware/auth.js";

const router = Router();

// Stripe signs this raw body; it has no Better Auth session.
router.post("/webhook", stripeWebhook);

// Customer checkout routes --------------------------------------------------
router.post("/checkout", verifyToken, verifyCustomer, createCheckout);
router.get("/verify", verifyToken, verifyCustomer, verifyCheckout);

// Read-only payment views ---------------------------------------------------
router.get("/mine", verifyToken, verifyCustomer, listMyPayments);
router.get("/admin", verifyToken, verifyAdmin, listAdminPayments);

export default router;
