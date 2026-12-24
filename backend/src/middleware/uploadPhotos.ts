import multer from "multer";
import { AppError } from "./errorHandler";

// Three camera photos. Kept in memory only, the controller decides what is stored
export const uploadPhotos = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "image/jpeg") cb(null, true);
    else cb(new AppError("Photos must be JPEG", 400));
  },
}).array("photos", 3);
