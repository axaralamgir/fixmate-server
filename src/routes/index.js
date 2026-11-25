import { Router } from "express";

import adminRoutes from "./admin.routes.js";
import authRoutes from "./auth.routes.js";
import bookingRoutes from "./booking.routes.js";
import healthRoutes from "./health.routes.js";
import paymentRoutes from "./payment.routes.js";
import profileRoutes from "./profile.routes.js";
import serviceRoutes from "./service.routes.js";
import uploadRoutes from "./upload.routes.js";

const router = Router();

router.get("/", (_req, res) => {
  res.json({
    success: true,
    name: "FixMate API",
    version: "0.1.0",
    endpoints: {
      health: "/api/health",
      me: "/api/auth/me",
      services: "/api/services",
      bookings: "/api/bookings",
      admin: "/api/admin/users",
      payments: "/api/payments/mine",
      checkout: "/api/payments/checkout",
      profile: "/api/profile",
      uploads: "/api/uploads/image",
    },
  });
});

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/services", serviceRoutes);
router.use("/bookings", bookingRoutes);
router.use("/admin", adminRoutes);
router.use("/payments", paymentRoutes);
router.use("/profile", profileRoutes);
router.use("/uploads", uploadRoutes);

export default router;
