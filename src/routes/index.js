import { Router } from "express";

import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import serviceRoutes from "./service.routes.js";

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
    },
  });
});

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/services", serviceRoutes);

export default router;
