import { Router } from "express";
import { protect, hrOnly, employeeOnly } from "../middleware/auth";
import { faceLimiter } from "../middleware/rateLimiter";
import { uploadPhotos } from "../middleware/uploadPhotos";
import { enrollFace, getFacePhoto, getFaces, getMyFace, reviewFace } from "../controllers/FaceController";

const router = Router();

router.use(protect);

router.get("/me", employeeOnly, getMyFace);
router.post("/", employeeOnly, faceLimiter, uploadPhotos, enrollFace);

router.get("/", hrOnly, getFaces);
router.get("/photos/:id", hrOnly, getFacePhoto);
router.patch("/:employeeId", hrOnly, reviewFace);

export default router;
