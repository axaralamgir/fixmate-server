import { Router } from "express";

import {
  listAdminPayments,
  listMyPayments,
} from "../controllers/payment.controller.js";
import { verifyAdmin, verifyCustomer, verifyToken } from "../middleware/auth.js";

const router = Router();

// Read-only payment views; no payment creation lives in this API.
router.get("/mine", verifyToken, verifyCustomer, listMyPayments);
router.get("/admin", verifyToken, verifyAdmin, listAdminPayments);

export default router;
