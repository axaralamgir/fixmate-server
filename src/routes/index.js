import { Router } from "express";

import healthRoutes from "./health.routes.js";

const router = Router();

router.get("/", (_req, res) => {
  res.json({
    success: true,
    name: "FixMate API",
    version: "0.1.0",
    endpoints: {
      health: "/api/health",
    },
  });
});

router.use("/health", healthRoutes);

export default router;
