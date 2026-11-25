import multer from "multer";

import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "../config/constants.js";
import { ApiError } from "../utils/ApiError.js";
import { uploadImageToImgbb } from "../services/upload.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      return callback(ApiError.badRequest("Upload a JPG, PNG, WEBP or GIF image."));
    }
    return callback(null, true);
  },
});

const readImage = upload.single("image");

export const uploadServiceImage = (req, res, next) => {
  readImage(req, res, (error) => {
    if (error) {
      if (error instanceof ApiError) return next(error);
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(ApiError.badRequest("The image must be 5 MB or smaller."));
      }
      return next(ApiError.badRequest(error.message || "Invalid image upload."));
    }

    if (!req.file) {
      return next(ApiError.badRequest("Choose an image to upload."));
    }

    uploadImageToImgbb(req.file)
      .then((data) => res.status(201).json({ success: true, data }))
      .catch(next);
  });
};
