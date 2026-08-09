import { Router } from "express";
import { protect, hrOnly } from "../middleware/auth";
import { createChecklist, getMyChecklists, getAllChecklists } from "../controllers/ChecklistController";

const router = Router();

router.use(protect);

router.get("/my", getMyChecklists);
router.post("/", createChecklist);
router.get("/", hrOnly, getAllChecklists);

export default router;