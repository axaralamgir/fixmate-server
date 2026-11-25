import { Router } from "express";

import { listUsers, updateRole } from "../controllers/admin.controller.js";
import { verifyAdmin, verifyToken } from "../middleware/auth.js";

const router = Router();

router.use(verifyToken, verifyAdmin);

router.get("/users", listUsers);
router.patch("/users/:id/role", updateRole);

export default router;
