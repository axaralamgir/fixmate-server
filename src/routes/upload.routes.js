import { Router } from "express";

import { uploadServiceImage } from "../controllers/upload.controller.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

// Any signed-in role may upload an image (service photos or profile photos).
router.post("/image", verifyToken, uploadServiceImage);

export default router;
