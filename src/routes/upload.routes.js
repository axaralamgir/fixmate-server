import { Router } from "express";

import { uploadServiceImage } from "../controllers/upload.controller.js";
import { verifyTechnician, verifyToken } from "../middleware/auth.js";

const router = Router();

router.post("/image", verifyToken, verifyTechnician, uploadServiceImage);

export default router;
