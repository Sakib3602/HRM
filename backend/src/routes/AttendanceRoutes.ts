import { Router } from "express";
import { protect, hrOnly, employeeOnly } from "../middleware/auth";
import { faceLimiter } from "../middleware/rateLimiter";
import { uploadPhotos } from "../middleware/uploadPhotos";
import {
  addPoints,
  clockIn,
  clockOut,
  createChallenge,
  getCurrentShift,
  getMyShifts,
  getShift,
  getShifts,
  reviewShift,
} from "../controllers/AttendanceController";

const router = Router();

router.use(protect);

router.get("/current", employeeOnly, getCurrentShift);
router.get("/my", employeeOnly, getMyShifts);
router.post("/challenge", employeeOnly, createChallenge);
router.post("/clock-in", employeeOnly, faceLimiter, uploadPhotos, clockIn);
router.post("/clock-out", employeeOnly, clockOut);
router.post("/:id/points", employeeOnly, addPoints);

router.get("/", hrOnly, getShifts);
router.get("/:id", hrOnly, getShift);
router.patch("/:id/review", hrOnly, reviewShift);

export default router;
