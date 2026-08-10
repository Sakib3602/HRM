import { Router } from "express";
import { protect } from "../middleware/auth";
import { createActivity, deleteActivity, getMyActivities, getMySummary } from "../controllers/OfficeActivityController";


const router = Router();

router.use(protect);

router.get("/my", getMyActivities);
router.get("/my/summary", getMySummary);
router.post("/", createActivity);
router.delete("/:id", deleteActivity);

export default router;