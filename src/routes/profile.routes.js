import { Router } from "express";

import { updateMyProfile } from "../controllers/profile.controller.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

// All authenticated roles may edit their own profile.
router.patch("/", verifyToken, updateMyProfile);

export default router;
